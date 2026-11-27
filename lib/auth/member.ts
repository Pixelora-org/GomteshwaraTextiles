import "server-only";

import { currentUser } from "@clerk/nextjs/server";
import { redirect } from "next/navigation";

import { displayNameFromClerk } from "@/lib/clerk-name";
import {
  ensureProfileForClerkUser,
  profileNeedsDetails,
  type Profile,
} from "@/lib/db/profiles";
import { requireClerkUserId } from "@/lib/db/with-user";

export type MemberGate =
  | { kind: "ok"; profile: Profile }
  | { kind: "blocked"; profile: Profile }
  | { kind: "forbidden"; profile: Profile };

/** Creates the profile on first visit, then applies blocked and admin checks. */
export async function requireMember(options?: {
  allowIncomplete?: boolean;
  admin?: boolean;
}): Promise<MemberGate> {
  const clerkUserId = await requireClerkUserId();
  const user = await currentUser();
  const profile = await ensureProfileForClerkUser({
    clerkUserId,
    displayName: displayNameFromClerk(user),
  });

  if (profile.blockedAt) {
    return { kind: "blocked", profile };
  }

  if (!options?.allowIncomplete && profileNeedsDetails(profile)) {
    redirect("/account/profile");
  }

  if (options?.admin && !profile.isAdmin) {
    return { kind: "forbidden", profile };
  }

  return { kind: "ok", profile };
}
