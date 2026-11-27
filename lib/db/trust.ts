import "server-only";

import { DatabaseError } from "pg";

import { copy } from "@/lib/copy";
import { query, transaction, type Sql } from "@/lib/db/pool";

type ActionResult = { ok: true } | { ok: false; message: string };

async function asUser<T>(clerkUserId: string, run: (sql: Sql) => Promise<T>) {
  return transaction(async (sql) => {
    await sql("select set_config('app.clerk_user_id', $1, true)", [clerkUserId]);
    return run(sql);
  });
}

export async function sellerRating(sellerId: string) {
  const rows = await query<{ average: number; count: number }>(
    `select coalesce(avg(rating), 0)::float8 as average, count(*)::int as count
     from public.reviews
     where reviewee_id = $1`,
    [sellerId],
  );
  return {
    average: rows[0]?.average ?? 0,
    count: rows[0]?.count ?? 0,
  };
}

export async function reviewableSellerOrder(buyerProfileId: string, sellerId: string) {
  const rows = await query<{ id: string }>(
    `select o.id
     from public.orders o
     where o.status = 'completed'
       and o.buyer_id = $1
       and o.seller_id = $2
       and not exists (
         select 1 from public.reviews r
         where r.order_id = o.id and r.reviewer_id = $1
       )
     order by o.completed_at desc nulls last
     limit 1`,
    [buyerProfileId, sellerId],
  );
  return rows[0]?.id ?? null;
}

export async function viewerHasReview(profileId: string, orderId: string) {
  const rows = await query<{ id: string }>(
    `select id from public.reviews where order_id = $1 and reviewer_id = $2`,
    [orderId, profileId],
  );
  return Boolean(rows[0]);
}

export async function createReport(
  clerkUserId: string,
  input: {
    targetType: "listing" | "profile" | "message";
    targetId: string;
    reason: string;
    details?: string;
  },
): Promise<ActionResult> {
  return asUser(clerkUserId, async (sql) => {
    const rows = await sql<{ id: string }>(
      `insert into public.reports (reporter_id, target_type, target_id, reason, details)
       select me.id, $1, $2, $3, nullif($4, '')
       from public.profiles me
       where me.clerk_user_id = current_setting('app.clerk_user_id', true)
         and me.blocked_at is null
         and (
           (
             $1 = 'profile'
             and exists (select 1 from public.profiles p where p.id = $2)
             and me.id <> $2::uuid
           )
           or (
             $1 = 'listing'
             and exists (
               select 1 from public.listings l
               where l.id = $2::uuid and l.seller_id <> me.id
             )
           )
           or (
             $1 = 'message'
             and exists (
               select 1
               from public.messages m
               join public.conversations c on c.id = m.conversation_id
               where m.id = $2::uuid
                 and m.sender_id <> me.id
                 and (c.buyer_id = me.id or c.seller_id = me.id)
             )
           )
         )
       returning id`,
      [input.targetType, input.targetId, input.reason, input.details ?? ""],
    );
    if (!rows[0]) {
      return { ok: false, message: copy.trust.unavailable };
    }
    return { ok: true };
  });
}

export async function createBlock(
  clerkUserId: string,
  profileId: string,
): Promise<ActionResult> {
  return asUser(clerkUserId, async (sql) => {
    const me = await sql<{ id: string }>(
      `select id from public.profiles
       where clerk_user_id = current_setting('app.clerk_user_id', true)
         and blocked_at is null`,
    );
    if (!me[0]) {
      return { ok: false, message: copy.trust.unavailable };
    }
    if (me[0].id === profileId) {
      return { ok: false, message: copy.trust.self };
    }

    const target = await sql<{ id: string }>(
      `select id from public.profiles where id = $1`,
      [profileId],
    );
    if (!target[0]) {
      return { ok: false, message: copy.trust.unavailable };
    }

    await sql(
      `insert into public.blocks (blocker_id, blocked_id)
       values ($1, $2)
       on conflict do nothing`,
      [me[0].id, profileId],
    );
    return { ok: true };
  });
}

export async function createReview(
  clerkUserId: string,
  input: { orderId: string; rating: number; comment?: string },
): Promise<ActionResult> {
  try {
    return await asUser(clerkUserId, async (sql) => {
      const rows = await sql<{ id: string }>(
        `insert into public.reviews (order_id, reviewer_id, reviewee_id, rating, comment)
         select o.id, me.id,
                case when me.id = o.buyer_id then o.seller_id else o.buyer_id end,
                $2, nullif($3, '')
         from public.orders o
         join public.profiles me
           on me.clerk_user_id = current_setting('app.clerk_user_id', true)
         where o.id = $1
           and o.status = 'completed'
           and me.blocked_at is null
           and (o.buyer_id = me.id or o.seller_id = me.id)
           and not exists (
             select 1 from public.reviews r
             where r.order_id = o.id and r.reviewer_id = me.id
           )
         returning id`,
        [input.orderId, input.rating, input.comment ?? ""],
      );
      if (!rows[0]) {
        return { ok: false, message: copy.trust.reviewClosed };
      }
      return { ok: true };
    });
  } catch (error) {
    if (error instanceof DatabaseError && error.code === "23505") {
      return { ok: false, message: copy.trust.reviewClosed };
    }
    console.error("review failed");
    return { ok: false, message: copy.trust.unavailable };
  }
}
