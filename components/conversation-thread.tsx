"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useActionState, useEffect, useState } from "react";

import { makeOffer, sendMessage, updateOffer } from "@/app/messages/actions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { formatInr } from "@/lib/config";
import { copy } from "@/lib/copy";
import type { ThreadOffer, ThreadPayload } from "@/lib/message-types";

const statusLabel: Record<ThreadOffer["status"], string> = {
  pending: copy.messages.pending,
  accepted: copy.messages.accepted,
  declined: copy.messages.declined,
  withdrawn: copy.messages.withdrawn,
  expired: copy.messages.expired,
};

function formatWhen(iso: string) {
  return new Intl.DateTimeFormat("en-IN", {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(new Date(iso));
}

export function ConversationThread({ initial }: { initial: ThreadPayload }) {
  const router = useRouter();
  const [thread, setThread] = useState(initial);
  const [messageState, sendAction, sending] = useActionState(sendMessage, null);
  const [offerState, offerAction, offering] = useActionState(makeOffer, null);
  const [decisionState, decisionAction, deciding] = useActionState(updateOffer, null);

  useEffect(() => {
    let cancelled = false;

    async function refresh() {
      const response = await fetch(`/api/messages/${initial.conversationId}`, {
        cache: "no-store",
      });
      if (!response.ok || cancelled) {
        return;
      }
      const next = (await response.json()) as ThreadPayload;
      if (!cancelled) {
        setThread(next);
      }
    }

    if (messageState?.ok || offerState?.ok || decisionState?.ok) {
      void refresh();
      router.refresh();
    }

    const timer = window.setInterval(() => {
      void refresh();
    }, 4000);

    return () => {
      cancelled = true;
      window.clearInterval(timer);
    };
  }, [
    decisionState,
    initial.conversationId,
    messageState,
    offerState,
    router,
  ]);

  const pending = thread.offers.find((offer) => offer.status === "pending");
  const accepted = thread.offers.find((offer) => offer.status === "accepted");
  const error = [messageState, offerState, decisionState].find(
    (state): state is { ok: false; message: string } => Boolean(state && !state.ok),
  );

  return (
    <div className="flex flex-col gap-4">
      <ul className="flex flex-col gap-3" aria-live="polite">
        {thread.offers.map((offer) => (
          <li key={offer.id} className="rounded-xl border border-border p-3">
            <p className="text-base font-medium">
              {formatInr(offer.amountPaise)} · {statusLabel[offer.status]}
            </p>
            <p className="text-sm text-muted-foreground">{formatWhen(offer.createdAt)}</p>
            {offer.status === "pending" && thread.canWrite ? (
              <div className="mt-3 flex flex-col gap-2">
                {thread.role === "seller" ? (
                  <>
                    <form action={decisionAction}>
                      <input type="hidden" name="offerId" value={offer.id} />
                      <input type="hidden" name="decision" value="accept" />
                      <Button type="submit" className="h-11 w-full" disabled={deciding}>
                        {copy.messages.accept}
                      </Button>
                    </form>
                    <form action={decisionAction}>
                      <input type="hidden" name="offerId" value={offer.id} />
                      <input type="hidden" name="decision" value="decline" />
                      <Button
                        type="submit"
                        variant="outline"
                        className="h-11 w-full"
                        disabled={deciding}
                      >
                        {copy.messages.decline}
                      </Button>
                    </form>
                  </>
                ) : (
                  <form action={decisionAction}>
                    <input type="hidden" name="offerId" value={offer.id} />
                    <input type="hidden" name="decision" value="withdraw" />
                    <Button
                      type="submit"
                      variant="outline"
                      className="h-11 w-full"
                      disabled={deciding}
                    >
                      {copy.messages.withdraw}
                    </Button>
                  </form>
                )}
              </div>
            ) : null}
            {offer.status === "accepted" ? (
              <div className="mt-3 flex flex-col gap-2">
                <Button asChild className="h-11">
                  <Link href={`/checkout?offerId=${offer.id}`}>{copy.messages.checkout}</Link>
                </Button>
              </div>
            ) : null}
          </li>
        ))}
      </ul>
      <ul className="flex max-h-[50vh] flex-col gap-3 overflow-y-auto">
        {thread.messages.length === 0 ? (
          <li className="text-sm text-muted-foreground">{copy.messages.noMessages}</li>
        ) : (
          thread.messages.map((message) => (
            <li
              key={message.id}
              className={`max-w-[85%] rounded-xl px-3 py-2 text-base ${
                message.mine ? "self-end bg-primary text-primary-foreground" : "self-start bg-accent"
              }`}
            >
              <p className="whitespace-pre-wrap break-words">{message.body}</p>
              <p className="mt-1 text-xs opacity-80">{formatWhen(message.createdAt)}</p>
            </li>
          ))
        )}
      </ul>
      {error ? <p className="text-sm text-destructive">{error.message}</p> : null}
      {thread.canWrite ? null : (
        <p className="text-sm text-muted-foreground">{copy.messages.readOnly}</p>
      )}
      {thread.canWrite ? (
        <form action={sendAction} className="flex flex-col gap-2">
          <input type="hidden" name="conversationId" value={thread.conversationId} />
          <label className="flex flex-col gap-2 text-sm font-medium">
            {copy.messages.body}
            <Textarea name="body" required maxLength={2000} placeholder={copy.messages.bodyHint} />
          </label>
          <Button type="submit" className="h-12 text-base" disabled={sending}>
            {copy.messages.send}
          </Button>
        </form>
      ) : null}
      {thread.role === "buyer" && thread.canWrite && !pending && !accepted ? (
        <form action={offerAction} className="flex flex-col gap-2">
          <input type="hidden" name="conversationId" value={thread.conversationId} />
          <label className="flex flex-col gap-2 text-sm font-medium">
            {copy.messages.offer}
            <Input
              name="rupees"
              inputMode="numeric"
              required
              placeholder={copy.messages.offerHint}
              className="h-11"
            />
          </label>
          <Button type="submit" variant="outline" className="h-12 text-base" disabled={offering}>
            {copy.messages.makeOffer}
          </Button>
        </form>
      ) : null}
    </div>
  );
}
