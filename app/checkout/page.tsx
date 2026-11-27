import Link from "next/link";
import { connection } from "next/server";
import { Suspense } from "react";
import { z } from "zod";

import { AccountUnavailable } from "@/components/account-unavailable";
import { MarkPaidForm, PlaceOrderForm, ReviewForm } from "@/components/checkout-forms";
import { requireMember } from "@/lib/auth/member";
import { formatInr } from "@/lib/config";
import { copy } from "@/lib/copy";
import { getCheckoutOrder } from "@/lib/db/orders";
import { viewerHasReview } from "@/lib/db/trust";
import { canMarkTestPaid } from "@/lib/payments/provider";

export default function CheckoutPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  return (
    <Suspense>
      <CheckoutContent searchParams={searchParams} />
    </Suspense>
  );
}

function one(value: string | string[] | undefined) {
  return (Array.isArray(value) ? value[0] : value)?.trim() ?? "";
}

async function CheckoutContent({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  await connection();
  const gate = await requireMember();
  if (gate.kind === "blocked") {
    return <AccountUnavailable />;
  }

  const raw = await searchParams;
  const orderId = one(raw.orderId);
  const offerId = one(raw.offerId);
  const listingId = one(raw.listingId);

  return (
    <section className="mx-auto flex w-full max-w-lg flex-col gap-4 px-4 py-8">
      <h1 className="text-3xl font-semibold tracking-tight">{copy.checkout.title}</h1>
      <p className="text-base leading-7 text-muted-foreground">{copy.checkout.intro}</p>
      <p className="rounded-lg bg-accent px-3 py-3 text-sm leading-6 text-accent-foreground">
        {copy.safety.payOnly}
      </p>
      {orderId && z.string().uuid().safeParse(orderId).success ? (
        <OrderSummary
          orderId={orderId}
          clerkUserId={gate.profile.clerkUserId}
          profileId={gate.profile.id}
          isAdmin={gate.profile.isAdmin}
        />
      ) : (
        <PlaceOrderForm
          offerId={z.string().uuid().safeParse(offerId).success ? offerId : undefined}
          listingId={z.string().uuid().safeParse(listingId).success ? listingId : undefined}
        />
      )}
      <p className="text-sm text-muted-foreground">
        <Link href="/browse" className="underline-offset-4 hover:underline">
          {copy.browse.title}
        </Link>
      </p>
    </section>
  );
}

async function OrderSummary({
  orderId,
  clerkUserId,
  profileId,
  isAdmin,
}: {
  orderId: string;
  clerkUserId: string;
  profileId: string;
  isAdmin: boolean;
}) {
  const order = await getCheckoutOrder(clerkUserId, orderId);
  if (!order) {
    return <p className="text-base text-muted-foreground">{copy.checkout.unavailable}</p>;
  }

  const reviewed = order.status === "completed" ? await viewerHasReview(profileId, order.id) : true;

  return (
    <div className="flex flex-col gap-4">
      <h2 className="text-xl font-medium">
        <Link href={`/listings/${order.listingId}`} className="underline-offset-4 hover:underline">
          {order.listingTitle}
        </Link>
      </h2>
      <dl className="grid grid-cols-1 gap-3 text-sm">
        <div>
          <dt className="text-muted-foreground">{copy.checkout.item}</dt>
          <dd>{formatInr(order.itemPaise)}</dd>
        </div>
        <div>
          <dt className="text-muted-foreground">{copy.checkout.shippingFee}</dt>
          <dd>{formatInr(order.shippingPaise)}</dd>
        </div>
        <div>
          <dt className="text-muted-foreground">{copy.checkout.fulfillment}</dt>
          <dd>{order.fulfillment === "meetup" ? copy.checkout.meetup : copy.checkout.shipping}</dd>
        </div>
        <div>
          <dt className="text-muted-foreground">{copy.checkout.status}</dt>
          <dd>{copy.checkout.statuses[order.status]}</dd>
        </div>
        <div>
          <dt className="text-muted-foreground">{copy.checkout.payout}</dt>
          <dd>{copy.checkout.payouts[order.payoutStatus]}</dd>
        </div>
      </dl>
      {order.status === "pending_payment" ? (
        <p className="text-sm text-muted-foreground">{copy.checkout.pending}</p>
      ) : null}
      {order.status === "paid" ? (
        <p className="text-sm text-muted-foreground">
          {copy.checkout.paid} {copy.checkout.reserved}
        </p>
      ) : null}
      {order.status === "pending_payment" &&
      canMarkTestPaid(isAdmin) &&
      (order.viewerIsBuyer || isAdmin) ? (
        <MarkPaidForm orderId={order.id} />
      ) : null}
      {order.status === "completed" && !reviewed ? <ReviewForm orderId={order.id} /> : null}
    </div>
  );
}
