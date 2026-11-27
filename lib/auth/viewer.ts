import "server-only";

import { auth } from "@clerk/nextjs/server";

import { getProfileByClerkUserId } from "@/lib/db/profiles";

/** Signed-in profile id for browse filters. Does not create a profile. */
export async function viewerProfileId() {
  const { userId } = await auth();
  if (!userId) {
    return null;
  }

  const profile = await getProfileByClerkUserId(userId);
  return profile?.id ?? null;
}
