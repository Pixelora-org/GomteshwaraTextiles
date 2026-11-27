"use server";

import { revalidatePath } from "next/cache";

import {
  decideOffer,
  openListingConversation,
  proposeOffer,
  sendConversationMessage,
} from "@/lib/db/conversations";
import {
  messageBodySchema,
  offerDecisionSchema,
  offerFormSchema,
} from "@/lib/message-form";
import { copy } from "@/lib/copy";
import { requireClerkUserId } from "@/lib/db/with-user";

export type MessageActionState = { ok: true } | { ok: false; message: string } | null;

function failed(message: string): MessageActionState {
  return { ok: false, message };
}

export async function sendMessage(
  _previous: MessageActionState,
  formData: FormData,
): Promise<MessageActionState> {
  const clerkUserId = await requireClerkUserId();
  const parsed = messageBodySchema.safeParse({
    conversationId: formData.get("conversationId"),
    body: formData.get("body"),
  });
  if (!parsed.success) {
    return failed(copy.messages.saveFailed);
  }

  const result = await sendConversationMessage(
    clerkUserId,
    parsed.data.conversationId,
    parsed.data.body,
  );
  if (!result.ok) {
    return result;
  }

  revalidatePath(`/messages/${parsed.data.conversationId}`);
  revalidatePath("/messages");
  return { ok: true };
}

export async function makeOffer(
  _previous: MessageActionState,
  formData: FormData,
): Promise<MessageActionState> {
  const clerkUserId = await requireClerkUserId();
  const parsed = offerFormSchema.safeParse({
    conversationId: formData.get("conversationId"),
    rupees: formData.get("rupees"),
  });
  if (!parsed.success) {
    return failed(copy.messages.saveFailed);
  }

  const result = await proposeOffer(
    clerkUserId,
    parsed.data.conversationId,
    Number(parsed.data.rupees) * 100,
  );
  if (!result.ok) {
    return result;
  }

  revalidatePath(`/messages/${parsed.data.conversationId}`);
  return { ok: true };
}

export async function updateOffer(
  _previous: MessageActionState,
  formData: FormData,
): Promise<MessageActionState> {
  const clerkUserId = await requireClerkUserId();
  const parsed = offerDecisionSchema.safeParse({
    offerId: formData.get("offerId"),
    decision: formData.get("decision"),
  });
  if (!parsed.success) {
    return failed(copy.messages.saveFailed);
  }

  const result = await decideOffer(
    clerkUserId,
    parsed.data.offerId,
    parsed.data.decision,
  );
  if (!result.ok) {
    return result;
  }

  revalidatePath("/messages");
  return { ok: true };
}

export async function startConversation(listingId: string) {
  const clerkUserId = await requireClerkUserId();
  return openListingConversation(clerkUserId, listingId);
}
