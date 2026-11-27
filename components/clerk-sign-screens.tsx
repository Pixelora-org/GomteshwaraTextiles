"use client";

import { SignIn, SignUp } from "@clerk/react";

export function ClerkSignInScreen() {
  return (
    <SignIn
      routing="hash"
      signUpUrl="/sign-up"
      forceRedirectUrl="/account/profile"
    />
  );
}

export function ClerkSignUpScreen() {
  return (
    <SignUp
      routing="hash"
      signInUrl="/sign-in"
      forceRedirectUrl="/account/profile"
    />
  );
}
