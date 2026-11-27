import "server-only";

import type { QueryResultRow } from "pg";

import { PRODUCT } from "@/lib/config";
import { profileFormSchema, type ProfileFormValues } from "@/lib/profile-form";
import { normalizeIndianMobile } from "@/lib/phone";
import { query } from "@/lib/db/pool";
import { withUser } from "@/lib/db/with-user";

const profileColumns = `
  id,
  clerk_user_id,
  display_name,
  phone,
  phone_verified,
  city,
  pincode,
  bio,
  avatar_path,
  is_seller,
  is_admin,
  seller_verified,
  seller_verified_at,
  blocked_at,
  created_at,
  updated_at
`;

type ProfileRow = QueryResultRow & {
  id: string;
  clerk_user_id: string;
  display_name: string;
  phone: string | null;
  phone_verified: boolean;
  city: string;
  pincode: string | null;
  bio: string | null;
  avatar_path: string | null;
  is_seller: boolean;
  is_admin: boolean;
  seller_verified: boolean;
  seller_verified_at: Date | null;
  blocked_at: Date | null;
  created_at: Date;
  updated_at: Date;
};

export type Profile = {
  id: string;
  clerkUserId: string;
  displayName: string;
  phone: string | null;
  phoneVerified: boolean;
  city: string;
  pincode: string | null;
  bio: string | null;
  avatarPath: string | null;
  isSeller: boolean;
  isAdmin: boolean;
  sellerVerified: boolean;
  sellerVerifiedAt: Date | null;
  blockedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
};

function mapProfile(row: ProfileRow): Profile {
  return {
    id: row.id,
    clerkUserId: row.clerk_user_id,
    displayName: row.display_name,
    phone: row.phone,
    phoneVerified: row.phone_verified,
    city: row.city,
    pincode: row.pincode,
    bio: row.bio,
    avatarPath: row.avatar_path,
    isSeller: row.is_seller,
    isAdmin: row.is_admin,
    sellerVerified: row.seller_verified,
    sellerVerifiedAt: row.seller_verified_at,
    blockedAt: row.blocked_at,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export function profileNeedsDetails(profile: Profile): boolean {
  return !profile.phone || !profile.city;
}

export async function getProfileByClerkUserId(clerkUserId: string) {
  const rows = await query<ProfileRow>(
    `select ${profileColumns} from public.profiles where clerk_user_id = $1`,
    [clerkUserId],
  );

  return rows[0] ? mapProfile(rows[0]) : null;
}

/** Inserts a profile on first sign-in. Leaves an existing row unchanged. */
export async function upsertProfileOnSignIn(input: {
  clerkUserId: string;
  displayName: string;
}) {
  const displayName = input.displayName.trim().slice(0, 80) || "New member";

  return withUser(async ({ clerkUserId, sql }) => {
    if (clerkUserId !== input.clerkUserId) {
      throw new Error("Cannot create a profile for another user");
    }

    const rows = await sql<ProfileRow>(
      `insert into public.profiles (clerk_user_id, display_name, city, is_seller)
       values ($1, $2, $3, false)
       on conflict (clerk_user_id) do update
       set clerk_user_id = public.profiles.clerk_user_id
       returning ${profileColumns}`,
      [clerkUserId, displayName, PRODUCT.defaultCity],
    );

    const row = rows[0];
    if (!row) {
      throw new Error("Profile was not saved");
    }

    return mapProfile(row);
  });
}

export async function ensureProfileForClerkUser(input: {
  clerkUserId: string;
  displayName: string;
}) {
  const existing = await getProfileByClerkUserId(input.clerkUserId);
  if (existing) {
    return existing;
  }

  return upsertProfileOnSignIn(input);
}

export async function updateOwnProfile(
  input: { clerkUserId: string } & ProfileFormValues,
) {
  const parsed = profileFormSchema.parse({
    displayName: input.displayName,
    phone: input.phone,
    city: input.city,
    pincode: input.pincode,
    bio: input.bio,
    isSeller: input.isSeller,
  });
  const phone = normalizeIndianMobile(parsed.phone);

  if (!phone) {
    throw new Error("Enter a 10-digit Indian mobile number. +91 is optional.");
  }

  return withUser(async ({ clerkUserId, sql }) => {
    if (clerkUserId !== input.clerkUserId) {
      throw new Error("Cannot update another profile");
    }

    const current = await sql<ProfileRow>(
      `select ${profileColumns} from public.profiles where clerk_user_id = $1`,
      [clerkUserId],
    );
    const existing = current[0] ? mapProfile(current[0]) : null;

    if (!existing) {
      throw new Error("Profile not found");
    }

    if (existing.blockedAt) {
      throw new Error("Account unavailable");
    }

    const rows = await sql<ProfileRow>(
      `update public.profiles
       set display_name = $2,
           phone = $3,
           city = $4,
           pincode = $5,
           bio = $6,
           is_seller = $7
       where clerk_user_id = $1
       returning ${profileColumns}`,
      [
        clerkUserId,
        parsed.displayName,
        phone,
        parsed.city,
        parsed.pincode || null,
        parsed.bio || null,
        parsed.isSeller,
      ],
    );

    const row = rows[0];
    if (!row) {
      throw new Error("Profile was not saved");
    }

    return mapProfile(row);
  });
}

