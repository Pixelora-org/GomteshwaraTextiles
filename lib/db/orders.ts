import "server-only";

import { copy } from "@/lib/copy";
import { transaction, type Sql } from "@/lib/db/pool";

export type CheckoutOrder = {
  id: string;
  listingId: string;
  listingTitle: string;
  buyerId: string;
  sellerId: string;
  status: keyof typeof copy.checkout.statuses;
  fulfillment: "meetup" | "shipping";
  itemPaise: number;
  shippingPaise: number;
  payoutStatus: keyof typeof copy.checkout.payouts;
  viewerIsBuyer: boolean;
};

type Purchase = {
  listingId: string;
  sellerId: string;
  offerId: string | null;
  amountPaise: number;
};

async function asUser<T>(clerkUserId: string, run: (sql: Sql) => Promise<T>) {
  return transaction(async (sql) => {
    await sql("select set_config('app.clerk_user_id', $1, true)", [clerkUserId]);
    return run(sql);
  });
}

const orderStatuses = new Set(Object.keys(copy.checkout.statuses));
const payoutStatuses = new Set(Object.keys(copy.checkout.payouts));

export async function resolvePurchase(
  clerkUserId: string,
  input: { offerId?: string; listingId?: string },
): Promise<
  | { ok: true; purchase: Purchase; buyerId: string; existingOrderId: string | null }
  | { ok: false; message: string }
> {
  return asUser(clerkUserId, async (sql) => {
    const rows = input.offerId
      ? await sql<{
          listing_id: string;
          seller_id: string;
          offer_id: string;
          amount_paise: number;
          buyer_id: string;
          blocked: boolean;
          me_blocked: Date | null;
        }>(
          `select o.listing_id, o.seller_id, o.id as offer_id,
                  o.amount_paise, o.buyer_id,
                  me.blocked_at as me_blocked,
                  (
                    seller.blocked_at is not null
                    or private.is_blocked_pair(me.id, o.seller_id)
                  ) as blocked
           from public.offers o
           join public.listings l on l.id = o.listing_id
           join public.profiles seller on seller.id = o.seller_id
           join public.profiles me
             on me.clerk_user_id = current_setting('app.clerk_user_id', true)
           where o.id = $1
             and o.status = 'accepted'
             and o.buyer_id = me.id
             and l.status = 'live'
             and l.seller_id = o.seller_id`,
          [input.offerId],
        )
      : await sql<{
          listing_id: string;
          seller_id: string;
          offer_id: string | null;
          amount_paise: number;
          buyer_id: string;
          blocked: boolean;
          me_blocked: Date | null;
        }>(
          `select l.id as listing_id, l.seller_id,
                  offer.id as offer_id,
                  coalesce(offer.amount_paise, l.price_paise) as amount_paise,
                  me.id as buyer_id,
                  me.blocked_at as me_blocked,
                  (
                    seller.blocked_at is not null
                    or private.is_blocked_pair(me.id, l.seller_id)
                  ) as blocked
           from public.listings l
           join public.profiles seller on seller.id = l.seller_id
           join public.profiles me
             on me.clerk_user_id = current_setting('app.clerk_user_id', true)
           left join public.offers offer
             on offer.listing_id = l.id
            and offer.buyer_id = me.id
            and offer.status = 'accepted'
           where l.id = $1
             and l.status = 'live'`,
          [input.listingId],
        );

    const row = rows[0];
    if (!row || row.me_blocked) {
      return { ok: false, message: copy.checkout.unavailable };
    }
    if (row.seller_id === row.buyer_id) {
      return { ok: false, message: copy.checkout.own };
    }
    if (row.blocked) {
      return { ok: false, message: copy.messages.blocked };
    }

    const existing = await sql<{ id: string; status: string }>(
      `select id, status from public.orders
       where buyer_id = $1 and listing_id = $2
         and status <> 'cancelled'
       order by created_at desc
       limit 1`,
      [row.buyer_id, row.listing_id],
    );
    if (existing[0] && existing[0].status !== "pending_payment") {
      return { ok: false, message: copy.checkout.already };
    }

    return {
      ok: true,
      buyerId: row.buyer_id,
      existingOrderId: existing[0]?.id ?? null,
      purchase: {
        listingId: row.listing_id,
        sellerId: row.seller_id,
        offerId: row.offer_id,
        amountPaise: row.amount_paise,
      },
    };
  });
}

export async function getCheckoutOrder(clerkUserId: string, orderId: string) {
  return asUser(clerkUserId, async (sql) => {
    const rows = await sql<{
      id: string;
      listing_id: string;
      title: string;
      buyer_id: string;
      seller_id: string;
      status: string;
      fulfillment: string;
      item_paise: number;
      shipping_paise: number;
      payout_status: string;
      me_id: string;
    }>(
      `select o.id, o.listing_id, l.title, o.buyer_id, o.seller_id, o.status,
              o.fulfillment, o.item_paise, o.shipping_paise, o.payout_status,
              me.id as me_id
       from public.orders o
       join public.listings l on l.id = o.listing_id
       join public.profiles me
         on me.clerk_user_id = current_setting('app.clerk_user_id', true)
       where o.id = $1
         and (o.buyer_id = me.id or o.seller_id = me.id or me.is_admin)`,
      [orderId],
    );
    const row = rows[0];
    if (
      !row ||
      !orderStatuses.has(row.status) ||
      (row.fulfillment !== "meetup" && row.fulfillment !== "shipping") ||
      !payoutStatuses.has(row.payout_status)
    ) {
      return null;
    }

    return {
      id: row.id,
      listingId: row.listing_id,
      listingTitle: row.title,
      buyerId: row.buyer_id,
      sellerId: row.seller_id,
      status: row.status,
      fulfillment: row.fulfillment,
      itemPaise: row.item_paise,
      shippingPaise: row.shipping_paise,
      payoutStatus: row.payout_status,
      viewerIsBuyer: row.me_id === row.buyer_id,
    } as CheckoutOrder;
  });
}

export async function markTestPaid(
  clerkUserId: string,
  orderId: string,
  isAdmin: boolean,
): Promise<{ ok: true } | { ok: false; message: string }> {
  const { canMarkTestPaid } = await import("@/lib/payments/provider");
  if (!canMarkTestPaid(isAdmin)) {
    return { ok: false, message: copy.checkout.testOnly };
  }

  try {
    return await asUser(clerkUserId, async (sql) => {
      const updated = await sql<{ listing_id: string }>(
        `update public.orders o
         set status = 'paid',
             payout_status = 'held',
             payment_provider = 'manual_test',
             payment_ref = $2
         from public.profiles me
         where o.id = $1
           and o.status = 'pending_payment'
           and me.clerk_user_id = current_setting('app.clerk_user_id', true)
           and (o.buyer_id = me.id or me.is_admin)
         returning o.listing_id`,
        [orderId, isAdmin ? "manual-admin" : "manual-dev"],
      );
      if (!updated[0]) {
        return { ok: false, message: copy.checkout.closed };
      }

      const reserved = await sql<{ id: string }>(
        `update public.listings
         set status = 'reserved'
         where id = $1 and status = 'live'
         returning id`,
        [updated[0].listing_id],
      );
      if (!reserved[0]) {
        throw new Error("listing-unavailable");
      }
      return { ok: true };
    });
  } catch (error) {
    if (error instanceof Error && error.message === "listing-unavailable") {
      return { ok: false, message: copy.checkout.unavailable };
    }
    console.error("mark paid failed");
    return { ok: false, message: copy.checkout.saveFailed };
  }
}
