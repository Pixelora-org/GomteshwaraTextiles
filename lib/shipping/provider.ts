import "server-only";

import { query } from "@/lib/db/pool";

export type ShippingQuote = {
  shippingPaise: number;
} | null;

export type ShippingLabelInput = {
  orderId: string;
  sellerId: string;
  courierName: string;
  trackingCode: string;
  labelNotes: string;
  shippingPaise: number;
};

export type ShippingTracking = {
  courierName: string;
  trackingCode: string;
  labelNotes: string | null;
};

export interface ShippingProvider {
  quote(orderId: string): Promise<ShippingQuote>;
  createLabel(input: ShippingLabelInput): Promise<boolean>;
  getTracking(orderId: string): Promise<ShippingTracking | null>;
}

/** No courier API. The seller types the courier, tracking code, and an optional display amount. */
export class ManualLabelProvider implements ShippingProvider {
  async quote(_orderId: string): Promise<ShippingQuote> {
    return null;
  }

  async createLabel(input: ShippingLabelInput): Promise<boolean> {
    const rows = await query<{ id: string }>(
      `update public.orders
       set courier_name = $3,
           tracking_code = $4,
           label_notes = nullif($5, ''),
           shipping_paise = $6,
           status = 'label_ready'
       where id = $1
         and seller_id = $2
         and fulfillment = 'shipping'
         and status in ('paid', 'label_ready')
         and ship_to is not null
       returning id`,
      [
        input.orderId,
        input.sellerId,
        input.courierName,
        input.trackingCode,
        input.labelNotes,
        input.shippingPaise,
      ],
    );
    return Boolean(rows[0]);
  }

  async getTracking(orderId: string): Promise<ShippingTracking | null> {
    const rows = await query<{
      courier_name: string | null;
      tracking_code: string | null;
      label_notes: string | null;
    }>(
      `select courier_name, tracking_code, label_notes
       from public.orders
       where id = $1 and courier_name is not null and tracking_code is not null`,
      [orderId],
    );
    const row = rows[0];
    if (!row?.courier_name || !row.tracking_code) {
      return null;
    }
    return {
      courierName: row.courier_name,
      trackingCode: row.tracking_code,
      labelNotes: row.label_notes,
    };
  }
}

/**
 * Stub only. Official auth would read server env credentials and call Shiprocket's
 * auth endpoint. This class does not call the network and does not invent a rate card.
 */
export class ShiprocketProvider implements ShippingProvider {
  async quote(_orderId: string): Promise<ShippingQuote> {
    throw new Error("Shiprocket is not configured");
  }

  async createLabel(_input: ShippingLabelInput): Promise<boolean> {
    throw new Error("Shiprocket is not configured");
  }

  async getTracking(_orderId: string): Promise<ShippingTracking | null> {
    throw new Error("Shiprocket is not configured");
  }
}

export const shipping = new ManualLabelProvider();
