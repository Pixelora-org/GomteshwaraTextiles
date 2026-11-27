import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { Suspense } from "react";
import { z } from "zod";

import { AccountUnavailable } from "@/components/account-unavailable";
import { ConversationThread } from "@/components/conversation-thread";
import { TrustPanel } from "@/components/trust-panel";
import { Skeleton } from "@/components/ui/skeleton";
import { requireMember } from "@/lib/auth/member";
import { copy } from "@/lib/copy";
import { loadThread } from "@/lib/db/conversations";

type ThreadParams = { params: Promise<{ id: string }> };

export async function generateMetadata({ params }: ThreadParams): Promise<Metadata> {
  const { id } = await params;
  if (!z.string().uuid().safeParse(id).success) {
    return { title: copy.messages.title };
  }
  return { title: copy.messages.title };
}

export default function ThreadPage({ params }: ThreadParams) {
  return (
    <Suspense fallback={<Skeleton className="mx-4 mt-8 h-80" />}>
      <ThreadContent params={params} />
    </Suspense>
  );
}

async function ThreadContent({ params }: ThreadParams) {
  await connection();
  const { id } = await params;
  if (!z.string().uuid().safeParse(id).success) {
    notFound();
  }

  const gate = await requireMember();
  if (gate.kind === "blocked") {
    return <AccountUnavailable />;
  }

  const thread = await loadThread(gate.profile.clerkUserId, id);
  if (!thread) {
    notFound();
  }

  return (
    <section className="mx-auto flex w-full max-w-lg flex-col gap-4 px-4 py-8">
      <div className="flex flex-col gap-1">
        <h1 className="text-2xl font-semibold tracking-tight">
          <Link href={`/listings/${thread.listingId}`} className="underline-offset-4 hover:underline">
            {thread.listingTitle}
          </Link>
        </h1>
        <p className="text-sm text-muted-foreground">
          {copy.messages.with} {thread.otherName}
        </p>
      </div>
      <p className="rounded-lg bg-accent px-3 py-3 text-sm leading-6 text-accent-foreground">
        {copy.safety.payOnly}
      </p>
      <TrustPanel
        targets={[
          { type: "profile", id: thread.otherProfileId, label: copy.trust.reportPerson },
          ...thread.messages
            .filter((message) => !message.mine)
            .slice(-10)
            .map((message) => ({
              type: "message" as const,
              id: message.id,
              label: message.body.slice(0, 80),
            })),
        ]}
        blockProfileId={thread.otherProfileId}
      />
      <ConversationThread initial={thread} />
    </section>
  );
}
