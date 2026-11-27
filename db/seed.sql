-- Fake demo rows. Not real people.
-- City matches PRODUCT.defaultCity in lib/config.ts (Bengaluru).

insert into public.profiles (
  id,
  clerk_user_id,
  display_name,
  phone,
  phone_verified,
  city,
  pincode,
  bio,
  is_seller,
  seller_verified
) values
  (
    '11111111-1111-4111-8111-111111111111',
    'seed_clerk_seller_meera',
    'Demo Seller Meera',
    '9000000001',
    false,
    'Bengaluru',
    '560001',
    'Sample seller account for the seed file.',
    true,
    true
  ),
  (
    '22222222-2222-4222-8222-222222222222',
    'seed_clerk_buyer_arun',
    'Demo Buyer Arun',
    '9000000002',
    false,
    'Bengaluru',
    '560038',
    'Sample buyer account for the seed file.',
    false,
    false
  );

insert into public.listings (
  id,
  seller_id,
  title,
  description,
  brand,
  category,
  subcategory,
  size_system,
  size_label,
  measurements,
  condition,
  flaws,
  price_paise,
  city,
  pincode,
  status,
  published_at
) values
  (
    '33333333-3333-4333-8333-333333333333',
    '11111111-1111-4111-8111-111111111111',
    'Handloom cotton saree',
    'Sample ethnic-wear listing. Soft cotton, worn twice.',
    'Demo Weaves',
    'ethnic',
    'saree',
    'free',
    'Free size',
    '{"length": 550}'::jsonb,
    'like_new',
    null,
    240000,
    'Bengaluru',
    '560001',
    'live',
    now()
  ),
  (
    '44444444-4444-4444-8444-444444444444',
    '11111111-1111-4111-8111-111111111111',
    'Linen shirt',
    'Sample western listing. Pale blue, no stains.',
    'Demo Cloth',
    'western',
    'shirt',
    'in_alpha',
    'L',
    '{"chest": 104, "length": 74}'::jsonb,
    'good',
    null,
    90000,
    'Bengaluru',
    '560001',
    'live',
    now()
  ),
  (
    '55555555-5555-4555-8555-555555555555',
    '11111111-1111-4111-8111-111111111111',
    'Kids cotton kurta',
    'Sample kids listing. Festive print.',
    'Demo Kids',
    'kids',
    'kurta',
    'in_numeric',
    '32',
    '{"chest": 64, "length": 58}'::jsonb,
    'like_new',
    null,
    65000,
    'Bengaluru',
    '560001',
    'live',
    now()
  );

insert into public.listing_photos (listing_id, storage_path, sort_order, kind)
values
  (
    '33333333-3333-4333-8333-333333333333',
    '11111111-1111-4111-8111-111111111111/33333333-3333-4333-8333-333333333333/front.jpg',
    0,
    'front'
  ),
  (
    '33333333-3333-4333-8333-333333333333',
    '11111111-1111-4111-8111-111111111111/33333333-3333-4333-8333-333333333333/back.jpg',
    1,
    'back'
  ),
  (
    '33333333-3333-4333-8333-333333333333',
    '11111111-1111-4111-8111-111111111111/33333333-3333-4333-8333-333333333333/label.jpg',
    2,
    'label'
  );
