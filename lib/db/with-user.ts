import "server-only";

import { auth } from "@clerk/nextjs/server";
import { redirect } from "next/navigation";

import { transaction, type Sql } from "@/lib/db/pool";

/** Signed-in Clerk user id. Sends signed-out visitors to /sign-in. */
export async function requireClerkUserId(): Promise<string> {
  const { userId } = await auth();

  if (!userId) {
    redirect("/sign-in");
  }

  return userId;
}

/**
 * Runs queries as the signed-in user.
 * Sets app.clerk_user_id for the transaction so profile triggers apply.
 * The Neon owner role still bypasses RLS, so callers must use this user id.
 */
export async function withUser<T>(
  run: (ctx: { clerkUserId: string; sql: Sql }) => Promise<T>,
): Promise<T> {
  const clerkUserId = await requireClerkUserId();

  return transaction(async (sql) => {
    await sql("select set_config('app.clerk_user_id', $1, true)", [clerkUserId]);
    return run({ clerkUserId, sql });
  });
}
