import Link from "next/link";
import { Suspense } from "react";

import { AccountUnavailable } from "@/components/account-unavailable";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { requireMember } from "@/lib/auth/member";
import { formatInr } from "@/lib/config";
import { copy } from "@/lib/copy";
import { listOwnListings } from "@/lib/db/seller-listings";

export default function SellPage() {
  return (
    <Suspense fallback={<Skeleton className="mx-4 mt-8 h-24" />}>
      <SellContent />
    </Suspense>
  );
}

async function SellContent() {
  const gate = await requireMember();

  if (gate.kind === "blocked") {
    return <AccountUnavailable />;
  }

  if (!gate.profile.isSeller) {
    return (
      <section className="mx-auto flex w-full max-w-lg flex-col gap-4 px-4 py-8">
        <h1 className="text-2xl font-semibold tracking-tight">{copy.sell.title}</h1>
        <p className="text-base leading-7 text-muted-foreground">{copy.sell.needSeller}</p>
        <Button asChild className="h-12 text-base">
          <Link href="/account/profile">{copy.sell.openProfile}</Link>
        </Button>
      </section>
    );
  }

  const listings = await listOwnListings(gate.profile.id);

  return (
    <section className="mx-auto flex w-full max-w-lg flex-col gap-4 px-4 py-8">
      <div className="flex items-center justify-between gap-3">
        <h1 className="text-2xl font-semibold tracking-tight">{copy.sell.title}</h1>
        <Button asChild className="h-11 shrink-0">
          <Link href="/sell/new">{copy.sell.newListing}</Link>
        </Button>
      </div>
      {listings.length === 0 ? (
        <p className="text-base text-muted-foreground">{copy.sell.empty}</p>
      ) : (
        <ul className="flex flex-col gap-3">
          {listings.map((listing) => (
            <li key={listing.id} className="flex flex-col gap-2 rounded-lg border border-border p-4">
              <div className="flex items-start justify-between gap-3">
                <h2 className="text-base font-medium">{listing.title}</h2>
                <Badge variant="secondary">
                  {copy.listingForm.statuses[
                    listing.status as keyof typeof copy.listingForm.statuses
                  ] ?? listing.status}
                </Badge>
              </div>
              <p className="text-sm text-muted-foreground">
                {listing.city} · {formatInr(listing.pricePaise)}
              </p>
              <Button asChild variant="outline" className="h-11">
                <Link href={`/sell/${listing.id}/edit`}>{copy.sell.edit}</Link>
              </Button>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
