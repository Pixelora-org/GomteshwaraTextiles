import { auth, currentUser } from "@clerk/nextjs/server";
import Link from "next/link";

import { SignedInMenu } from "@/components/signed-in-menu";
import { Button } from "@/components/ui/button";
import { displayNameFromClerk } from "@/lib/clerk-name";
import { copy } from "@/lib/copy";
import { ensureProfileForClerkUser } from "@/lib/db/profiles";

export async function HeaderSession() {
  const { userId } = await auth();

  if (!userId) {
    return (
      <div className="flex items-center gap-2">
        <Button asChild variant="outline" className="h-11 min-h-11 px-3 text-base">
          <Link href="/#how-it-works">{copy.header.howItWorks}</Link>
        </Button>
        <Button asChild className="h-11 min-h-11 px-4 text-base">
          <Link href="/sign-in">{copy.header.signIn}</Link>
        </Button>
      </div>
    );
  }

  const user = await currentUser();
  const profile = await ensureProfileForClerkUser({
    clerkUserId: userId,
    displayName: displayNameFromClerk(user),
  });

  return (
    <SignedInMenu
      displayName={profile.displayName}
      imageUrl={user?.imageUrl ?? null}
    />
  );
}
