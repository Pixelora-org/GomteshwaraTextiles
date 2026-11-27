import "server-only";

import { copy } from "@/lib/copy";
import { query } from "@/lib/db/pool";
import {
  browsePageSize,
  type BrowseFilters,
} from "@/lib/browse-params";

export type LiveListing = {
  id: string;
  title: string;
  category: string;
  sizeLabel: string;
  condition: string;
  city: string;
  pricePaise: number;
};

export type BrowseListing = LiveListing & {
  photoPath: string | null;
  categoryKey: string;
  conditionKey: string;
};

type ListingRow = {
  id: string;
  title: string;
  category: string;
  size_label: string;
  condition: string;
  city: string;
  price_paise: number;
  photo_path?: string | null;
};

function label(group: Record<string, string>, value: string) {
  return group[value] ?? value;
}

export async function listLiveListings(): Promise<LiveListing[]> {
  const rows = await query<ListingRow>(
    `select l.id, l.title, l.category, l.size_label, l.condition, l.city, l.price_paise
     from public.listings l
     join public.profiles s on s.id = l.seller_id
     where l.status = 'live' and s.blocked_at is null
     order by l.published_at desc nulls last, l.created_at desc
     limit 24`,
  );

  return rows.map((row) => ({
    id: row.id,
    title: row.title,
    category: label(copy.listingLabels.categories, row.category),
    sizeLabel: row.size_label,
    condition: label(copy.listingLabels.conditions, row.condition),
    city: row.city,
    pricePaise: row.price_paise,
  }));
}

export async function browseListings(
  filters: BrowseFilters,
  viewerProfileId: string | null,
) {
  const like = filters.q
    ? `%${filters.q.replace(/[\\%_]/g, (char) => `\\${char}`)}%`
    : null;
  let minPaise = filters.minRupees ? Number(filters.minRupees) * 100 : null;
  let maxPaise = filters.maxRupees ? Number(filters.maxRupees) * 100 : null;

  if (minPaise !== null && maxPaise !== null && minPaise > maxPaise) {
    const swap = minPaise;
    minPaise = maxPaise;
    maxPaise = swap;
  }

  const order =
    filters.sort === "price_asc"
      ? "l.price_paise asc, l.published_at desc"
      : filters.sort === "price_desc"
        ? "l.price_paise desc, l.published_at desc"
        : "l.published_at desc nulls last, l.created_at desc";

  const params = [
    filters.city,
    filters.category || null,
    filters.size || null,
    filters.condition || null,
    minPaise,
    maxPaise,
    like,
    viewerProfileId,
    browsePageSize + 1,
    (filters.page - 1) * browsePageSize,
  ];

  const rows = await query<ListingRow>(
    `select l.id, l.title, l.category, l.size_label, l.condition, l.city, l.price_paise,
            (
              select p.storage_path
              from public.listing_photos p
              where p.listing_id = l.id
              order by p.sort_order asc
              limit 1
            ) as photo_path
     from public.listings l
     join public.profiles s on s.id = l.seller_id
     where l.status = 'live'
       and s.blocked_at is null
       and l.city = $1
       and ($2::text is null or l.category = $2)
       and ($3::text is null or l.size_label = $3)
       and ($4::text is null or l.condition = $4)
       and ($5::int is null or l.price_paise >= $5)
       and ($6::int is null or l.price_paise <= $6)
       and (
         $7::text is null
         or l.title ilike $7 escape '\\'
         or coalesce(l.brand, '') ilike $7 escape '\\'
         or l.description ilike $7 escape '\\'
       )
       and (
         $8::uuid is null
         or not exists (
           select 1 from public.blocks b
           where b.blocker_id = $8 and b.blocked_id = l.seller_id
         )
       )
     order by ${order}
     limit $9 offset $10`,
    params,
  );

  const hasMore = rows.length > browsePageSize;

  return {
    hasMore,
    listings: rows.slice(0, browsePageSize).map((row) => ({
      id: row.id,
      title: row.title,
      category: label(copy.listingLabels.categories, row.category),
      categoryKey: row.category,
      sizeLabel: row.size_label,
      condition: label(copy.listingLabels.conditions, row.condition),
      conditionKey: row.condition,
      city: row.city,
      pricePaise: row.price_paise,
      photoPath: row.photo_path ?? null,
    })),
  };
}

export type PublicListing = {
  id: string;
  title: string;
  description: string;
  brand: string | null;
  category: string;
  subcategory: string | null;
  sizeSystem: string;
  sizeLabel: string;
  measurements: Record<string, number> | null;
  condition: string;
  flaws: string | null;
  pricePaise: number;
  city: string;
  status: "live" | "sold";
  seller: {
    id: string;
    displayName: string;
    city: string;
    avatarPath: string | null;
    sellerVerified: boolean;
    isSeller: boolean;
    createdAt: Date;
  };
  photos: { storagePath: string; kind: string; sortOrder: number }[];
};

type PublicRow = {
  id: string;
  title: string;
  description: string;
  brand: string | null;
  category: string;
  subcategory: string | null;
  size_system: string;
  size_label: string;
  measurements: Record<string, number> | null;
  condition: string;
  flaws: string | null;
  price_paise: number;
  city: string;
  status: string;
  seller_id: string;
  display_name: string;
  seller_city: string;
  avatar_path: string | null;
  seller_verified: boolean;
  is_seller: boolean;
  seller_created_at: Date;
};

export async function getPublicListing(
  listingId: string,
  viewerProfileId: string | null,
) {
  const rows = await query<PublicRow>(
    `select l.id, l.title, l.description, l.brand, l.category, l.subcategory,
            l.size_system, l.size_label, l.measurements, l.condition, l.flaws,
            l.price_paise, l.city, l.status,
            s.id as seller_id, s.display_name, s.city as seller_city,
            s.avatar_path, s.seller_verified, s.is_seller, s.created_at as seller_created_at
     from public.listings l
     join public.profile_public s on s.id = l.seller_id
     where l.id = $1
       and l.status in ('live', 'sold')
       and (
         $2::uuid is null
         or not exists (
           select 1 from public.blocks b
           where b.blocker_id = $2 and b.blocked_id = l.seller_id
         )
       )`,
    [listingId, viewerProfileId],
  );

  const row = rows[0];
  if (!row || (row.status !== "live" && row.status !== "sold")) {
    return null;
  }

  const photos = await query<{
    storage_path: string;
    kind: string;
    sort_order: number;
  }>(
    `select storage_path, kind, sort_order
     from public.listing_photos
     where listing_id = $1
     order by sort_order asc`,
    [listingId],
  );

  return {
    id: row.id,
    title: row.title,
    description: row.description,
    brand: row.brand,
    category: row.category,
    subcategory: row.subcategory,
    sizeSystem: row.size_system,
    sizeLabel: row.size_label,
    measurements: row.measurements,
    condition: row.condition,
    flaws: row.flaws,
    pricePaise: row.price_paise,
    city: row.city,
    status: row.status,
    seller: {
      id: row.seller_id,
      displayName: row.display_name,
      city: row.seller_city,
      avatarPath: row.avatar_path,
      sellerVerified: row.seller_verified,
      isSeller: row.is_seller,
      createdAt: row.seller_created_at,
    },
    photos: photos.map((photo) => ({
      storagePath: photo.storage_path,
      kind: photo.kind,
      sortOrder: photo.sort_order,
    })),
  } satisfies PublicListing;
}

