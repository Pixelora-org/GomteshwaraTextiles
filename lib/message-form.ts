import { z } from "zod";

export const messageBodySchema = z.object({
  conversationId: z.string().uuid(),
  body: z.string().trim().min(1).max(2000),
});

export const offerFormSchema = z.object({
  conversationId: z.string().uuid(),
  rupees: z
    .string()
    .trim()
    .regex(/^\d+$/)
    .refine((value) => {
      const rupees = Number(value);
      return rupees >= 1 && rupees <= 500000;
    }),
});

export const offerDecisionSchema = z.object({
  offerId: z.string().uuid(),
  decision: z.enum(["accept", "decline", "withdraw"]),
});
