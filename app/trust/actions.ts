"use server";

import { revalidatePath } from "next/cache";

import { blockSchema, reportSchema, reviewSchema } from "@/lib/trust-form";
import { copy } from "@/lib/copy";
import { createBlock, createReport, createReview } from "@/lib/db/trust";
import { requireClerkUserId } from "@/lib/db/with-user";

export type TrustActionState = { ok: true; message: string } | { ok: false; message: string } | null;

export async function reportTarget(
  _previous: TrustActionState,
  formData: FormData,
): Promise<TrustActionState> {
  const clerkUserId = await requireClerkUserId();
  const targetKey = formData.get("targetKey");
  const [targetType, targetId] =
    typeof targetKey === "string" ? targetKey.split(":") : [];
  const parsed = reportSchema.safeParse({
    targetType,
    targetId,
    reason: formData.get("reason"),
    details: formData.get("details") || undefined,
  });
  if (!parsed.success) {
    return { ok: false, message: copy.trust.unavailable };
  }

  const result = await createReport(clerkUserId, parsed.data);
  if (!result.ok) {
    return result;
  }
  return { ok: true, message: copy.trust.reportSaved };
}

export async function blockProfile(
  _previous: TrustActionState,
  formData: FormData,
): Promise<TrustActionState> {
  const clerkUserId = await requireClerkUserId();
  const parsed = blockSchema.safeParse({ profileId: formData.get("profileId") });
  if (!parsed.success) {
    return { ok: false, message: copy.trust.unavailable };
  }

  const result = await createBlock(clerkUserId, parsed.data.profileId);
  if (!result.ok) {
    return result;
  }

  revalidatePath("/browse");
  revalidatePath("/messages");
  return { ok: true, message: copy.trust.blockSaved };
}

export async function saveReview(
  _previous: TrustActionState,
  formData: FormData,
): Promise<TrustActionState> {
  const clerkUserId = await requireClerkUserId();
  const parsed = reviewSchema.safeParse({
    orderId: formData.get("orderId"),
    rating: formData.get("rating"),
    comment: formData.get("comment") || undefined,
  });
  if (!parsed.success) {
    return { ok: false, message: copy.trust.reviewClosed };
  }

  const result = await createReview(clerkUserId, parsed.data);
  if (!result.ok) {
    return result;
  }

  revalidatePath("/browse");
  return { ok: true, message: copy.trust.reviewSaved };
}
