import { z } from "zod";

export const reportReasons = [
  "counterfeit",
  "not_as_described",
  "harassment",
  "spam",
  "payment_scam",
  "other",
] as const;

export const reportSchema = z.object({
  targetType: z.enum(["listing", "profile", "message"]),
  targetId: z.string().uuid(),
  reason: z.enum(reportReasons),
  details: z.string().trim().max(1000).optional(),
});

export const blockSchema = z.object({
  profileId: z.string().uuid(),
});

export const reviewSchema = z.object({
  orderId: z.string().uuid(),
  rating: z.coerce.number().int().min(1).max(5),
  comment: z.string().trim().max(1000).optional(),
});

export const checkoutFormSchema = z.object({
  offerId: z.string().uuid().optional(),
  listingId: z.string().uuid().optional(),
  fulfillment: z.enum(["meetup", "shipping"]),
});
