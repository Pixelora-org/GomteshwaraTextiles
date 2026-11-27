"use server";

import { del, put } from "@vercel/blob";
import { revalidatePath } from "next/cache";
import { z } from "zod";

import { imageWidth } from "@/lib/image-size";
import {
  listingFormSchema,
  photoKinds,
  publishBlockers,
  type ListingFormValues,
} from "@/lib/listing-form";
import {
  addOwnListingPhoto,
  deleteOwnListingPhoto,
  getOwnListing,
  insertOwnListing,
  listListingPhotos,
  reorderOwnListingPhotos,
  updateOwnListing,
} from "@/lib/db/seller-listings";
import { requireClerkUserId } from "@/lib/db/with-user";

const photoMimeTypes = ["image/jpeg", "image/png", "image/webp"] as const;
const maxPhotoBytes = 5 * 1024 * 1024;
const minPhotoWidth = 800;

function failure(message: string) {
  return { ok: false as const, message };
}

export async function saveListing(input: unknown, listingId?: string) {
  await requireClerkUserId();
  const parsed = listingFormSchema.safeParse(input);

  if (!parsed.success) {
    return failure(parsed.error.issues[0]?.message ?? "Check the listing details.");
  }

  try {
    if (!listingId) {
      const created = await insertOwnListing(parsed.data);
      revalidatePath("/sell");
      return { ok: true as const, id: created.id, message: "Draft saved" };
    }

    const existing = await getOwnListing(
      (
        await currentSellerId()
      ).id,
      listingId,
    );

    if (!existing) {
      return failure("You cannot edit this listing.");
    }

    if (existing.status === "sold") {
      return failure("A sold listing stays sold.");
    }

    const nextStatus = existing.status === "reserved" ? "reserved" : "draft";
    const updated = await updateOwnListing(listingId, parsed.data, nextStatus);

    if (!updated) {
      return failure("You cannot edit this listing.");
    }

    revalidatePath("/sell");
    revalidatePath(`/sell/${listingId}/edit`);
    return { ok: true as const, id: updated.id, message: "Draft saved" };
  } catch (error) {
    console.error("listing save failed");
    return failure(
      error instanceof Error && error.message === "Only sellers can create listings"
        ? "Turn on Start selling in your profile before you list clothes."
        : "Could not save the listing. Try again.",
    );
  }
}

export async function publishListing(listingId: string) {
  await requireClerkUserId();
  if (!z.string().uuid().safeParse(listingId).success) {
    return failure("You cannot edit this listing.");
  }

  let seller;
  try {
    seller = await currentSellerId();
  } catch {
    return failure(
      "Turn on Start selling in your profile before you list clothes.",
    );
  }

  const listing = await getOwnListing(seller.id, listingId);
  if (!listing) {
    return failure("You cannot edit this listing.");
  }

  if (listing.status === "sold") {
    return failure("A sold listing stays sold.");
  }

  if (listing.status === "reserved") {
    return failure("A reserved listing cannot be published again from here.");
  }

  const photos = await listListingPhotos(listingId);
  const problems = publishBlockers({
    sizeLabel: listing.sizeLabel,
    condition: listing.condition,
    flaws: listing.flaws ?? "",
    photoKinds: photos.map((photo) => photo.kind),
  });

  if (problems.length > 0) {
    return failure(problems[0] ?? "This listing is not ready to publish.");
  }

  const values: ListingFormValues = {
      title: listing.title,
      description: listing.description,
      brand: listing.brand ?? "",
      category: listing.category as ListingFormValues["category"],
      subcategory: listing.subcategory ?? "",
      sizeSystem: listing.sizeSystem as ListingFormValues["sizeSystem"],
      sizeLabel: listing.sizeLabel,
      bust: measurementValue(listing.measurements, "bust"),
      waist: measurementValue(listing.measurements, "waist"),
      hip: measurementValue(listing.measurements, "hip"),
      length: measurementValue(listing.measurements, "length"),
      shoulder: measurementValue(listing.measurements, "shoulder"),
      chest: measurementValue(listing.measurements, "chest"),
      condition: listing.condition as ListingFormValues["condition"],
      flaws: listing.flaws ?? "",
      priceRupees: String(Math.round(listing.pricePaise / 100)),
      city: listing.city,
      pincode: listing.pincode ?? "",
    };
  const parsed = listingFormSchema.safeParse(values);

  if (!parsed.success) {
    return failure(parsed.error.issues[0]?.message ?? "Check the listing details.");
  }

  const updated = await updateOwnListing(listingId, parsed.data, "live");

  if (!updated) {
    return failure("You cannot edit this listing.");
  }

  revalidatePath("/sell");
  revalidatePath("/");
  revalidatePath(`/sell/${listingId}/edit`);
  return { ok: true as const, id: updated.id, message: "Listing published" };
}

export async function uploadListingPhoto(formData: FormData) {
  await requireClerkUserId();
  const listingId = String(formData.get("listingId") ?? "");
  const kind = String(formData.get("kind") ?? "");
  const file = formData.get("file");

  if (!z.string().uuid().safeParse(listingId).success) {
    return failure("You cannot edit this listing.");
  }

  if (!(photoKinds as readonly string[]).includes(kind)) {
    return failure("Choose a photo type.");
  }

  if (!(file instanceof File)) {
    return failure("Choose an image.");
  }

  if (!photoMimeTypes.includes(file.type as (typeof photoMimeTypes)[number])) {
    return failure("Use a JPEG, PNG, or WebP image.");
  }

  if (file.size > maxPhotoBytes) {
    return failure("Each photo must be under 5 MB.");
  }

  const bytes = new Uint8Array(await file.arrayBuffer());
  const width = imageWidth(bytes, file.type);
  if (width === null || width < minPhotoWidth) {
    return failure("Photos must be at least 800 pixels wide.");
  }

  if (!process.env.BLOB_READ_WRITE_TOKEN) {
    return failure(
      "Photo storage is not configured. Add BLOB_READ_WRITE_TOKEN to .env.local.",
    );
  }

  let seller;
  try {
    seller = await currentSellerId();
  } catch {
    return failure(
      "Turn on Start selling in your profile before you list clothes.",
    );
  }

  const listing = await getOwnListing(seller.id, listingId);
  if (!listing || listing.status === "sold") {
    return failure("You cannot edit this listing.");
  }

  const existing = await listListingPhotos(listingId);
  if (existing.length >= 8) {
    return failure("Use at most 8 photos.");
  }

  const singleKinds = ["front", "back", "label", "flaws"];
  if (singleKinds.includes(kind) && existing.some((photo) => photo.kind === kind)) {
    return failure(`You already added a ${kind} photo.`);
  }

  const safeName = file.name.replace(/[^a-zA-Z0-9.]+/g, "-").slice(-40) || "photo";
  const pathname = `${seller.id}/${listingId}/${crypto.randomUUID()}-${safeName}`;
  const blob = await put(pathname, Buffer.from(bytes), {
    access: "public",
    contentType: file.type,
  });

  try {
    await addOwnListingPhoto({
      listingId,
      storagePath: blob.url,
      kind,
    });
  } catch (error) {
    await del(blob.url);
    console.error("listing photo row failed");
    return failure(
      error instanceof Error && error.message === "Use at most 8 photos"
        ? error.message
        : "Could not save the photo. Try again.",
    );
  }

  revalidatePath(`/sell/${listingId}/edit`);
  return { ok: true as const, message: "Photo added" };
}

export async function removeListingPhoto(listingId: string, photoId: string) {
  await requireClerkUserId();
  if (!z.string().uuid().safeParse(listingId).success) {
    return failure("You cannot edit this listing.");
  }

  const storagePath = await deleteOwnListingPhoto(listingId, photoId);
  if (!storagePath) {
    return failure("You cannot edit this listing.");
  }

  if (process.env.BLOB_READ_WRITE_TOKEN) {
    await del(storagePath);
  }

  revalidatePath(`/sell/${listingId}/edit`);
  return { ok: true as const, message: "Photo removed" };
}

export async function moveListingPhoto(
  listingId: string,
  photoIds: string[],
) {
  await requireClerkUserId();
  const moved = await reorderOwnListingPhotos(listingId, photoIds);
  if (!moved) {
    return failure("You cannot edit this listing.");
  }

  revalidatePath(`/sell/${listingId}/edit`);
  return { ok: true as const, message: "Photo order saved" };
}

async function currentSellerId() {
  const { getProfileByClerkUserId } = await import("@/lib/db/profiles");
  const clerkUserId = await requireClerkUserId();
  const profile = await getProfileByClerkUserId(clerkUserId);

  if (!profile || profile.blockedAt || !profile.isSeller) {
    throw new Error("Only sellers can create listings");
  }

  return profile;
}

function measurementValue(
  measurements: Record<string, number> | null,
  key: string,
) {
  const value = measurements?.[key];
  return value ? String(value) : "";
}
