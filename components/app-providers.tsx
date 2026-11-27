import { ClerkProvider } from "@clerk/nextjs";
import type { ReactNode } from "react";

/**
 * Mounts Clerk only when a publishable key is present.
 * Without keys, the public pages still render.
 */
export function AppProviders({ children }: { children: ReactNode }) {
  const publishableKey = process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY;

  if (!publishableKey) {
    return children;
  }

  return (
    <ClerkProvider
      publishableKey={publishableKey}
      signInUrl="/sign-in"
      signUpUrl="/sign-up"
    >
      {children}
    </ClerkProvider>
  );
}
