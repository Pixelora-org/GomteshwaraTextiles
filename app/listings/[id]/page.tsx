import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { Suspense } from "react";

import { ListingImage } from "@/components/listing-image";
import { ReviewForm } from "@/components/checkout-forms";
import { SignInForTrust, TrustPanel } from "@/components/trust-panel";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { viewerProfileId } from "@/lib/auth/viewer";
import { formatInr } from "@/lib/config";
import { copy } from "@/lib/copy";
import { getPublicListing } from "@/lib/db/listings";
import { reviewableSellerOrder, sellerRating } from "@/lib/db/trust";
import { z } from "zod";

type ListingParams = { params: Promise<{ id: string }> };

export async function generateMetadata({ params }: ListingParams): Promise<Metadata> {
  const { id } = await params;
  if (!z.string().uuid().safeParse(id).success) {
    return { title: copy.listingPage.missing };
  }

  const listing = await getPublicListing(id, await viewerProfileId());

  if (!listing) {
    return { title: copy.listingPage.missing };
  }

  return {
    title: listing.title,
    description: listing.description.slice(0, 160),
  };
}

export default function ListingPage({ params }: ListingParams) {
  return (
    <Suspense fallback={<Skeleton className="mx-4 mt-8 h-80" />}>
      <ListingContent params={params} />
    </Suspense>
  );
}

async function ListingContent({ params }: ListingParams) {
  await connection();
  const { id } = await params;
  if (!z.string().uuid().safeParse(id).success) {
    notFound();
  }
  const viewerId = await viewerProfileId();
  const listing = await getPublicListing(id, viewerId);

  if (!listing) {
    notFound();
  }

  const category =
    copy.listingLabels.categories[
      listing.category as keyof typeof copy.listingLabels.categories
    ] ?? listing.category;
  const condition =
    copy.listingLabels.conditions[
      listing.condition as keyof typeof copy.listingLabels.conditions
    ] ?? listing.condition;
  const sizeSystem =
    copy.listingForm.sizeSystems[
      listing.sizeSystem as keyof typeof copy.listingForm.sizeSystems
    ] ?? listing.sizeSystem;
  const subcategory =
    listing.category === "ethnic" && listing.subcategory
      ? copy.listingForm.ethnic[
          listing.subcategory as keyof typeof copy.listingForm.ethnic
        ] ?? listing.subcategory
      : listing.subcategory;
  const measurements = Object.entries(listing.measurements ?? {});
  const sold = listing.status === "sold";
  const cover = listing.photos[0];
  const ownListing = viewerId === listing.seller.id;
  const rating = await sellerRating(listing.seller.id);
  const reviewOrderId =
    viewerId && !ownListing ? await reviewableSellerOrder(viewerId, listing.seller.id) : null;
  const ratingLabel =
    rating.count > 0
      ? `${new Intl.NumberFormat("en-IN", { maximumFractionDigits: 1 }).format(rating.average)} · ${rating.count} ${copy.listingPage.ratings}`
      : copy.listingPage.noRatings;

  return (
    <article className="mx-auto flex w-full max-w-lg flex-col gap-5 px-4 py-8 pb-44">
      {cover ? (
        <ListingImage
          src={cover.storagePath}
          alt={listing.title}
          className="h-72 w-full rounded-xl object-cover"
        />
      ) : (
        <div className="flex h-40 items-end rounded-xl bg-accent px-3 py-3 text-sm">
          {copy.listingPage.noPhotos}
        </div>
      )}
      {listing.photos.length > 1 ? (
        <ul className="flex gap-2 overflow-x-auto">
          {listing.photos.slice(1).map((photo) => (
            <li key={`${photo.sortOrder}-${photo.kind}`} className="shrink-0">
              <ListingImage
                src={photo.storagePath}
                alt={
                  copy.listingForm.kinds[
                    photo.kind as keyof typeof copy.listingForm.kinds
                  ] ?? photo.kind
                }
                className="h-20 w-20 rounded-lg object-cover"
              />
            </li>
          ))}
        </ul>
      ) : null}
      <div className="flex flex-col gap-2">
        <div className="flex flex-wrap gap-2">
          <Badge variant="secondary">{category}</Badge>
          {sold ? <Badge>{copy.listingPage.sold}</Badge> : null}
          {listing.seller.sellerVerified ? (
            <Badge>{copy.listingPage.verified}</Badge>
          ) : null}
        </div>
        <h1 className="text-3xl font-semibold tracking-tight">{listing.title}</h1>
        <p className="text-2xl font-semibold">{formatInr(listing.pricePaise)}</p>
      </div>
      <p className="text-base leading-7">{listing.description}</p>
      <dl className="grid grid-cols-1 gap-3 text-sm">
        {listing.brand ? (
          <div>
            <dt className="text-muted-foreground">{copy.listingPage.brand}</dt>
            <dd>{listing.brand}</dd>
          </div>
        ) : null}
        {subcategory ? (
          <div>
            <dt className="text-muted-foreground">{copy.listingForm.subcategory}</dt>
            <dd>{subcategory}</dd>
          </div>
        ) : null}
        <div>
          <dt className="text-muted-foreground">{copy.listingPage.sizeSystem}</dt>
          <dd>
            {sizeSystem} · {listing.sizeLabel}
          </dd>
        </div>
        <div>
          <dt className="text-muted-foreground">{copy.listingForm.condition}</dt>
          <dd>{condition}</dd>
        </div>
        <div>
          <dt className="text-muted-foreground">{copy.listingForm.city}</dt>
          <dd>{listing.city}</dd>
        </div>
        {measurements.length > 0 ? (
          <div>
            <dt className="text-muted-foreground">{copy.listingPage.measurements}</dt>
            <dd>
              {measurements
                .map(([key, value]) => {
                  const label =
                    copy.listingForm[
                      key as keyof Pick<
                        typeof copy.listingForm,
                        "bust" | "waist" | "hip" | "length" | "shoulder" | "chest"
                      >
                    ];
                  return `${typeof label === "string" ? label : key} ${value} cm`;
                })
                .join(", ")}
            </dd>
          </div>
        ) : null}
        {listing.flaws ? (
          <div>
            <dt className="text-muted-foreground">{copy.listingPage.flaws}</dt>
            <dd>{listing.flaws}</dd>
          </div>
        ) : null}
        <div>
          <dt className="text-muted-foreground">{copy.listingPage.seller}</dt>
          <dd>
            {listing.seller.displayName}
            {listing.seller.sellerVerified ? ` · ${copy.listingPage.verified}` : ""}
          </dd>
          {listing.seller.sellerVerified ? (
            <p className="text-muted-foreground">{copy.profile.verifiedRule}</p>
          ) : null}
          <p>{ratingLabel}</p>
        </div>
      </dl>
      <p className="rounded-lg bg-accent px-3 py-3 text-sm leading-6 text-accent-foreground">
        {copy.safety.payOnly}
      </p>
      {ownListing ? null : viewerId ? (
        <TrustPanel
          targets={[
            { type: "listing", id: listing.id, label: copy.trust.reportListing },
            { type: "profile", id: listing.seller.id, label: copy.trust.reportPerson },
          ]}
          blockProfileId={listing.seller.id}
        />
      ) : (
        <SignInForTrust redirectTo={`/listings/${listing.id}`} />
      )}
      {reviewOrderId ? <ReviewForm orderId={reviewOrderId} /> : null}
      {sold || ownListing ? null : (
        <div className="fixed inset-x-0 bottom-0 z-20 border-t border-border bg-background p-4">
          <div className="mx-auto flex w-full max-w-lg flex-col gap-2">
            <Button asChild className="h-12 text-base">
              <Link href={`/checkout?listingId=${listing.id}`}>{copy.listingPage.buy}</Link>
            </Button>
            <Button asChild variant="outline" className="h-12 text-base">
              <Link href={`/messages/new?listingId=${listing.id}`}>{copy.listingPage.message}</Link>
            </Button>
          </div>
        </div>
      )}
    </article>
  );
}
