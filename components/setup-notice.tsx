import { copy } from "@/lib/copy";

export function SetupNotice() {
  const clerkReady = Boolean(process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY);

  if (clerkReady) {
    return null;
  }

  return (
    <p className="bg-accent px-4 py-2 text-center text-sm leading-5 text-accent-foreground">
      {copy.setup.missingKeys}
    </p>
  );
}
