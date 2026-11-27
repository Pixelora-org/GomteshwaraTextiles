import { copy } from "@/lib/copy";

export function LegalDraft({
  title,
  body,
}: {
  title: string;
  body: string;
}) {
  return (
    <article className="mx-auto w-full max-w-2xl px-4 py-8">
      <p className="text-sm font-medium text-muted-foreground">
        {copy.legal.draftLabel}
      </p>
      <h1 className="mt-2 text-2xl font-semibold tracking-tight">{title}</h1>
      <p className="mt-4 text-base leading-7 text-muted-foreground">{body}</p>
    </article>
  );
}
