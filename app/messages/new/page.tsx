import { redirect } from "next/navigation";
import { connection } from "next/server";
import { Suspense } from "react";
import { z } from "zod";

import { startConversation } from "@/app/messages/actions";
import { AccountUnavailable } from "@/components/account-unavailable";
import { requireMember } from "@/lib/auth/member";
import { copy } from "@/lib/copy";

export default function NewMessagePage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  return (
    <Suspense>
      <NewMessageContent searchParams={searchParams} />
    </Suspense>
  );
}

async function NewMessageContent({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  await connection();
  const gate = await requireMember();
  if (gate.kind === "blocked") {
    return <AccountUnavailable />;
  }

  const raw = await searchParams;
  const listingId = Array.isArray(raw.listingId) ? raw.listingId[0] : raw.listingId;
  if (!listingId || !z.string().uuid().safeParse(listingId).success) {
    return (
      <section className="mx-auto flex w-full max-w-lg flex-col gap-3 px-4 py-8">
        <h1 className="text-2xl font-semibold tracking-tight">{copy.messages.title}</h1>
        <p className="text-base text-muted-foreground">{copy.messages.unavailable}</p>
      </section>
    );
  }

  const result = await startConversation(listingId);
  if (!result.ok || !result.conversationId) {
    return (
      <section className="mx-auto flex w-full max-w-lg flex-col gap-3 px-4 py-8">
        <h1 className="text-2xl font-semibold tracking-tight">{copy.messages.title}</h1>
        <p className="text-base text-muted-foreground">
          {result.ok ? copy.messages.unavailable : result.message}
        </p>
      </section>
    );
  }

  redirect(`/messages/${result.conversationId}`);
}
