import Link from "next/link";

import { Separator } from "@/components/ui/separator";
import { PRODUCT } from "@/lib/config";
import { copy } from "@/lib/copy";

const links = [
  { href: "/terms", label: copy.footer.terms },
  { href: "/privacy", label: copy.footer.privacy },
  { href: "/guidelines", label: copy.footer.guidelines },
] as const;

export function SiteFooter() {
  return (
    <footer className="mt-auto border-t border-border">
      <div className="mx-auto flex w-full max-w-5xl flex-col gap-4 px-4 py-8">
        <div className="flex flex-col gap-1">
          <p className="text-base font-semibold">{PRODUCT.name}</p>
          <p className="text-sm text-muted-foreground">{PRODUCT.tagline}</p>
          <p className="text-sm text-muted-foreground">
            {PRODUCT.legalEntityHint}
          </p>
        </div>
        <Separator />
        <nav aria-label="Legal" className="flex flex-wrap gap-x-4 gap-y-2">
          {links.map((link) => (
            <Link
              key={link.href}
              href={link.href}
              className="inline-flex min-h-11 items-center text-sm font-medium underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-ring"
            >
              {link.label}
            </Link>
          ))}
        </nav>
        <p className="text-sm text-muted-foreground">{copy.footer.draft}</p>
        <p className="text-sm text-muted-foreground">{copy.footer.prepaid}</p>
        <p className="text-sm text-muted-foreground">
          <a
            className="underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-ring"
            href={`mailto:${PRODUCT.supportEmail}`}
          >
            {PRODUCT.supportEmail}
          </a>
        </p>
      </div>
    </footer>
  );
}
