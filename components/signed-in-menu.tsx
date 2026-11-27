"use client";

import { useClerk } from "@clerk/nextjs";
import Link from "next/link";

import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { initialsFromName } from "@/lib/clerk-name";
import { copy } from "@/lib/copy";

export function SignedInMenu({
  displayName,
  imageUrl,
}: {
  displayName: string;
  imageUrl: string | null;
}) {
  const { signOut } = useClerk();

  return (
    <div className="flex items-center gap-2">
      <Button asChild className="h-11 min-h-11 px-4 text-base">
        <Link href="/sell">{copy.header.sell}</Link>
      </Button>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <button
            type="button"
            className="rounded-full focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-ring"
            aria-label={copy.header.menu}
          >
            <Avatar size="lg" className="size-11">
              {imageUrl ? <AvatarImage src={imageUrl} alt="" /> : null}
              <AvatarFallback>{initialsFromName(displayName)}</AvatarFallback>
            </Avatar>
          </button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="min-w-40">
          <DropdownMenuItem asChild className="min-h-11 text-base">
            <Link href="/#how-it-works">{copy.header.howItWorks}</Link>
          </DropdownMenuItem>
          <DropdownMenuItem asChild className="min-h-11 text-base">
            <Link href="/orders">{copy.header.orders}</Link>
          </DropdownMenuItem>
          <DropdownMenuItem asChild className="min-h-11 text-base">
            <Link href="/messages">{copy.header.messages}</Link>
          </DropdownMenuItem>
          <DropdownMenuItem asChild className="min-h-11 text-base">
            <Link href="/account/profile">{copy.header.account}</Link>
          </DropdownMenuItem>
          <DropdownMenuItem
            className="min-h-11 text-base"
            onSelect={(event) => {
              event.preventDefault();
              void signOut({ redirectUrl: "/" });
            }}
          >
            {copy.header.signOut}
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  );
}
