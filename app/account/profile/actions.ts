"use server";

import { revalidatePath } from "next/cache";

import { copy } from "@/lib/copy";
import { updateOwnProfile } from "@/lib/db/profiles";
import { requireClerkUserId } from "@/lib/db/with-user";
import { profileFormSchema } from "@/lib/profile-form";

export async function saveProfile(input: unknown) {
  const clerkUserId = await requireClerkUserId();
  const parsed = profileFormSchema.safeParse(input);

  if (!parsed.success) {
    return {
      ok: false as const,
      message: parsed.error.issues[0]?.message ?? copy.profile.saveFailed,
    };
  }

  try {
    await updateOwnProfile({ clerkUserId, ...parsed.data });
  } catch (error) {
    const message =
      error instanceof Error && error.message === "Account unavailable"
        ? copy.account.unavailableBody
        : copy.profile.saveFailed;
    console.error("profile update failed");
    return { ok: false as const, message };
  }

  revalidatePath("/account/profile");
  revalidatePath("/", "layout");
  return { ok: true as const, message: copy.profile.saved };
}
