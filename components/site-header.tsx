import Link from "next/link";
import { Suspense } from "react";

import { HeaderSession } from "@/components/header-session";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { PRODUCT } from "@/lib/config";
import { copy } from "@/lib/copy";

export function SiteHeader() {
  return (
    <header className="sticky top-0 z-20 border-b border-border bg-background/95 backdrop-blur">
      <div className="mx-auto flex h-16 w-full max-w-5xl items-center justify-between gap-3 px-4">
        <Link
          href="/"
          className="truncate text-lg font-semibold tracking-tight text-foreground focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-ring"
        >
          {PRODUCT.name}
        </Link>
        <Suspense fallback={<HeaderFallback />}>
          <HeaderSession />
        </Suspense>
      </div>
    </header>
  );
}

function HeaderFallback() {
  return (
    <div className="flex items-center gap-2">
      <Skeleton className="h-11 w-28" />
      <Button disabled className="h-11 min-h-11 px-4 text-base">
        {copy.header.signIn}
      </Button>
    </div>
  );
}
