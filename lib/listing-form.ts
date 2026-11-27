import { z } from "zod";

import { PRODUCT } from "@/lib/config";

export const listingCategories = [
  "ethnic",
  "western",
  "mens",
  "womens",
  "kids",
  "footwear",
  "accessories",
  "occasion",
] as const;

export const sizeSystems = [
  "in_alpha",
  "in_numeric",
  "uk",
  "us",
  "free",
  "other",
] as const;

export const conditions = [
  "new_with_tags",
  "like_new",
  "good",
  "fair",
] as const;

export const photoKinds = ["front", "back", "label", "flaws", "other"] as const;

export const alphaSizes = ["XS", "S", "M", "L", "XL", "XXL", "XXXL"] as const;

export const numericSizes = [
  "32",
  "33",
  "34",
  "35",
  "36",
  "37",
  "38",
  "39",
  "40",
  "41",
  "42",
  "43",
  "44",
] as const;

export const ethnicSubcategories = [
  "saree",
  "kurti",
  "lehenga",
  "salwar",
  "sherwani",
  "kurta",
  "other",
] as const;

const measurement = z
  .string()
  .trim()
  .refine(
    (value) => value === "" || (/^\d{1,3}$/.test(value) && Number(value) > 0 && Number(value) <= 300),
    "Enter centimetres as a whole number",
  );

export const listingFormSchema = z
  .object({
    title: z.string().trim().min(3, "Enter a title").max(120),
    description: z.string().trim().min(10, "Describe the piece").max(4000),
    brand: z.string().trim().max(80),
    category: z.enum(listingCategories),
    subcategory: z.string().trim().max(40),
    sizeSystem: z.enum(sizeSystems),
    sizeLabel: z.string().trim().min(1, "Choose a size").max(20),
    bust: measurement,
    waist: measurement,
    hip: measurement,
    length: measurement,
    shoulder: measurement,
    chest: measurement,
    condition: z.enum(conditions),
    flaws: z.string().trim().max(1000),
    priceRupees: z
      .string()
      .trim()
      .refine(
        (value) => /^\d+$/.test(value) && Number(value) >= 1 && Number(value) <= 500000,
        "Enter a price in whole rupees",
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
      .refine((value) => value === "" || /^\d{6}$/.test(value), "Enter a 6-digit pincode"),
  })
  .superRefine((data, ctx) => {
    if (
      data.category === "ethnic" &&
      !(ethnicSubcategories as readonly string[]).includes(data.subcategory)
    ) {
      ctx.addIssue({
        code: "custom",
        path: ["subcategory"],
        message: "Choose an ethnic subcategory",
      });
    }

    if (
      data.sizeSystem === "in_alpha" &&
      !(alphaSizes as readonly string[]).includes(data.sizeLabel)
    ) {
      ctx.addIssue({
        code: "custom",
        path: ["sizeLabel"],
        message: "Choose an Indian letter size",
      });
    }

    if (
      data.sizeSystem === "in_numeric" &&
      !(numericSizes as readonly string[]).includes(data.sizeLabel)
    ) {
      ctx.addIssue({
        code: "custom",
        path: ["sizeLabel"],
        message: "Choose a size from 32 to 44",
      });
    }

    if (data.sizeSystem === "free" && data.sizeLabel !== "Free") {
      ctx.addIssue({
        code: "custom",
        path: ["sizeLabel"],
        message: "Free size uses the label Free",
      });
    }

    if (data.condition === "fair" && data.flaws.length === 0) {
      ctx.addIssue({
        code: "custom",
        path: ["flaws"],
        message: "Describe the flaws for a fair condition piece",
      });
    }
  });

export type ListingFormValues = z.infer<typeof listingFormSchema>;

export const measurementKeys = [
  "bust",
  "waist",
  "hip",
  "length",
  "shoulder",
  "chest",
] as const;

export function measurementsFromForm(values: ListingFormValues) {
  const measurements: Record<string, number> = {};

  for (const key of measurementKeys) {
    if (values[key]) {
      measurements[key] = Number(values[key]);
    }
  }

  return Object.keys(measurements).length > 0 ? measurements : null;
}

export function publishBlockers(input: {
  sizeLabel: string;
  condition: string;
  flaws: string;
  photoKinds: string[];
}) {
  const problems: string[] = [];

  if (!input.sizeLabel.trim()) {
    problems.push("Add a size before publishing.");
  }

  if (!input.condition) {
    problems.push("Choose a condition before publishing.");
  }

  if (input.condition === "fair" && !input.flaws.trim()) {
    problems.push("Describe the flaws before publishing a fair piece.");
  }

  if (input.photoKinds.length < 3) {
    problems.push("Add at least 3 photos before publishing.");
  }

  if (input.photoKinds.length > 8) {
    problems.push("Use at most 8 photos.");
  }

  for (const kind of ["front", "back", "label"] as const) {
    if (!input.photoKinds.includes(kind)) {
      problems.push(`Add a ${kind} photo before publishing.`);
    }
  }

  if (input.flaws.trim() && !input.photoKinds.includes("flaws")) {
    problems.push("Add a flaws photo when you describe flaws.");
  }

  return problems;
}
