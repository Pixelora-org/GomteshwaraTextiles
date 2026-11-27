"use client";

import { useActionState } from "react";

import { placePrepaidOrder, recordTestPayment } from "@/app/checkout/actions";
import { saveReview } from "@/app/trust/actions";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { copy } from "@/lib/copy";

const fieldClass =
  "h-11 w-full rounded-lg border border-input bg-transparent px-2.5 text-base outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50";

export function PlaceOrderForm({
  offerId,
  listingId,
}: {
  offerId?: string;
  listingId?: string;
}) {
  const [state, action, pending] = useActionState(placePrepaidOrder, null);

  return (
    <form action={action} className="flex flex-col gap-3">
      {offerId ? <input type="hidden" name="offerId" value={offerId} /> : null}
      {listingId ? <input type="hidden" name="listingId" value={listingId} /> : null}
      <fieldset className="flex flex-col gap-2">
        <legend className="text-sm font-medium">{copy.checkout.fulfillment}</legend>
        <label className="flex min-h-11 items-center gap-2 text-base">
          <input type="radio" name="fulfillment" value="meetup" defaultChecked />
          {copy.checkout.meetup}
        </label>
        <label className="flex min-h-11 items-center gap-2 text-base">
          <input type="radio" name="fulfillment" value="shipping" />
          {copy.checkout.shipping}
        </label>
      </fieldset>
      <p className="text-sm text-muted-foreground">{copy.checkout.shippingNote}</p>
      {state ? <p className="text-sm text-destructive">{state.message}</p> : null}
      <Button type="submit" className="h-12 text-base" disabled={pending}>
        {copy.checkout.place}
      </Button>
    </form>
  );
}

export function MarkPaidForm({ orderId }: { orderId: string }) {
  const [state, action, pending] = useActionState(recordTestPayment, null);

  return (
    <form action={action} className="flex flex-col gap-2">
      <input type="hidden" name="orderId" value={orderId} />
      <p className="text-sm text-muted-foreground">{copy.checkout.testOnly}</p>
      {state ? <p className="text-sm text-destructive">{state.message}</p> : null}
      <Button type="submit" className="h-12 text-base" disabled={pending}>
        {copy.checkout.markPaid}
      </Button>
    </form>
  );
}

export function ReviewForm({ orderId }: { orderId: string }) {
  const [state, action, pending] = useActionState(saveReview, null);

  return (
    <form action={action} className="flex flex-col gap-3">
      <input type="hidden" name="orderId" value={orderId} />
      <label className="flex flex-col gap-2 text-sm font-medium">
        {copy.trust.review}
        <select name="rating" defaultValue="5" className={fieldClass}>
          {["1", "2", "3", "4", "5"].map((rating) => (
            <option key={rating} value={rating}>
              {rating}
            </option>
          ))}
        </select>
      </label>
      <label className="flex flex-col gap-2 text-sm font-medium">
        {copy.trust.comment}
        <Textarea name="comment" maxLength={1000} placeholder={copy.trust.commentHint} />
      </label>
      {state ? <p className="text-sm text-muted-foreground">{state.message}</p> : null}
      <Button type="submit" className="h-12 text-base" disabled={pending}>
        {copy.trust.saveReview}
      </Button>
    </form>
  );
}
