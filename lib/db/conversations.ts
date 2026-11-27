import "server-only";

import { DatabaseError } from "pg";

import { copy } from "@/lib/copy";
import type { InboxItem, OfferStatus, ThreadPayload } from "@/lib/message-types";
import { offerStatuses } from "@/lib/message-types";
import { transaction, type Sql } from "@/lib/db/pool";

type ActionResult = { ok: true; conversationId?: string } | { ok: false; message: string };

type MeRow = {
  id: string;
  buyer_id: string;
  seller_id: string;
  listing_id: string;
  listing_title: string;
  buyer_name: string;
  seller_name: string;
  buyer_blocked: Date | null;
  seller_blocked: Date | null;
  blocked_pair: boolean;
};

const participantSql = `
  select c.id, c.buyer_id, c.seller_id, c.listing_id, l.title as listing_title,
         buyer.display_name as buyer_name, seller.display_name as seller_name,
         buyer.blocked_at as buyer_blocked, seller.blocked_at as seller_blocked,
         private.is_blocked_pair(c.buyer_id, c.seller_id) as blocked_pair,
         me.id as me_id
  from public.conversations c
  join public.listings l on l.id = c.listing_id
  join public.profiles buyer on buyer.id = c.buyer_id
  join public.profiles seller on seller.id = c.seller_id
  join public.profiles me
    on me.clerk_user_id = current_setting('app.clerk_user_id', true)
  where c.id = $1
    and (c.buyer_id = me.id or c.seller_id = me.id)
`;

async function asUser<T>(clerkUserId: string, run: (sql: Sql) => Promise<T>) {
  return transaction(async (sql) => {
    await sql("select set_config('app.clerk_user_id', $1, true)", [clerkUserId]);
    return run(sql);
  });
}

function isOfferStatus(value: string): value is OfferStatus {
  return (offerStatuses as readonly string[]).includes(value);
}

async function participant(sql: Sql, conversationId: string) {
  const rows = await sql<MeRow & { me_id: string }>(participantSql, [conversationId]);
  return rows[0] ?? null;
}

function closed(row: MeRow) {
  return Boolean(row.buyer_blocked || row.seller_blocked || row.blocked_pair);
}

export async function listInbox(clerkUserId: string): Promise<InboxItem[]> {
  return asUser(clerkUserId, async (sql) => {
    const rows = await sql<{
      id: string;
      title: string;
      other_name: string;
      last_message_at: Date | null;
    }>(
      `select c.id, l.title, c.last_message_at,
              case when c.buyer_id = me.id then seller.display_name else buyer.display_name end
                as other_name
       from public.conversations c
       join public.listings l on l.id = c.listing_id
       join public.profiles buyer on buyer.id = c.buyer_id
       join public.profiles seller on seller.id = c.seller_id
       join public.profiles me
         on me.clerk_user_id = current_setting('app.clerk_user_id', true)
       where c.buyer_id = me.id or c.seller_id = me.id
       order by coalesce(c.last_message_at, c.created_at) desc`,
    );

    return rows.map((row) => ({
      id: row.id,
      listingTitle: row.title,
      otherName: row.other_name,
      lastMessageAt: row.last_message_at ? row.last_message_at.toISOString() : null,
    }));
  });
}

export async function loadThread(
  clerkUserId: string,
  conversationId: string,
): Promise<ThreadPayload | null> {
  return asUser(clerkUserId, async (sql) => {
    const row = await participant(sql, conversationId);
    if (!row) {
      return null;
    }

    const meId = (row as MeRow & { me_id: string }).me_id;
    const messages = await sql<{
      id: string;
      body: string;
      sender_id: string;
      created_at: Date;
    }>(
      `select id, body, sender_id, created_at
       from public.messages
       where conversation_id = $1
       order by created_at asc`,
      [conversationId],
    );
    const offers = await sql<{
      id: string;
      amount_paise: number;
      status: string;
      created_at: Date;
    }>(
      `select id, amount_paise, status, created_at
       from public.offers
       where conversation_id = $1
       order by created_at desc`,
      [conversationId],
    );

    return {
      conversationId: row.id,
      listingId: row.listing_id,
      listingTitle: row.listing_title,
      otherName: meId === row.buyer_id ? row.seller_name : row.buyer_name,
      otherProfileId: meId === row.buyer_id ? row.seller_id : row.buyer_id,
      role: meId === row.buyer_id ? "buyer" : "seller",
      canWrite: !closed(row),
      messages: messages.map((message) => ({
        id: message.id,
        body: message.body,
        mine: message.sender_id === meId,
        createdAt: message.created_at.toISOString(),
      })),
      offers: offers.flatMap((offer) =>
        isOfferStatus(offer.status)
          ? [
              {
                id: offer.id,
                amountPaise: offer.amount_paise,
                status: offer.status,
                createdAt: offer.created_at.toISOString(),
              },
            ]
          : [],
      ),
    };
  });
}

export async function openListingConversation(
  clerkUserId: string,
  listingId: string,
): Promise<ActionResult> {
  return asUser(clerkUserId, async (sql) => {
    const listings = await sql<{
      id: string;
      seller_id: string;
      status: string;
      seller_blocked: Date | null;
      me_id: string;
      me_blocked: Date | null;
      blocked_pair: boolean;
    }>(
      `select l.id, l.seller_id, l.status, seller.blocked_at as seller_blocked,
              me.id as me_id, me.blocked_at as me_blocked,
              private.is_blocked_pair(me.id, l.seller_id) as blocked_pair
       from public.listings l
       join public.profiles seller on seller.id = l.seller_id
       join public.profiles me
         on me.clerk_user_id = current_setting('app.clerk_user_id', true)
       where l.id = $1`,
      [listingId],
    );
    const listing = listings[0];
    if (!listing || listing.me_blocked) {
      return { ok: false, message: copy.messages.unavailable };
    }
    if (listing.seller_id === listing.me_id) {
      return { ok: false, message: copy.messages.ownListing };
    }

    const existing = await sql<{ id: string }>(
      `select id from public.conversations
       where listing_id = $1 and buyer_id = $2`,
      [listingId, listing.me_id],
    );
    if (existing[0]) {
      return { ok: true, conversationId: existing[0].id };
    }
    if (listing.status !== "live" || listing.seller_blocked || listing.blocked_pair) {
      return {
        ok: false,
        message: listing.seller_blocked || listing.blocked_pair
          ? copy.messages.blocked
          : copy.messages.notLive,
      };
    }

    const created = await sql<{ id: string }>(
      `insert into public.conversations (listing_id, buyer_id, seller_id)
       values ($1, $2, $3)
       on conflict (listing_id, buyer_id) do nothing
       returning id`,
      [listingId, listing.me_id, listing.seller_id],
    );
    if (created[0]) {
      return { ok: true, conversationId: created[0].id };
    }

    const again = await sql<{ id: string }>(
      `select id from public.conversations where listing_id = $1 and buyer_id = $2`,
      [listingId, listing.me_id],
    );
    if (!again[0]) {
      return { ok: false, message: copy.messages.unavailable };
    }
    return { ok: true, conversationId: again[0].id };
  });
}

export async function sendConversationMessage(
  clerkUserId: string,
  conversationId: string,
  body: string,
): Promise<ActionResult> {
  return asUser(clerkUserId, async (sql) => {
    const row = await participant(sql, conversationId);
    if (!row) {
      return { ok: false, message: copy.messages.unavailable };
    }
    if (closed(row)) {
      return { ok: false, message: copy.messages.blocked };
    }

    const meId = (row as MeRow & { me_id: string }).me_id;
    const recent = await sql<{ count: number }>(
      `select count(*)::int as count
       from public.messages
       where sender_id = $1
         and created_at > now() - interval '1 minute'`,
      [meId],
    );
    if ((recent[0]?.count ?? 0) >= 30) {
      return { ok: false, message: copy.messages.rateLimit };
    }

    await sql(
      `insert into public.messages (conversation_id, sender_id, body)
       values ($1, $2, $3)`,
      [conversationId, meId, body],
    );
    await sql(
      `update public.conversations set last_message_at = now() where id = $1`,
      [conversationId],
    );
    return { ok: true };
  });
}

export async function proposeOffer(
  clerkUserId: string,
  conversationId: string,
  amountPaise: number,
): Promise<ActionResult> {
  try {
    return await asUser(clerkUserId, async (sql) => {
      const row = await participant(sql, conversationId);
      if (!row) {
        return { ok: false, message: copy.messages.unavailable };
      }
      const meId = (row as MeRow & { me_id: string }).me_id;
      if (meId !== row.buyer_id) {
        return { ok: false, message: copy.messages.unavailable };
      }
      if (closed(row)) {
        return { ok: false, message: copy.messages.blocked };
      }

      const listing = await sql<{ status: string }>(
        `select status from public.listings where id = $1`,
        [row.listing_id],
      );
      if (listing[0]?.status !== "live") {
        return { ok: false, message: copy.messages.notLive };
      }

      const existing = await sql<{ status: string }>(
        `select status from public.offers
         where listing_id = $1 and buyer_id = $2
           and status in ('pending', 'accepted')`,
        [row.listing_id, meId],
      );
      if (existing.some((offer) => offer.status === "pending")) {
        return { ok: false, message: copy.messages.pendingExists };
      }
      if (existing.some((offer) => offer.status === "accepted")) {
        return { ok: false, message: copy.messages.acceptedExists };
      }

      await sql(
        `insert into public.offers (
           listing_id, conversation_id, buyer_id, seller_id, amount_paise, status
         ) values ($1, $2, $3, $4, $5, 'pending')`,
        [row.listing_id, conversationId, meId, row.seller_id, amountPaise],
      );
      await sql(
        `update public.conversations set last_message_at = now() where id = $1`,
        [conversationId],
      );
      return { ok: true };
    });
  } catch (error) {
    if (error instanceof DatabaseError && error.code === "23505") {
      return { ok: false, message: copy.messages.pendingExists };
    }
    console.error("offer failed");
    return { ok: false, message: copy.messages.saveFailed };
  }
}

export async function decideOffer(
  clerkUserId: string,
  offerId: string,
  decision: "accept" | "decline" | "withdraw",
): Promise<ActionResult> {
  const status =
    decision === "accept" ? "accepted" : decision === "decline" ? "declined" : "withdrawn";

  return asUser(clerkUserId, async (sql) => {
    const updated = await sql<{ id: string }>(
      `update public.offers o
       set status = $2
       from public.profiles me
       where o.id = $1
         and o.status = 'pending'
         and me.clerk_user_id = current_setting('app.clerk_user_id', true)
         and me.blocked_at is null
         and not private.is_blocked_pair(o.buyer_id, o.seller_id)
         and exists (
           select 1 from public.profiles buyer
           where buyer.id = o.buyer_id and buyer.blocked_at is null
         )
         and exists (
           select 1 from public.profiles seller
           where seller.id = o.seller_id and seller.blocked_at is null
         )
         and (
           ($2 = 'withdrawn' and o.buyer_id = me.id)
           or ($2 in ('accepted', 'declined') and o.seller_id = me.id)
         )
       returning o.id`,
      [offerId, status],
    );

    if (!updated[0]) {
      return { ok: false, message: copy.messages.offerClosed };
    }
    return { ok: true };
  });
}
