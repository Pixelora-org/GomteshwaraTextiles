import "server-only";

import type { QueryResultRow } from "pg";

import {
  measurementsFromForm,
  type ListingFormValues,
} from "@/lib/listing-form";
import { query, type Sql } from "@/lib/db/pool";
import { withUser } from "@/lib/db/with-user";

export type SellerListing = {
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
  pincode: string | null;
  status: string;
  publishedAt: Date | null;
};

export type ListingPhoto = {
  id: string;
  storagePath: string;
  sortOrder: number;
  kind: string;
};

type ListingRow = QueryResultRow & {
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
  pincode: string | null;
  status: string;
  published_at: Date | null;
};

const listingColumns = `
  id, title, description, brand, category, subcategory, size_system, size_label,
  measurements, condition, flaws, price_paise, city, pincode, status, published_at
`;

function mapListing(row: ListingRow): SellerListing {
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
    pincode: row.pincode,
    status: row.status,
    publishedAt: row.published_at,
  };
}

export async function listOwnListings(sellerId: string) {
  const rows = await query<ListingRow>(
    `select ${listingColumns}
     from public.listings
     where seller_id = $1
     order by updated_at desc`,
    [sellerId],
  );

  return rows.map(mapListing);
}

export async function getOwnListing(sellerId: string, listingId: string) {
  const rows = await query<ListingRow>(
    `select ${listingColumns}
     from public.listings
     where id = $1 and seller_id = $2`,
    [listingId, sellerId],
  );

  return rows[0] ? mapListing(rows[0]) : null;
}

export async function listListingPhotos(listingId: string) {
  const rows = await query<
    QueryResultRow & {
      id: string;
      storage_path: string;
      sort_order: number;
      kind: string;
    }
  >(
    `select id, storage_path, sort_order, kind
     from public.listing_photos
     where listing_id = $1
     order by sort_order asc`,
    [listingId],
  );

  return rows.map((row) => ({
    id: row.id,
    storagePath: row.storage_path,
    sortOrder: row.sort_order,
    kind: row.kind,
  }));
}

function listingValues(values: ListingFormValues, status: string) {
  return [
    values.title,
    values.description,
    values.brand || null,
    values.category,
    values.subcategory || null,
    values.sizeSystem,
    values.sizeLabel,
    JSON.stringify(measurementsFromForm(values)),
    values.condition,
    values.flaws || null,
    Number(values.priceRupees) * 100,
    values.city,
    values.pincode || null,
    status,
  ];
}

export async function insertOwnListing(values: ListingFormValues) {
  return withUser(async ({ sql }) => {
    const profile = await sql<
      QueryResultRow & { id: string; is_seller: boolean; blocked_at: Date | null }
    >(
      `select id, is_seller, blocked_at
       from public.profiles
       where clerk_user_id = current_setting('app.clerk_user_id', true)`,
    );
    const seller = profile[0];

    if (!seller || seller.blocked_at || !seller.is_seller) {
      throw new Error("Only sellers can create listings");
    }

    const rows = await sql<ListingRow>(
      `insert into public.listings (
         seller_id, title, description, brand, category, subcategory,
         size_system, size_label, measurements, condition, flaws,
         price_paise, city, pincode, status
       ) values (
         $1, $2, $3, $4, $5, $6, $7, $8, $9::jsonb, $10, $11, $12, $13, $14, $15
       )
       returning ${listingColumns}`,
      [seller.id, ...listingValues(values, "draft")],
    );

    const row = rows[0];
    if (!row) {
      throw new Error("Listing was not saved");
    }

    return mapListing(row);
  });
}

export async function updateOwnListing(
  listingId: string,
  values: ListingFormValues,
  status: string,
) {
  return withUser(async ({ sql }) => {
    const rows = await sql<ListingRow>(
      `update public.listings
       set title = $2,
           description = $3,
           brand = $4,
           category = $5,
           subcategory = $6,
           size_system = $7,
           size_label = $8,
           measurements = $9::jsonb,
           condition = $10,
           flaws = $11,
           price_paise = $12,
           city = $13,
           pincode = $14,
           status = $15,
           published_at = case
             when $15 = 'live' then coalesce(published_at, now())
             else published_at
           end
       where id = $1
         and seller_id = (
           select id from public.profiles
           where clerk_user_id = current_setting('app.clerk_user_id', true)
             and blocked_at is null
             and is_seller = true
         )
         and status <> 'sold'
       returning ${listingColumns}`,
      [listingId, ...listingValues(values, status)],
    );

    return rows[0] ? mapListing(rows[0]) : null;
  });
}

async function ownedListing(sql: Sql, listingId: string) {
  const rows = await sql<
    QueryResultRow & {
      id: string;
      seller_id: string;
      status: string;
    }
  >(
    `select l.id, l.seller_id, l.status
     from public.listings l
     join public.profiles p on p.id = l.seller_id
     where l.id = $1
       and p.clerk_user_id = current_setting('app.clerk_user_id', true)
       and p.blocked_at is null
       and p.is_seller = true`,
    [listingId],
  );

  return rows[0] ?? null;
}

export async function addOwnListingPhoto(input: {
  listingId: string;
  storagePath: string;
  kind: string;
}) {
  return withUser(async ({ sql }) => {
    const listing = await ownedListing(sql, input.listingId);
    if (!listing || listing.status === "sold") {
      return null;
    }

    const count = await sql<QueryResultRow & { n: number }>(
      `select count(*)::int as n from public.listing_photos where listing_id = $1`,
      [input.listingId],
    );
    if ((count[0]?.n ?? 0) >= 8) {
      throw new Error("Use at most 8 photos");
    }

    const next = await sql<QueryResultRow & { sort_order: number }>(
      `select coalesce(max(sort_order), -1) + 1 as sort_order
       from public.listing_photos where listing_id = $1`,
      [input.listingId],
    );

    const rows = await sql<
      QueryResultRow & {
        id: string;
        storage_path: string;
        sort_order: number;
        kind: string;
      }
    >(
      `insert into public.listing_photos (listing_id, storage_path, sort_order, kind)
       values ($1, $2, $3, $4)
       returning id, storage_path, sort_order, kind`,
      [input.listingId, input.storagePath, next[0]?.sort_order ?? 0, input.kind],
    );

    const row = rows[0];
    if (!row) {
      throw new Error("Photo was not saved");
    }

    return {
      id: row.id,
      storagePath: row.storage_path,
      sortOrder: row.sort_order,
      kind: row.kind,
    };
  });
}

export async function deleteOwnListingPhoto(listingId: string, photoId: string) {
  return withUser(async ({ sql }) => {
    const listing = await ownedListing(sql, listingId);
    if (!listing) {
      return null;
    }

    const rows = await sql<QueryResultRow & { storage_path: string }>(
      `delete from public.listing_photos
       where id = $1 and listing_id = $2
       returning storage_path`,
      [photoId, listingId],
    );

    return rows[0]?.storage_path ?? null;
  });
}

export async function reorderOwnListingPhotos(listingId: string, photoIds: string[]) {
  return withUser(async ({ sql }) => {
    const listing = await ownedListing(sql, listingId);
    if (!listing) {
      return false;
    }

    await sql(
      `update public.listing_photos
       set sort_order = sort_order + 1000
       where listing_id = $1`,
      [listingId],
    );

    for (const [index, photoId] of photoIds.entries()) {
      await sql(
        `update public.listing_photos
         set sort_order = $3
         where id = $1 and listing_id = $2`,
        [photoId, listingId, index],
      );
    }

    return true;
  });
}
