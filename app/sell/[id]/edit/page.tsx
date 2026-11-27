import { notFound } from "next/navigation";
import { Suspense } from "react";

import { AccountUnavailable } from "@/components/account-unavailable";
import { ListingEditor } from "@/components/listing-editor";
import { Skeleton } from "@/components/ui/skeleton";
import { requireMember } from "@/lib/auth/member";
import { copy } from "@/lib/copy";
import {
  getOwnListing,
  listListingPhotos,
} from "@/lib/db/seller-listings";
import type { ListingFormValues } from "@/lib/listing-form";
import { redirect } from "next/navigation";

export default function EditListingPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  return (
    <Suspense fallback={<Skeleton className="mx-4 mt-8 h-40" />}>
      <EditListingContent params={params} />
    </Suspense>
  );
}

async function EditListingContent({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const gate = await requireMember();

  if (gate.kind === "blocked") {
    return <AccountUnavailable />;
  }

  if (!gate.profile.isSeller) {
    redirect("/sell");
  }

  const listing = await getOwnListing(gate.profile.id, id);
  if (!listing) {
    notFound();
  }

  const photos = await listListingPhotos(listing.id);
  const measurements = listing.measurements ?? {};
  const values: ListingFormValues = {
    title: listing.title,
    description: listing.description,
    brand: listing.brand ?? "",
    category: listing.category as ListingFormValues["category"],
    subcategory: listing.subcategory ?? "",
    sizeSystem: listing.sizeSystem as ListingFormValues["sizeSystem"],
    sizeLabel: listing.sizeLabel,
    bust: measurements.bust ? String(measurements.bust) : "",
    waist: measurements.waist ? String(measurements.waist) : "",
    hip: measurements.hip ? String(measurements.hip) : "",
    length: measurements.length ? String(measurements.length) : "",
    shoulder: measurements.shoulder ? String(measurements.shoulder) : "",
    chest: measurements.chest ? String(measurements.chest) : "",
    condition: listing.condition as ListingFormValues["condition"],
    flaws: listing.flaws ?? "",
    priceRupees: String(Math.round(listing.pricePaise / 100)),
    city: listing.city,
    pincode: listing.pincode ?? "",
  };

  return (
    <section className="mx-auto flex w-full max-w-lg flex-col gap-4 px-4 py-8">
      <h1 className="text-2xl font-semibold tracking-tight">{copy.sell.edit}</h1>
      <ListingEditor
        listingId={listing.id}
        status={listing.status}
        values={values}
        photos={photos}
      />
    </section>
  );
}
