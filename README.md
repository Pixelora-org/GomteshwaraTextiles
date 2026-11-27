# ReWear

India-first marketplace for pre-loved clothes. A Pixelora product. This repository is separate from Phir Se.

The product name and launch settings live only in `lib/config.ts`. The current working name is `ReWear`.

## Stack

- Next.js (App Router, TypeScript)
- Tailwind CSS
- shadcn/ui
- Neon Lakebase Postgres
- Clerk (authentication)
- Vercel (hosting)

## Free-tier assumption

Local development and the first deploy are meant to stay on free tiers:

- Vercel Hobby
- Clerk Hobby
- Neon (free project)

Live postage and payment processing are not free, even when a vendor dashboard has a free entry point. Confirm current limits on each vendor's pricing page before turning those on. Do not add paid plans, a custom domain you have to buy, Cash on Delivery, or live payouts until a payment aggregator has confirmed eligibility in writing.

## Run locally

```bash
npm install
cp .env.example .env.local
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

Clerk keys are optional until sign-in is built. Database URLs come from `neon env pull` into `.env.local`. Never commit that file, and never prefix `DATABASE_URL` with `NEXT_PUBLIC_`.

## Money and market

Prices are Indian rupees, stored as integer paise. The launch city is set in `lib/config.ts`. Checkout is prepaid only. Cash on Delivery is out of scope.

## Neon and Clerk

Postgres is Neon Lakebase. Sign-in stays on Clerk. The app does not use a browser database client.

1. Sign in with the Neon CLI: `npx neon@latest login`.
2. From the project root, pull the linked branch env: `npx neon@latest env pull`.
3. Apply the schema over the direct connection: `npm run db:apply`.
4. Add Clerk keys to `.env.local` when you create the Clerk application. See `.env.example`.

`DATABASE_URL` is the pooled connection used by the Next.js server (`pg` with `@vercel/functions` `attachDatabasePool`). `DATABASE_URL_UNPOOLED` is only for migrations.

Row Level Security is enabled on every table. Policies read `app.clerk_user_id`, which server code sets when a request acts as a signed-in user. The table owner used by the server bypasses those policies, so write paths must check Clerk in application code.

Listing photos go to Vercel Blob on the Hobby plan. The database stores the blob URL in `listing_photos.storage_path`, not the image bytes. The object key uses `{seller_profile_id}/{listing_id}/{filename}`. Add `BLOB_READ_WRITE_TOKEN` from a Vercel Blob store to `.env.local`. Neon object storage is an alternative to evaluate later. v1 uses Vercel Blob.

A conversation thread polls `GET /api/messages/[id]` every 4 seconds and redraws messages and offers from that response. There is no realtime service and no extra package for this.

Seller verified is a badge an admin sets after a manual check of phone, city, and listing quality. It is not a government ID check. Phase 8 adds the admin control. Until then the flag stays as stored.

A paid test order sets the listing to `reserved`, so it leaves browse. It is not marked sold until handover is completed in a later phase.

## Payments and eligibility

Live UPI must go through an RBI-authorised payment aggregator. Razorpay Route can split and defer transfers, but Razorpay's Route access follows the September 2025 RBI payment-aggregator guidelines, including a turnover test (over Rs 40 lakh domestic or over Rs 5 lakh export in FY25 or FY26) and a payer-payee transparency declaration. A new marketplace may not qualify. Confirm that in writing before relying on Route.

The v1 fallback is one of these, chosen in writing:

1. Record the prepaid payment through the aggregator's standard checkout if you have a merchant account. Hold the seller payout on `orders.payout_status`. Pay the seller manually over UPI after handover, using an admin checklist.
2. Evaluate Cashfree Easy Split, or an official escrow product, in writing with the vendor.

This app does not code a fake split-settlement. It does not put buyer money in a personal bank account. Cash on delivery is not offered. `ManualPrepaidProvider` only writes a ledger row (`payment_provider` `manual_test`). Marking that row paid in local development, or as an admin, sets `status` to `paid` and `payout_status` to `held`. That ledger is not a legal escrow account. RBI rules require a non-bank payment aggregator to keep merchant funds in a designated escrow account.
