import { ClerkSignUpScreen } from "@/components/clerk-sign-screens";
import { copy } from "@/lib/copy";

export const instant = false;

export default function SignUpPage() {
  return (
    <div className="mx-auto flex w-full max-w-md flex-col items-center gap-4 px-4 py-8">
      <h1 className="text-2xl font-semibold tracking-tight">
        {copy.auth.signUpTitle}
      </h1>
      <ClerkSignUpScreen />
    </div>
  );
}
