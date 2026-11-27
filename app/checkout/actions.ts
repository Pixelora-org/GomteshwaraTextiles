"use server";

import { redirect } from "next/navigation";

import { copy } from "@/lib/copy";
import { getCheckoutOrder, markTestPaid, resolvePurchase } from "@/lib/db/orders";
import { requireMember } from "@/lib/auth/member";
import { canMarkTestPaid, newOrderId, payments } from "@/lib/payments/provider";
import { checkoutFormSchema } from "@/lib/trust-form";

export type CheckoutActionState = { ok: false; message: string } | null;

export async function placePrepaidOrder(
  _previous: CheckoutActionState,
  formData: FormData,
): Promise<CheckoutActionState> {
  const gate = await requireMember();
  if (gate.kind !== "ok") {
    return { ok: false, message: copy.checkout.unavailable };
  }

  const offerId = formData.get("offerId");
  const listingId = formData.get("listingId");
  const parsed = checkoutFormSchema.safeParse({
    offerId: typeof offerId === "string" && offerId ? offerId : undefined,
    listingId: typeof listingId === "string" && listingId ? listingId : undefined,
    fulfillment: formData.get("fulfillment"),
  });
  if (!parsed.success || (!parsed.data.offerId && !parsed.data.listingId)) {
    return { ok: false, message: copy.checkout.saveFailed };
  }

  const resolved = await resolvePurchase(gate.profile.clerkUserId, parsed.data);
  if (!resolved.ok) {
    return resolved;
  }
  if (resolved.existingOrderId) {
    redirect(`/checkout?orderId=${resolved.existingOrderId}`);
  }

  const checkout = await payments.createPrepaidCheckout({
    orderId: newOrderId(),
    amountPaise: resolved.purchase.amountPaise,
    buyer: { profileId: resolved.buyerId },
    sellerId: resolved.purchase.sellerId,
    listingId: resolved.purchase.listingId,
    offerId: resolved.purchase.offerId,
    fulfillment: parsed.data.fulfillment,
  });
  if (!checkout) {
    return { ok: false, message: copy.checkout.unavailable };
  }

  redirect(`/checkout?orderId=${checkout.orderId}`);
}

export async function recordTestPayment(
  _previous: CheckoutActionState,
  formData: FormData,
): Promise<CheckoutActionState> {
  const gate = await requireMember();
  if (gate.kind !== "ok") {
    return { ok: false, message: copy.checkout.unavailable };
  }
  if (!canMarkTestPaid(gate.profile.isAdmin)) {
    return { ok: false, message: copy.checkout.testOnly };
  }

  const orderId = formData.get("orderId");
  if (typeof orderId !== "string") {
    return { ok: false, message: copy.checkout.closed };
  }

  const order = await getCheckoutOrder(gate.profile.clerkUserId, orderId);
  if (!order || (!order.viewerIsBuyer && !gate.profile.isAdmin)) {
    return { ok: false, message: copy.checkout.closed };
  }

  const result = await markTestPaid(gate.profile.clerkUserId, orderId, gate.profile.isAdmin);
  if (!result.ok) {
    return result;
  }

  redirect(`/checkout?orderId=${orderId}`);
}
