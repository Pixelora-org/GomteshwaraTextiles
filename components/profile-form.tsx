"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { toast } from "sonner";

import { saveProfile } from "@/app/account/profile/actions";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Form,
  FormControl,
  FormDescription,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { PRODUCT } from "@/lib/config";
import { copy } from "@/lib/copy";
import { profileFormSchema, type ProfileFormValues } from "@/lib/profile-form";

export function ProfileForm({
  values,
  sellerVerified,
  phoneVerified,
}: {
  values: ProfileFormValues;
  sellerVerified: boolean;
  phoneVerified: boolean;
}) {
  const [pending, setPending] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const form = useForm<ProfileFormValues>({
    resolver: zodResolver(profileFormSchema),
    defaultValues: values,
  });

  async function onSubmit(data: ProfileFormValues) {
    setPending(true);
    setFormError(null);
    const result = await saveProfile(data);
    setPending(false);

    if (!result.ok) {
      setFormError(result.message);
      return;
    }

    toast.success(result.message);
  }

  return (
    <Form {...form}>
      <form
        onSubmit={form.handleSubmit(onSubmit)}
        className="flex flex-col gap-5"
        noValidate
      >
        <div className="flex flex-col gap-2">
          {sellerVerified ? (
            <Badge>{copy.profile.sellerVerified}</Badge>
          ) : null}
          <Badge variant="secondary">
            {phoneVerified ? copy.profile.phoneVerified : copy.profile.phoneNotVerified}
          </Badge>
          <p className="text-sm leading-6 text-muted-foreground">{copy.profile.verifiedRule}</p>
        </div>

        <FormField
          control={form.control}
          name="displayName"
          render={({ field }) => (
            <FormItem>
              <FormLabel>{copy.profile.displayName}</FormLabel>
              <FormControl>
                <Input {...field} autoComplete="name" className="h-11" />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />

        <FormField
          control={form.control}
          name="phone"
          render={({ field }) => (
            <FormItem>
              <FormLabel>{copy.profile.phone}</FormLabel>
              <FormControl>
                <Input
                  {...field}
                  type="tel"
                  inputMode="tel"
                  autoComplete="tel"
                  className="h-11"
                />
              </FormControl>
              <FormDescription>{copy.profile.phoneHint}</FormDescription>
              <FormMessage />
            </FormItem>
          )}
        />

        <FormField
          control={form.control}
          name="city"
          render={({ field }) => (
            <FormItem>
              <FormLabel>{copy.profile.city}</FormLabel>
              <Select value={field.value} onValueChange={field.onChange}>
                <FormControl>
                  <SelectTrigger className="h-11 w-full text-base">
                    <SelectValue />
                  </SelectTrigger>
                </FormControl>
                <SelectContent>
                  {PRODUCT.launchCities.map((city) => (
                    <SelectItem key={city} value={city}>
                      {city}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <FormMessage />
            </FormItem>
          )}
        />

        <FormField
          control={form.control}
          name="pincode"
          render={({ field }) => (
            <FormItem>
              <FormLabel>{copy.profile.pincode}</FormLabel>
              <FormControl>
                <Input
                  {...field}
                  inputMode="numeric"
                  autoComplete="postal-code"
                  className="h-11"
                />
              </FormControl>
              <FormDescription>{copy.profile.pincodeHint}</FormDescription>
              <FormMessage />
            </FormItem>
          )}
        />

        <FormField
          control={form.control}
          name="bio"
          render={({ field }) => (
            <FormItem>
              <FormLabel>{copy.profile.bio}</FormLabel>
              <FormControl>
                <Textarea {...field} rows={4} />
              </FormControl>
              <FormDescription>{copy.profile.bioHint}</FormDescription>
              <FormMessage />
            </FormItem>
          )}
        />

        <FormField
          control={form.control}
          name="isSeller"
          render={({ field }) => (
            <FormItem>
              <div className="flex items-center justify-between gap-4">
                <div className="flex flex-col gap-1">
                  <FormLabel>{copy.profile.startSelling}</FormLabel>
                  <FormDescription>
                    {copy.profile.startSellingHint}
                  </FormDescription>
                </div>
                <FormControl>
                  <Switch
                    checked={field.value}
                    onCheckedChange={field.onChange}
                    aria-label={copy.profile.startSelling}
                  />
                </FormControl>
              </div>
              <FormMessage />
            </FormItem>
          )}
        />

        {formError ? (
          <p role="alert" className="text-sm text-destructive">
            {formError}
          </p>
        ) : null}

        <Button
          type="submit"
          disabled={pending}
          className="h-12 min-h-12 text-base"
        >
          {pending ? copy.profile.saving : copy.profile.save}
        </Button>
      </form>
    </Form>
  );
}
