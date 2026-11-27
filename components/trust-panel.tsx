"use client";

import Link from "next/link";
import { useActionState } from "react";

import { blockProfile, reportTarget } from "@/app/trust/actions";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { copy } from "@/lib/copy";
import { reportReasons } from "@/lib/trust-form";

const fieldClass =
  "h-11 w-full rounded-lg border border-input bg-transparent px-2.5 text-base outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50";

export function TrustPanel({
  targets,
  blockProfileId,
}: {
  targets: { type: "listing" | "profile" | "message"; id: string; label: string }[];
  blockProfileId: string | null;
}) {
  const [reportState, reportAction, reporting] = useActionState(reportTarget, null);
  const [blockState, blockAction, blocking] = useActionState(blockProfile, null);

  if (targets.length === 0 && !blockProfileId) {
    return null;
  }

  return (
    <div className="flex flex-col gap-4 rounded-xl border border-border p-3">
      {targets.length > 0 ? (
        <form action={reportAction} className="flex flex-col gap-3">
          <label className="flex flex-col gap-2 text-sm font-medium">
            {copy.trust.target}
            <select name="targetKey" defaultValue={`${targets[0].type}:${targets[0].id}`} className={fieldClass}>
              {targets.map((target) => (
                <option key={`${target.type}:${target.id}`} value={`${target.type}:${target.id}`}>
                  {target.label}
                </option>
              ))}
            </select>
          </label>
          <label className="flex flex-col gap-2 text-sm font-medium">
            {copy.trust.reason}
            <select name="reason" defaultValue="not_as_described" className={fieldClass}>
              {reportReasons.map((reason) => (
                <option key={reason} value={reason}>
                  {copy.trust.reasons[reason]}
                </option>
              ))}
            </select>
          </label>
          <label className="flex flex-col gap-2 text-sm font-medium">
            {copy.trust.details}
            <Textarea name="details" maxLength={1000} placeholder={copy.trust.detailsHint} />
          </label>
          <Button type="submit" variant="outline" className="h-11" disabled={reporting}>
            {copy.trust.report}
          </Button>
          {reportState ? <p className="text-sm text-muted-foreground">{reportState.message}</p> : null}
        </form>
      ) : null}
      {blockProfileId ? (
        <form action={blockAction}>
          <input type="hidden" name="profileId" value={blockProfileId} />
          <Button type="submit" variant="outline" className="h-11 w-full" disabled={blocking}>
            {copy.trust.block}
          </Button>
          {blockState ? <p className="text-sm text-muted-foreground">{blockState.message}</p> : null}
        </form>
      ) : null}
    </div>
  );
}

export function SignInForTrust({ redirectTo }: { redirectTo: string }) {
  return (
    <Button asChild variant="outline" className="h-11">
      <Link href={`/sign-in?redirect_url=${encodeURIComponent(redirectTo)}`}>{copy.trust.signIn}</Link>
    </Button>
  );
}
