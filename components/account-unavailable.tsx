import { copy } from "@/lib/copy";

export function AccountUnavailable() {
  return (
    <section className="mx-auto flex w-full max-w-lg flex-col gap-3 px-4 py-8">
      <h1 className="text-2xl font-semibold tracking-tight">
        {copy.account.unavailableTitle}
      </h1>
      <p className="text-base leading-7 text-muted-foreground">
        {copy.account.unavailableBody}
      </p>
    </section>
  );
}
