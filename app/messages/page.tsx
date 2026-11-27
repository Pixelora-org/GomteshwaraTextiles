import Link from "next/link";
import { connection } from "next/server";
import { Suspense } from "react";

import { AccountUnavailable } from "@/components/account-unavailable";
import { Skeleton } from "@/components/ui/skeleton";
import { requireMember } from "@/lib/auth/member";
import { copy } from "@/lib/copy";
import { listInbox } from "@/lib/db/conversations";

export default function MessagesPage() {
  return (
    <Suspense fallback={<Skeleton className="mx-4 mt-8 h-40" />}>
      <InboxContent />
    </Suspense>
  );
}

async function InboxContent() {
  await connection();
  const gate = await requireMember();
  if (gate.kind === "blocked") {
    return <AccountUnavailable />;
  }

  const items = await listInbox(gate.profile.clerkUserId);

  return (
    <section className="mx-auto flex w-full max-w-lg flex-col gap-4 px-4 py-8">
      <h1 className="text-3xl font-semibold tracking-tight">{copy.messages.title}</h1>
      {items.length === 0 ? (
        <p className="text-base text-muted-foreground">{copy.messages.empty}</p>
      ) : (
        <ul className="flex flex-col gap-3">
          {items.map((item) => (
            <li key={item.id}>
              <Link
                href={`/messages/${item.id}`}
                className="flex flex-col gap-1 rounded-xl border border-border p-3 focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-ring"
              >
                <span className="text-base font-medium">{item.listingTitle}</span>
                <span className="text-sm text-muted-foreground">
                  {copy.messages.with} {item.otherName}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
