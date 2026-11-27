import { z } from "zod";

import { auth } from "@clerk/nextjs/server";

import { loadThread } from "@/lib/db/conversations";
import { getProfileByClerkUserId } from "@/lib/db/profiles";

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  if (!z.string().uuid().safeParse(id).success) {
    return Response.json({ error: "unavailable" }, { status: 404 });
  }

  const { userId } = await auth();
  if (!userId) {
    return Response.json({ error: "signed-out" }, { status: 401 });
  }

  const profile = await getProfileByClerkUserId(userId);
  if (!profile || profile.blockedAt) {
    return Response.json({ error: "unavailable" }, { status: 403 });
  }

  const thread = await loadThread(userId, id);
  if (!thread) {
    return Response.json({ error: "unavailable" }, { status: 404 });
  }

  return Response.json(thread);
}
