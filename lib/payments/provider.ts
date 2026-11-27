import "server-only";

import { randomUUID } from "node:crypto";

import { query } from "@/lib/db/pool";

export type PaymentBuyer = {
  profileId: string;
};

export type CreatePrepaidCheckoutInput = {
  orderId: string;
  amountPaise: number;
  buyer: PaymentBuyer;
  sellerId: string;
  listingId: string;
  offerId: string | null;
  fulfillment: "meetup" | "shipping";
};

export type PrepaidCheckout = {
  orderId: string;
  amountPaise: number;
  provider: "manual_test";
  status: "pending_payment";
};

export interface PaymentProvider {
  createPrepaidCheckout(input: CreatePrepaidCheckoutInput): Promise<PrepaidCheckout | null>;
  /** Placeholder for a later aggregator webhook. This does not call a live API. */
  confirmFromWebhook(providerRef: string): Promise<void>;
}

/**
 * Records a prepaid order in Postgres. payment_provider is manual_test.
 * This is a pilot ledger. It is not a legal escrow account and it does not
 * move money or split a settlement.
 */
export class ManualPrepaidProvider implements PaymentProvider {
  async createPrepaidCheckout(
    input: CreatePrepaidCheckoutInput,
  ): Promise<PrepaidCheckout | null> {
    const rows = await query<{ id: string }>(
      `insert into public.orders (
         id, listing_id, buyer_id, seller_id, offer_id,
         item_paise, shipping_paise, fulfillment, status,
         payment_provider, payout_status
       )
       select $1, l.id, $2, l.seller_id, $3, $4, 0, $5, 'pending_payment',
              'manual_test', 'not_applicable'
       from public.listings l
       where l.id = $6
         and l.seller_id = $7
         and l.seller_id <> $2
         and l.status = 'live'
         and (
           $3::uuid is null
           or exists (
             select 1 from public.offers o
             where o.id = $3
               and o.listing_id = l.id
               and o.buyer_id = $2
               and o.seller_id = l.seller_id
               and o.status = 'accepted'
               and o.amount_paise = $4
           )
         )
       returning id`,
      [
        input.orderId,
        input.buyer.profileId,
        input.offerId,
        input.amountPaise,
        input.fulfillment,
        input.listingId,
        input.sellerId,
      ],
    );

    if (!rows[0]) {
      return null;
    }

    return {
      orderId: rows[0].id,
      amountPaise: input.amountPaise,
      provider: "manual_test",
      status: "pending_payment",
    };
  }

  async confirmFromWebhook(providerRef: string): Promise<void> {
    if (!providerRef) {
      throw new Error("Live payment confirmation is not configured.");
    }
    throw new Error("Live payment confirmation is not configured.");
  }
}

export const payments = new ManualPrepaidProvider();

/** Local development, or an admin, may record a test payment. */
export function canMarkTestPaid(isAdmin: boolean) {
  return process.env.NODE_ENV !== "production" || isAdmin;
}

export function newOrderId() {
  return randomUUID();
}
