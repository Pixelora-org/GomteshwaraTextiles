import Link from "next/link";
import { connection } from "next/server";
import { Suspense } from "react";

import { ListingImage } from "@/components/listing-image";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { viewerProfileId } from "@/lib/auth/viewer";
import {
  browseHref,
  parseBrowseFilters,
  type BrowseFilters,
} from "@/lib/browse-params";
import { PRODUCT } from "@/lib/config";
import { formatInr } from "@/lib/config";
import { copy } from "@/lib/copy";
import { browseListings } from "@/lib/db/listings";
import { conditions, listingCategories } from "@/lib/listing-form";

const fieldClass =
  "h-11 w-full rounded-lg border border-input bg-transparent px-2.5 text-base outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50";

export default function BrowsePage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  return (
    <Suspense fallback={<BrowseFallback />}>
      <BrowseContent searchParams={searchParams} />
    </Suspense>
  );
}

async function BrowseContent({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  await connection();
  const filters = parseBrowseFilters(await searchParams);
  const viewerId = await viewerProfileId();
  const { listings, hasMore } = await browseListings(filters, viewerId);

  return (
    <div className="mx-auto flex w-full max-w-5xl flex-col gap-6 px-4 py-8">
      <div className="flex flex-col gap-2">
        <h1 className="text-3xl font-semibold tracking-tight">{copy.browse.title}</h1>
        <p className="text-base leading-7 text-muted-foreground">{copy.browse.intro}</p>
      </div>
      <FilterForm filters={filters} />
      {listings.length === 0 ? (
        <p className="text-base text-muted-foreground">{copy.browse.empty}</p>
      ) : (
        <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          {listings.map((listing) => (
            <li key={listing.id}>
              <Link
                href={`/listings/${listing.id}`}
                className="flex flex-col gap-3 rounded-xl border border-border p-3 focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-ring"
              >
                <ListingImage
                  src={listing.photoPath}
                  alt={listing.title}
                  className="h-44 w-full rounded-lg object-cover"
                />
                <div className="flex flex-col gap-1">
                  <h2 className="text-base font-medium">{listing.title}</h2>
                  <p className="text-sm text-muted-foreground">
                    {listing.city} · {copy.samples.sizeLabel} {listing.sizeLabel} ·{" "}
                    {listing.condition}
                  </p>
                  <p className="text-lg font-semibold">{formatInr(listing.pricePaise)}</p>
                </div>
              </Link>
            </li>
          ))}
        </ul>
      )}
      <nav className="flex items-center justify-between gap-3" aria-label={copy.browse.page}>
        {filters.page > 1 ? (
          <Button asChild variant="outline" className="h-11">
            <Link href={browseHref(filters, { page: filters.page - 1 })}>
              {copy.browse.previous}
            </Link>
          </Button>
        ) : (
          <span />
        )}
        <p className="text-sm text-muted-foreground">
          {copy.browse.page} {filters.page}
        </p>
        {hasMore ? (
          <Button asChild variant="outline" className="h-11">
            <Link href={browseHref(filters, { page: filters.page + 1 })}>
              {copy.browse.next}
            </Link>
          </Button>
        ) : (
          <span />
        )}
      </nav>
    </div>
  );
}

function FilterForm({ filters }: { filters: BrowseFilters }) {
  return (
    <form action="/browse" className="grid grid-cols-1 gap-3">
      <label className="flex flex-col gap-2 text-sm font-medium">
        {copy.browse.search}
        <Input
          name="q"
          defaultValue={filters.q}
          placeholder={copy.browse.searchHint}
          className="h-11"
        />
      </label>
      <label className="flex flex-col gap-2 text-sm font-medium">
        {copy.browse.city}
        <select name="city" defaultValue={filters.city} className={fieldClass}>
          {PRODUCT.launchCities.map((city) => (
            <option key={city} value={city}>
              {city}
            </option>
          ))}
        </select>
      </label>
      <label className="flex flex-col gap-2 text-sm font-medium">
        {copy.browse.category}
        <select name="category" defaultValue={filters.category} className={fieldClass}>
          <option value="">{copy.browse.anyCategory}</option>
          {listingCategories.map((category) => (
            <option key={category} value={category}>
              {copy.listingLabels.categories[category]}
            </option>
          ))}
        </select>
      </label>
      <label className="flex flex-col gap-2 text-sm font-medium">
        {copy.browse.size}
        <Input name="size" defaultValue={filters.size} className="h-11" />
      </label>
      <label className="flex flex-col gap-2 text-sm font-medium">
        {copy.browse.condition}
        <select name="condition" defaultValue={filters.condition} className={fieldClass}>
          <option value="">{copy.browse.anyCondition}</option>
          {conditions.map((condition) => (
            <option key={condition} value={condition}>
              {copy.listingLabels.conditions[condition]}
            </option>
          ))}
        </select>
      </label>
      <label className="flex flex-col gap-2 text-sm font-medium">
        {copy.browse.minPrice}
        <Input
          name="min"
          inputMode="numeric"
          defaultValue={filters.minRupees}
          className="h-11"
        />
      </label>
      <label className="flex flex-col gap-2 text-sm font-medium">
        {copy.browse.maxPrice}
        <Input
          name="max"
          inputMode="numeric"
          defaultValue={filters.maxRupees}
          className="h-11"
        />
      </label>
      <label className="flex flex-col gap-2 text-sm font-medium">
        {copy.browse.sort}
        <select name="sort" defaultValue={filters.sort} className={fieldClass}>
          <option value="newest">{copy.browse.sorts.newest}</option>
          <option value="price_asc">{copy.browse.sorts.price_asc}</option>
          <option value="price_desc">{copy.browse.sorts.price_desc}</option>
        </select>
      </label>
      <div className="flex flex-col gap-3 sm:flex-row">
        <Button type="submit" className="h-12 text-base">
          {copy.browse.apply}
        </Button>
        <Button asChild variant="outline" className="h-12 text-base">
          <Link href="/browse">{copy.browse.clear}</Link>
        </Button>
      </div>
    </form>
  );
}

function BrowseFallback() {
  return (
    <div className="mx-auto flex w-full max-w-5xl flex-col gap-4 px-4 py-8">
      <Skeleton className="h-8 w-40" />
      <Skeleton className="h-11 w-full" />
      <Skeleton className="h-64 w-full" />
    </div>
  );
}
