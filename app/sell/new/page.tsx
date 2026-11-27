import { Suspense } from "react";

import { AccountUnavailable } from "@/components/account-unavailable";
import { ListingEditor } from "@/components/listing-editor";
import { Skeleton } from "@/components/ui/skeleton";
import { requireMember } from "@/lib/auth/member";
import { copy } from "@/lib/copy";
import { redirect } from "next/navigation";
import type { ListingFormValues } from "@/lib/listing-form";

export default function NewListingPage() {
  return (
    <Suspense fallback={<Skeleton className="mx-4 mt-8 h-40" />}>
      <NewListingContent />
    </Suspense>
  );
}

async function NewListingContent() {
  const gate = await requireMember();

  if (gate.kind === "blocked") {
    return <AccountUnavailable />;
  }

  if (!gate.profile.isSeller) {
    redirect("/sell");
  }

  const values: ListingFormValues = {
    title: "",
    description: "",
    brand: "",
    category: "ethnic",
    subcategory: "saree",
    sizeSystem: "in_alpha",
    sizeLabel: "M",
    bust: "",
    waist: "",
    hip: "",
    length: "",
    shoulder: "",
    chest: "",
    condition: "good",
    flaws: "",
    priceRupees: "",
    city: gate.profile.city,
    pincode: gate.profile.pincode ?? "",
  };

  return (
    <section className="mx-auto flex w-full max-w-lg flex-col gap-4 px-4 py-8">
      <h1 className="text-2xl font-semibold tracking-tight">{copy.sell.newListing}</h1>
      <ListingEditor listingId={null} status={null} values={values} photos={[]} />
    </section>
  );
}
