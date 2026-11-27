-- Meetup confirmation, handover times, and a buyer delivery address.
-- A paid meetup completes when both sides confirm handover.
-- If only one side confirms, the other has 48 hours to dispute.
-- After that, the next order view marks it completed. There is no scheduled job.

alter table public.orders
  add column meetup_buyer_confirmed boolean not null default false,
  add column meetup_seller_confirmed boolean not null default false,
  add column handover_buyer_at timestamptz,
  add column handover_seller_at timestamptz,
  add column ship_to jsonb;

comment on column public.orders.meetup_buyer_confirmed is
  'Buyer confirmed the current meetup proposal. A new proposal clears both confirmation flags.';

comment on column public.orders.handover_buyer_at is
  'When the buyer confirmed the clothes were handed over. One confirmation starts a 48 hour window for the other side to dispute.';

comment on column public.orders.ship_to is
  'Buyer delivery address: name, phone, line, city, pincode. Phone is 10 digits. No card data.';
