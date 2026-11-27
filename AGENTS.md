# ReWear agent guide

India-only used-clothes marketplace. A Pixelora product. This is not Phir Se. The working name is a placeholder in `lib/config.ts` (`PRODUCT.name`). Change it there only.

## Stack

Next.js App Router, TypeScript strict, Tailwind, shadcn/ui, Neon Lakebase Postgres, Clerk, Vercel. Stay on free tiers unless a paid plan is confirmed. Do not add paid plans, custom domains, COD, or live payment payouts until aggregator eligibility is confirmed in writing.

## Conventions

- Server Components by default. Client components only when needed (forms, chat, photo upload).
- Mobile-first. Primary layout is a single column on small screens. Test at 375px width.
- India only. Prices in INR, stored as integer paise. Show rupees with `formatInr` from `lib/config.ts` using `en-IN`. No USD fields.
- One launch city (`PRODUCT.defaultCity` / `PRODUCT.launchCities`). Do not promise nationwide courier.
- Prepaid only. No Cash on Delivery.
- English copy now. Keep user-facing strings in `lib/copy.ts` so Hindi (`hi-IN`) can be added later. Do not add a full translation system yet.
- File layout: `app/` routes, `components/ui` shadcn, `components/` product UI, `lib/` for config, db, money, shipping, and auth helpers, `db/migrations` for SQL.
- Query Neon only from the server through `lib/db/pool.ts`. Never put `DATABASE_URL` in client code.
- RLS on every table. The server checks Clerk before writes.
- Zod on all inputs. Prefer small typed modules.
- Accessibility: labels on inputs, visible focus, buttons with clear names.
- Do not add features from later phases unless asked.
- No inventing payment fees. No logging secrets.

## Product rules

- Never land buyer funds in the app's own bank account.
- Razorpay Route may be unavailable to a new marketplace under RBI payment-aggregator rules. Do not invent a workaround. Use the lean manual-payout fallback when that phase is in scope.
- Live postage and payment processing are not free. Confirm vendor limits before enabling them.

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->
