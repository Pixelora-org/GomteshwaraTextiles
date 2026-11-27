import { redirect } from "next/navigation";
import { Suspense } from "react";

import { AccountUnavailable } from "@/components/account-unavailable";
import { requireMember } from "@/lib/auth/member";

export default function AccountPage() {
  return (
    <Suspense>
      <AccountRedirect />
    </Suspense>
  );
}

async function AccountRedirect() {
  const gate = await requireMember({ allowIncomplete: true });

  if (gate.kind === "blocked") {
    return <AccountUnavailable />;
  }

  redirect("/account/profile");
}
