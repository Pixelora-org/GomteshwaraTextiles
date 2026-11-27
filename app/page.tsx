import Link from "next/link";
import { connection } from "next/server";
import { Suspense } from "react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { formatInr, PRODUCT } from "@/lib/config";
import { copy } from "@/lib/copy";
import { listLiveListings } from "@/lib/db/listings";

export default function HomePage() {
  return (
    <div className="mx-auto flex w-full max-w-5xl flex-col gap-12 px-4 py-8">
      <section className="flex flex-col gap-5">
        <Badge variant="secondary" className="h-7 w-fit px-3">
          {copy.hero.eyebrow}
        </Badge>
        <div className="flex flex-col gap-3">
          <h1 className="text-3xl font-semibold tracking-tight text-balance sm:text-4xl">
            {copy.hero.title}
          </h1>
          <p className="max-w-xl text-base leading-7 text-muted-foreground">
            {copy.hero.body}
          </p>
        </div>
        <div className="flex flex-col gap-3 sm:flex-row">
          <Button asChild className="h-12 min-h-12 px-5 text-base">
            <Link href="/#how-it-works">{copy.hero.primaryCta}</Link>
          </Button>
          <Button
            asChild
            variant="outline"
            className="h-12 min-h-12 px-5 text-base"
          >
            <Link href="/browse">{copy.hero.secondaryCta}</Link>
          </Button>
        </div>
      </section>

      <section id="how-it-works" className="flex scroll-mt-20 flex-col gap-4">
        <h2 className="text-2xl font-semibold tracking-tight">
          {copy.how.title}
        </h2>
        <ol className="grid gap-3 sm:grid-cols-2">
          {copy.how.steps.map((step, index) => (
            <li key={step.title}>
              <Card>
                <CardHeader>
                  <CardDescription>
                    {String(index + 1).padStart(2, "0")}
                  </CardDescription>
                  <CardTitle>{step.title}</CardTitle>
                </CardHeader>
                <CardContent>
                  <p className="leading-6 text-muted-foreground">{step.body}</p>
                </CardContent>
              </Card>
            </li>
          ))}
        </ol>
      </section>

      <section id="categories" className="flex scroll-mt-20 flex-col gap-4">
        <div className="flex flex-col gap-2">
          <h2 className="text-2xl font-semibold tracking-tight">
            {copy.categories.title}
          </h2>
          <p className="text-base leading-7 text-muted-foreground">
            {copy.categories.intro}
          </p>
        </div>
        <ul className="flex flex-wrap gap-2">
          {copy.categories.items.map((category) => (
            <li key={category}>
              <Badge variant="outline" className="h-9 px-3 text-sm">
                {category}
              </Badge>
            </li>
          ))}
        </ul>
      </section>

      <Suspense fallback={<ListingGridFallback />}>
        <LiveListings />
      </Suspense>

      <p className="text-sm text-muted-foreground">
        {PRODUCT.legalEntityHint}
      </p>
    </div>
  );
}

async function LiveListings() {
  await connection();
  const listings = await listLiveListings();

  return (
    <section id="samples" className="flex scroll-mt-20 flex-col gap-4">
      <div className="flex flex-col gap-2">
        <h2 className="text-2xl font-semibold tracking-tight">
          {copy.samples.title}
        </h2>
        <p className="text-base leading-7 text-muted-foreground">
          {copy.samples.intro}
        </p>
      </div>
      <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        {listings.map((listing) => (
          <li key={listing.id}>
            <Link
              href={`/listings/${listing.id}`}
              className="block rounded-xl focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-ring"
            >
            <Card>
              <div
                className="mx-4 flex h-36 items-end rounded-lg bg-accent px-3 py-3"
                aria-hidden="true"
              >
                <span className="text-sm font-medium text-accent-foreground">
                  {listing.category}
                </span>
              </div>
              <CardHeader>
                <CardTitle>{listing.title}</CardTitle>
                <CardDescription>
                  {listing.city} · {copy.samples.sizeLabel} {listing.sizeLabel}{" "}
                  · {listing.condition}
                </CardDescription>
              </CardHeader>
              <CardContent>
                <p className="text-lg font-semibold">
                  {formatInr(listing.pricePaise)}
                </p>
              </CardContent>
            </Card>
            </Link>
          </li>
        ))}
      </ul>
      {listings.length === 0 ? (
        <p className="text-base text-muted-foreground">{copy.samples.empty}</p>
      ) : null}
    </section>
  );
}

function ListingGridFallback() {
  return (
    <section id="samples" className="flex scroll-mt-20 flex-col gap-4">
      <Skeleton className="h-8 w-40" />
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <Skeleton className="h-64" />
        <Skeleton className="h-64" />
      </div>
    </section>
  );
}
