import { Suspense } from "react";

import { AccountUnavailable } from "@/components/account-unavailable";
import { ProfileForm } from "@/components/profile-form";
import { Skeleton } from "@/components/ui/skeleton";
import { requireMember } from "@/lib/auth/member";
import { PRODUCT } from "@/lib/config";
import { copy } from "@/lib/copy";

export default function ProfilePage() {
  return (
    <Suspense fallback={<ProfileFallback />}>
      <ProfileContent />
    </Suspense>
  );
}

async function ProfileContent() {
  const gate = await requireMember({ allowIncomplete: true });

  if (gate.kind === "blocked") {
    return <AccountUnavailable />;
  }

  const city = (PRODUCT.launchCities as readonly string[]).includes(
    gate.profile.city,
  )
    ? gate.profile.city
    : PRODUCT.defaultCity;

  return (
    <section className="mx-auto flex w-full max-w-lg flex-col gap-4 px-4 py-8">
      <div className="flex flex-col gap-2">
        <h1 className="text-2xl font-semibold tracking-tight">
          {copy.profile.title}
        </h1>
        <p className="text-base leading-7 text-muted-foreground">
          {copy.profile.intro}
        </p>
      </div>
      <ProfileForm
        sellerVerified={gate.profile.sellerVerified}
        phoneVerified={gate.profile.phoneVerified}
        values={{
          displayName: gate.profile.displayName,
          phone: gate.profile.phone ?? "",
          city,
          pincode: gate.profile.pincode ?? "",
          bio: gate.profile.bio ?? "",
          isSeller: gate.profile.isSeller,
        }}
      />
    </section>
  );
}

function ProfileFallback() {
  return (
    <div className="mx-auto flex w-full max-w-lg flex-col gap-3 px-4 py-8">
      <Skeleton className="h-8 w-40" />
      <Skeleton className="h-11 w-full" />
      <Skeleton className="h-11 w-full" />
      <Skeleton className="h-12 w-full" />
    </div>
  );
}
