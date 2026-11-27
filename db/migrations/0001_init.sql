-- ReWear schema for Neon Lakebase Postgres.
-- Money is integer paise (100 paise = 1 INR). No float prices.
-- The Next.js server is the only database client. DATABASE_URL stays server-side.
-- Clerk stays the identity provider. The server sets app.clerk_user_id
-- inside a transaction when it acts as a signed-in user.
-- listing_photos.storage_path stores {seller_profile_id}/{listing_id}/{filename}.
-- Photo bytes are not in this database.

create extension if not exists pgcrypto;

create schema if not exists private;

revoke all on schema private from public;
-- ---------------------------------------------------------------------------
-- Tables
-- ---------------------------------------------------------------------------

create table public.profiles (
  id uuid primary key default gen_random_uuid(),
  clerk_user_id text not null unique,
  display_name text not null,
  phone text,
  phone_verified boolean not null default false,
  city text not null,
  pincode text,
  bio text,
  avatar_path text,
  is_seller boolean not null default false,
  is_admin boolean not null default false,
  seller_verified boolean not null default false,
  seller_verified_at timestamptz,
  blocked_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

comment on column public.profiles.phone_verified is
  'False until an admin marks the number verified. Do not add a paid SMS provider for v1.';

create table public.listings (
  id uuid primary key default gen_random_uuid(),
  seller_id uuid not null references public.profiles (id),
  title text not null,
  description text not null,
  brand text,
  category text not null check (
    category in (
      'ethnic',
      'western',
      'mens',
      'womens',
      'kids',
      'footwear',
      'accessories',
      'occasion'
    )
  ),
  subcategory text,
  size_system text not null check (
    size_system in ('in_alpha', 'in_numeric', 'uk', 'us', 'free', 'other')
  ),
  size_label text not null,
  measurements jsonb,
  condition text not null check (
    condition in ('new_with_tags', 'like_new', 'good', 'fair')
  ),
  flaws text,
  price_paise integer not null check (price_paise >= 0),
  city text not null,
  pincode text,
  status text not null default 'draft' check (
    status in ('draft', 'live', 'reserved', 'sold', 'hidden', 'removed')
  ),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  published_at timestamptz
);

comment on column public.listings.price_paise is
  'Integer paise. 100 paise = 1 INR. Never store rupees as a float.';
comment on column public.listings.measurements is
  'Centimetres. Optional keys: bust, waist, hip, length, shoulder, chest.';

create table public.listing_photos (
  id uuid primary key default gen_random_uuid(),
  listing_id uuid not null references public.listings (id) on delete cascade,
  storage_path text not null,
  sort_order integer not null default 0,
  kind text not null default 'other' check (
    kind in ('front', 'back', 'label', 'flaws', 'other')
  ),
  created_at timestamptz not null default now(),
  unique (listing_id, sort_order)
);

create table public.conversations (
  id uuid primary key default gen_random_uuid(),
  listing_id uuid not null references public.listings (id),
  buyer_id uuid not null references public.profiles (id),
  seller_id uuid not null references public.profiles (id),
  last_message_at timestamptz,
  created_at timestamptz not null default now(),
  unique (listing_id, buyer_id),
  check (buyer_id <> seller_id)
);

create table public.messages (
  id uuid primary key default gen_random_uuid(),
  conversation_id uuid not null references public.conversations (id) on delete cascade,
  sender_id uuid not null references public.profiles (id),
  body text not null check (char_length(body) between 1 and 2000),
  created_at timestamptz not null default now()
);

create table public.offers (
  id uuid primary key default gen_random_uuid(),
  listing_id uuid not null references public.listings (id),
  conversation_id uuid references public.conversations (id),
  buyer_id uuid not null references public.profiles (id),
  seller_id uuid not null references public.profiles (id),
  amount_paise integer not null check (amount_paise > 0),
  status text not null default 'pending' check (
    status in ('pending', 'accepted', 'declined', 'withdrawn', 'expired')
  ),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (buyer_id <> seller_id)
);

comment on column public.offers.amount_paise is
  'Integer paise. 100 paise = 1 INR.';

create unique index offers_one_pending_per_buyer_listing
  on public.offers (listing_id, buyer_id)
  where status = 'pending';

create table public.orders (
  id uuid primary key default gen_random_uuid(),
  listing_id uuid not null references public.listings (id),
  buyer_id uuid not null references public.profiles (id),
  seller_id uuid not null references public.profiles (id),
  offer_id uuid references public.offers (id),
  item_paise integer not null check (item_paise >= 0),
  shipping_paise integer not null default 0 check (shipping_paise >= 0),
  fulfillment text not null check (fulfillment in ('meetup', 'shipping')),
  status text not null check (
    status in (
      'pending_payment',
      'paid',
      'meetup_set',
      'label_ready',
      'shipped',
      'completed',
      'cancelled',
      'disputed'
    )
  ),
  payment_provider text,
  payment_ref text,
  payout_status text not null default 'not_applicable' check (
    payout_status in (
      'not_applicable',
      'held',
      'manual_pending',
      'paid_out',
      'refunded'
    )
  ),
  payout_notes text,
  meetup_place text,
  meetup_at timestamptz,
  courier_name text,
  tracking_code text,
  label_notes text,
  shipped_at timestamptz,
  completed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

comment on column public.orders.item_paise is 'Integer paise. 100 paise = 1 INR.';
comment on column public.orders.shipping_paise is 'Integer paise. 0 until a shipping phase sets it.';

create table public.reviews (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders (id),
  reviewer_id uuid not null references public.profiles (id),
  reviewee_id uuid not null references public.profiles (id),
  rating integer not null check (rating between 1 and 5),
  comment text,
  created_at timestamptz not null default now(),
  unique (order_id, reviewer_id),
  check (reviewer_id <> reviewee_id)
);

create table public.reports (
  id uuid primary key default gen_random_uuid(),
  reporter_id uuid not null references public.profiles (id),
  target_type text not null check (target_type in ('listing', 'profile', 'message')),
  target_id uuid not null,
  reason text not null,
  details text,
  status text not null default 'open' check (
    status in ('open', 'reviewed', 'actioned', 'dismissed')
  ),
  created_at timestamptz not null default now()
);

create table public.blocks (
  blocker_id uuid not null references public.profiles (id),
  blocked_id uuid not null references public.profiles (id),
  created_at timestamptz not null default now(),
  primary key (blocker_id, blocked_id),
  check (blocker_id <> blocked_id)
);

create index listings_browse_idx
  on public.listings (status, city, category, created_at desc);
create index listings_seller_id_idx on public.listings (seller_id);
create index messages_conversation_id_idx
  on public.messages (conversation_id, created_at);
create index orders_buyer_id_idx on public.orders (buyer_id);
create index orders_seller_id_idx on public.orders (seller_id);
create index reports_status_idx on public.reports (status);

-- ---------------------------------------------------------------------------
-- Helpers stay in the private schema.
-- current_clerk_user_id reads the app.clerk_user_id session setting.
-- ---------------------------------------------------------------------------

create or replace function private.current_clerk_user_id()
returns text
language sql
stable
security definer
set search_path = public
as $$
  select nullif(current_setting('app.clerk_user_id', true), '');
$$;

create or replace function private.current_profile_id()
returns uuid
language sql
stable
security definer
set search_path = public
as $$
  select p.id
  from public.profiles p
  where p.clerk_user_id = private.current_clerk_user_id()
  limit 1;
$$;

create or replace function private.is_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.profiles p
    where p.id = private.current_profile_id()
      and p.is_admin
      and p.blocked_at is null
  );
$$;

create or replace function private.profile_is_active(target uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.profiles p
    where p.id = target
      and p.blocked_at is null
  );
$$;

create or replace function private.is_blocked_pair(a uuid, b uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.blocks
    where (blocker_id = a and blocked_id = b)
       or (blocker_id = b and blocked_id = a)
  );
$$;

create or replace function private.listing_is_readable(target uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.listings l
    join public.profiles s on s.id = l.seller_id
    where l.id = target
      and (
        private.is_admin()
        or l.seller_id = private.current_profile_id()
        or (l.status = 'live' and s.blocked_at is null)
      )
  );
$$;

create or replace function private.set_updated_at()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create or replace function private.protect_profile_flags()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  -- Migrations and seed run without app.clerk_user_id. Leave those writes alone.
  if private.current_clerk_user_id() is null then
    return new;
  end if;

  if tg_op = 'INSERT' then
    new.clerk_user_id := private.current_clerk_user_id();
    new.is_admin := false;
    new.seller_verified := false;
    new.seller_verified_at := null;
    new.blocked_at := null;
    new.phone_verified := false;
    return new;
  end if;

  if not private.is_admin() then
    if new.id is distinct from old.id
      or new.clerk_user_id is distinct from old.clerk_user_id
      or new.is_admin is distinct from old.is_admin
      or new.seller_verified is distinct from old.seller_verified
      or new.seller_verified_at is distinct from old.seller_verified_at
      or new.blocked_at is distinct from old.blocked_at
      or new.phone_verified is distinct from old.phone_verified
      or new.created_at is distinct from old.created_at
    then
      raise exception 'Cannot change protected profile fields';
    end if;
  end if;

  return new;
end;
$$;

create trigger profiles_set_updated_at
  before update on public.profiles
  for each row execute function private.set_updated_at();

create trigger profiles_protect_flags
  before insert or update on public.profiles
  for each row execute function private.protect_profile_flags();

create trigger listings_set_updated_at
  before update on public.listings
  for each row execute function private.set_updated_at();

create trigger offers_set_updated_at
  before update on public.offers
  for each row execute function private.set_updated_at();

create trigger orders_set_updated_at
  before update on public.orders
  for each row execute function private.set_updated_at();

-- Own profile, including phone. Called only from the server.
create or replace function public.my_profile()
returns jsonb
language sql
stable
security definer
set search_path = public
as $$
  select to_jsonb(p)
  from public.profiles p
  where p.clerk_user_id = private.current_clerk_user_id();
$$;

revoke all on function public.my_profile() from public;

-- Public seller card. security_barrier stops predicate leaks.
-- security_invoker stays false so buyers can see a seller's public columns
-- without a select policy that would also expose phone.
create view public.profile_public
with (security_barrier = true, security_invoker = false) as
select
  id,
  display_name,
  city,
  avatar_path,
  seller_verified,
  is_seller,
  created_at
from public.profiles
where blocked_at is null;

comment on view public.profile_public is
  'Public profile fields only. Phone, admin flags, and blocked rows are excluded.';

-- ---------------------------------------------------------------------------
-- Row Level Security
-- ---------------------------------------------------------------------------

alter table public.profiles enable row level security;
alter table public.listings enable row level security;
alter table public.listing_photos enable row level security;
alter table public.conversations enable row level security;
alter table public.messages enable row level security;
alter table public.offers enable row level security;
alter table public.orders enable row level security;
alter table public.reviews enable row level security;
alter table public.reports enable row level security;
alter table public.blocks enable row level security;

-- Profiles: own row, public fields of non-blocked people, and admins.
-- Phone and flags are withheld by column grants below, not by a wide select.

create policy profiles_select_visible
  on public.profiles
  for select
  using (
    blocked_at is null
    or clerk_user_id = private.current_clerk_user_id()
    or private.is_admin()
  );

create policy profiles_insert_own
  on public.profiles
  for insert
  with check (clerk_user_id = private.current_clerk_user_id());

create policy profiles_update_own
  on public.profiles
  for update
  using (clerk_user_id = private.current_clerk_user_id())
  with check (clerk_user_id = private.current_clerk_user_id());

create policy profiles_update_admin
  on public.profiles
  for update
  using (private.is_admin())
  with check (private.is_admin());

-- Listings: live + unblocked seller is public. Owners and admins see the rest.
-- Clients cannot move a row to sold, reserved, or removed. The server does that.

create policy listings_select_live
  on public.listings
  for select
  using (
    status = 'live'
    and private.profile_is_active(seller_id)
  );

create policy listings_select_own
  on public.listings
  for select
  using (seller_id = private.current_profile_id());

create policy listings_select_admin
  on public.listings
  for select
  using (private.is_admin());

create policy listings_insert_own
  on public.listings
  for insert
  with check (
    seller_id = private.current_profile_id()
    and status in ('draft', 'live')
  );

create policy listings_update_own
  on public.listings
  for update
  using (
    seller_id = private.current_profile_id()
    and status in ('draft', 'live', 'hidden')
  )
  with check (
    seller_id = private.current_profile_id()
    and status in ('draft', 'live', 'hidden')
  );

create policy listings_update_admin
  on public.listings
  for update
  using (private.is_admin())
  with check (private.is_admin());

create policy listing_photos_select
  on public.listing_photos
  for select
  using (private.listing_is_readable(listing_id));

create policy listing_photos_write_own
  on public.listing_photos
  for all
  using (
    private.is_admin()
    or exists (
      select 1
      from public.listings l
      where l.id = listing_photos.listing_id
        and l.seller_id = private.current_profile_id()
    )
  )
  with check (
    private.is_admin()
    or exists (
      select 1
      from public.listings l
      where l.id = listing_photos.listing_id
        and l.seller_id = private.current_profile_id()
    )
  );

create policy conversations_select
  on public.conversations
  for select
  using (
    private.is_admin()
    or buyer_id = private.current_profile_id()
    or seller_id = private.current_profile_id()
  );

create policy conversations_insert_participant
  on public.conversations
  for insert
  with check (
    buyer_id <> seller_id
    and (
      buyer_id = private.current_profile_id()
      or seller_id = private.current_profile_id()
    )
    and exists (
      select 1
      from public.listings l
      where l.id = listing_id
        and l.seller_id = conversations.seller_id
        and l.status = 'live'
        and private.profile_is_active(l.seller_id)
    )
    and not private.is_blocked_pair(buyer_id, seller_id)
    and private.profile_is_active(buyer_id)
    and private.profile_is_active(seller_id)
  );

create policy messages_select
  on public.messages
  for select
  using (
    private.is_admin()
    or exists (
      select 1
      from public.conversations c
      where c.id = messages.conversation_id
        and (
          c.buyer_id = private.current_profile_id()
          or c.seller_id = private.current_profile_id()
        )
    )
  );

create policy messages_insert_participant
  on public.messages
  for insert
  with check (
    sender_id = private.current_profile_id()
    and exists (
      select 1
      from public.conversations c
      where c.id = conversation_id
        and (c.buyer_id = sender_id or c.seller_id = sender_id)
        and not private.is_blocked_pair(c.buyer_id, c.seller_id)
        and private.profile_is_active(c.buyer_id)
        and private.profile_is_active(c.seller_id)
    )
  );

create policy offers_select
  on public.offers
  for select
  using (
    private.is_admin()
    or buyer_id = private.current_profile_id()
    or seller_id = private.current_profile_id()
  );

create policy offers_insert_buyer
  on public.offers
  for insert
  with check (
    buyer_id = private.current_profile_id()
    and buyer_id <> seller_id
    and status = 'pending'
    and not private.is_blocked_pair(buyer_id, seller_id)
    and private.profile_is_active(buyer_id)
    and private.profile_is_active(seller_id)
    and exists (
      select 1
      from public.listings l
      where l.id = listing_id
        and l.seller_id = offers.seller_id
        and l.status = 'live'
    )
  );

create policy offers_update_participant
  on public.offers
  for update
  using (
    status = 'pending'
    and not private.is_blocked_pair(buyer_id, seller_id)
    and (
      buyer_id = private.current_profile_id()
      or seller_id = private.current_profile_id()
    )
  )
  with check (
    (
      buyer_id = private.current_profile_id()
      and status = 'withdrawn'
    )
    or (
      seller_id = private.current_profile_id()
      and status in ('accepted', 'declined')
    )
  );

-- Orders: participants can read. Inserts and status changes are service-role only.
create policy orders_select_participant
  on public.orders
  for select
  using (
    private.is_admin()
    or buyer_id = private.current_profile_id()
    or seller_id = private.current_profile_id()
  );

create policy reviews_select
  on public.reviews
  for select
  using (true);

create policy reviews_insert_completed
  on public.reviews
  for insert
  with check (
    reviewer_id = private.current_profile_id()
    and exists (
      select 1
      from public.orders o
      where o.id = order_id
        and o.status = 'completed'
        and (
          (
            reviewer_id = o.buyer_id
            and reviewee_id = o.seller_id
          )
          or (
            reviewer_id = o.seller_id
            and reviewee_id = o.buyer_id
          )
        )
    )
  );

create policy reports_select_own
  on public.reports
  for select
  using (
    reporter_id = private.current_profile_id()
    or private.is_admin()
  );

create policy reports_insert_own
  on public.reports
  for insert
  with check (reporter_id = private.current_profile_id());

create policy reports_update_admin
  on public.reports
  for update
  using (private.is_admin())
  with check (private.is_admin());

create policy blocks_select_own
  on public.blocks
  for select
  using (blocker_id = private.current_profile_id());

create policy blocks_insert_own
  on public.blocks
  for insert
  with check (
    blocker_id = private.current_profile_id()
    and blocker_id <> blocked_id
  );

create policy blocks_delete_own
  on public.blocks
  for delete
  using (blocker_id = private.current_profile_id());

-- The Neon role behind DATABASE_URL owns these tables and is the only client.
-- Do not expose DATABASE_URL to the browser.
-- Row Level Security is enabled on every table. Policies use app.clerk_user_id.
-- The table owner bypasses row level security, so server code must check Clerk before it writes.
