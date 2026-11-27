import { z } from "zod";

import { PRODUCT } from "@/lib/config";

export const meetupProposalSchema = z.object({
  orderId: z.string().uuid(),
  place: z.string().trim().min(3).max(200),
  meetupAt: z.string().regex(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/),
  tzOffsetMinutes: z.coerce.number().int().min(-840).max(840),
});

/** Wall-clock meetup time from the browser, shifted by getTimezoneOffset minutes. */
export function meetupInstant(meetupAt: string, tzOffsetMinutes: number) {
  const asUtc = new Date(`${meetupAt}:00Z`);
  if (Number.isNaN(asUtc.getTime())) {
    return null;
  }
  return new Date(asUtc.getTime() + tzOffsetMinutes * 60 * 1000);
}

export const shipToSchema = z.object({
  orderId: z.string().uuid(),
  name: z.string().trim().min(2).max(80),
  phone: z.string().trim().min(10).max(16),
  line: z.string().trim().min(5).max(200),
  city: z.string().trim().refine((value) =>
    (PRODUCT.launchCities as readonly string[]).includes(value),
  ),
  pincode: z.string().trim().regex(/^\d{6}$/),
});

export const labelSchema = z.object({
  orderId: z.string().uuid(),
  courierName: z.string().trim().min(2).max(80),
  trackingCode: z.string().trim().min(3).max(40),
  labelNotes: z.string().trim().max(500).optional(),
  shippingRupees: z
    .string()
    .trim()
    .refine((value) => value === "" || (/^\d+$/.test(value) && Number(value) <= 10000)),
});

export const disputeSchema = z.object({
  orderId: z.string().uuid(),
  reason: z.string().trim().min(3).max(500),
});

export const orderIdSchema = z.object({
  orderId: z.string().uuid(),
});
