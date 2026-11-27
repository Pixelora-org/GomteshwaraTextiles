import { z } from "zod";

import { PRODUCT } from "@/lib/config";
import { normalizeIndianMobile } from "@/lib/phone";

export const profileFormSchema = z.object({
  displayName: z.string().trim().min(1, "Enter a name").max(80, "Name is too long"),
  phone: z
    .string()
    .trim()
    .refine(
      (value) => normalizeIndianMobile(value) !== null,
      "Enter a 10-digit Indian mobile number. +91 is optional.",
    ),
  city: z
    .string()
    .refine(
      (city) => (PRODUCT.launchCities as readonly string[]).includes(city),
      "Choose a launch city",
    ),
  pincode: z
    .string()
    .trim()
    .refine(
      (value) => value === "" || /^\d{6}$/.test(value),
      "Enter a 6-digit pincode",
    ),
  bio: z.string().trim().max(500, "Bio must be 500 characters or fewer"),
  isSeller: z.boolean(),
});

export type ProfileFormValues = z.infer<typeof profileFormSchema>;
