import { Suspense } from "react";

import { AccountUnavailable } from "@/components/account-unavailable";
import { Skeleton } from "@/components/ui/skeleton";
import { requireMember } from "@/lib/auth/member";
import { copy } from "@/lib/copy";

export default function AdminPage() {
  return (
    <Suspense fallback={<Skeleton className="mx-4 mt-8 h-24" />}>
      <AdminContent />
    </Suspense>
  );
}

async function AdminContent() {
  const gate = await requireMember({ admin: true });

  if (gate.kind === "blocked") {
    return <AccountUnavailable />;
  }

  if (gate.kind === "forbidden") {
    return (
      <section className="mx-auto flex w-full max-w-lg flex-col gap-3 px-4 py-8">
        <h1 className="text-2xl font-semibold tracking-tight">
          {copy.admin.deniedTitle}
        </h1>
        <p className="text-base leading-7 text-muted-foreground">
          {copy.admin.deniedBody}
        </p>
      </section>
    );
  }

  return (
    <section className="mx-auto flex w-full max-w-lg flex-col gap-3 px-4 py-8">
      <h1 className="text-2xl font-semibold tracking-tight">{copy.admin.title}</h1>
      <p className="text-base leading-7 text-muted-foreground">{copy.admin.body}</p>
    </section>
  );
}
