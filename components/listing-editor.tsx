"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { useForm } from "react-hook-form";
import { toast } from "sonner";

import {
  moveListingPhoto,
  publishListing,
  removeListingPhoto,
  saveListing,
  uploadListingPhoto,
} from "@/app/sell/actions";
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
import { Textarea } from "@/components/ui/textarea";
import { formatInr, PRODUCT } from "@/lib/config";
import { copy } from "@/lib/copy";
import {
  alphaSizes,
  ethnicSubcategories,
  listingCategories,
  listingFormSchema,
  numericSizes,
  photoKinds,
  sizeSystems,
  type ListingFormValues,
} from "@/lib/listing-form";

const fieldClass =
  "h-11 w-full rounded-lg border border-input bg-transparent px-2.5 text-base outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50";

export type EditorPhoto = {
  id: string;
  storagePath: string;
  kind: string;
  sortOrder: number;
};

export function ListingEditor({
  listingId,
  status,
  values,
  photos,
}: {
  listingId: string | null;
  status: string | null;
  values: ListingFormValues;
  photos: EditorPhoto[];
}) {
  const router = useRouter();
  const [step, setStep] = useState(0);
  const [pending, setPending] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [kind, setKind] = useState<(typeof photoKinds)[number]>("front");
  const locked = status === "sold";
  const form = useForm<ListingFormValues>({
    resolver: zodResolver(listingFormSchema),
    defaultValues: values,
  });
  const [sizeSystem, setSizeSystem] = useState(values.sizeSystem);
  const [category, setCategory] = useState(values.category);

  async function save(data: ListingFormValues) {
    setPending(true);
    setFormError(null);
    const result = await saveListing(data, listingId ?? undefined);
    setPending(false);

    if (!result.ok) {
      setFormError(result.message);
      return null;
    }

    toast.success(result.message);
    if (!listingId) {
      router.push(`/sell/${result.id}/edit`);
    } else {
      router.refresh();
    }
    return result.id;
  }

  async function publish() {
    if (!listingId) {
      return;
    }
    setPending(true);
    setFormError(null);
    const saved = await saveListing(form.getValues(), listingId);
    if (!saved.ok) {
      setPending(false);
      setFormError(saved.message);
      return;
    }
    const result = await publishListing(listingId);
    setPending(false);
    if (!result.ok) {
      setFormError(result.message);
      return;
    }
    toast.success(result.message);
    router.refresh();
  }

  async function onUpload(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!listingId) {
      return;
    }
    const formData = new FormData(event.currentTarget);
    const file = formData.get("file");
    if (!(file instanceof File) || file.size === 0) {
      setFormError("Choose an image.");
      return;
    }
    const bitmap = await createImageBitmap(file);
    const width = bitmap.width;
    bitmap.close();
    if (width < 800) {
      setFormError("Photos must be at least 800 pixels wide.");
      return;
    }
    formData.set("listingId", listingId);
    formData.set("kind", kind);
    setPending(true);
    setFormError(null);
    const result = await uploadListingPhoto(formData);
    setPending(false);
    if (!result.ok) {
      setFormError(result.message);
      return;
    }
    toast.success(result.message);
    event.currentTarget.reset();
    router.refresh();
  }

  async function remove(photoId: string) {
    if (!listingId) {
      return;
    }
    const result = await removeListingPhoto(listingId, photoId);
    if (!result.ok) {
      setFormError(result.message);
      return;
    }
    router.refresh();
  }

  async function move(photoId: string, direction: -1 | 1) {
    if (!listingId) {
      return;
    }
    const ids = photos.map((photo) => photo.id);
    const index = ids.indexOf(photoId);
    const next = index + direction;
    if (index < 0 || next < 0 || next >= ids.length) {
      return;
    }
    const swapped = [...ids];
    const current = swapped[index];
    const target = swapped[next];
    if (!current || !target) {
      return;
    }
    swapped[index] = target;
    swapped[next] = current;
    const result = await moveListingPhoto(listingId, swapped);
    if (!result.ok) {
      setFormError(result.message);
      return;
    }
    router.refresh();
  }

  return (
    <div className="flex flex-col gap-5">
      <div className="flex gap-2">
        {[copy.listingForm.details, copy.listingForm.photos, copy.listingForm.review].map(
          (label, index) => (
            <button
              key={label}
              type="button"
              className="h-11 flex-1 rounded-lg border border-border px-2 text-sm focus-visible:ring-3 focus-visible:ring-ring data-[active=true]:bg-primary data-[active=true]:text-primary-foreground"
              data-active={step === index}
              onClick={() => setStep(index)}
            >
              {label}
            </button>
          ),
        )}
      </div>

      {step === 0 ? (
        <Form {...form}>
          <form
            onSubmit={form.handleSubmit((data) => void save(data))}
            className="flex flex-col gap-4"
            noValidate
          >
            <FormField
              control={form.control}
              name="title"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>{copy.listingForm.title}</FormLabel>
                  <FormControl>
                    <Input {...field} className="h-11" disabled={locked} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="description"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>{copy.listingForm.description}</FormLabel>
                  <FormControl>
                    <Textarea {...field} rows={4} disabled={locked} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="brand"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>{copy.listingForm.brand}</FormLabel>
                  <FormControl>
                    <Input {...field} className="h-11" disabled={locked} />
                  </FormControl>
                  <FormDescription>{copy.listingForm.brandHint}</FormDescription>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="category"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>{copy.listingForm.category}</FormLabel>
                  <FormControl>
                    <select
                      {...field}
                      className={fieldClass}
                      disabled={locked}
                      onChange={(event) => {
                        field.onChange(event.target.value);
                        setCategory(event.target.value as ListingFormValues["category"]);
                      }}
                    >
                      {listingCategories.map((item) => (
                        <option key={item} value={item}>
                          {copy.listingLabels.categories[item]}
                        </option>
                      ))}
                    </select>
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="subcategory"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>{copy.listingForm.subcategory}</FormLabel>
                  <FormControl>
                    {category === "ethnic" ? (
                      <select {...field} className={fieldClass} disabled={locked}>
                        <option value="">Choose</option>
                        {ethnicSubcategories.map((item) => (
                          <option key={item} value={item}>
                            {copy.listingForm.ethnic[item]}
                          </option>
                        ))}
                      </select>
                    ) : (
                      <Input {...field} className="h-11" disabled={locked} />
                    )}
                  </FormControl>
                  <FormDescription>{copy.listingForm.subcategoryHint}</FormDescription>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="sizeSystem"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>{copy.listingForm.sizeSystem}</FormLabel>
                  <FormControl>
                    <select
                      {...field}
                      className={fieldClass}
                      disabled={locked}
                      onChange={(event) => {
                        const next = event.target.value as ListingFormValues["sizeSystem"];
                        field.onChange(next);
                        setSizeSystem(next);
                        if (next === "free") {
                          form.setValue("sizeLabel", "Free");
                        } else if (next === "in_alpha") {
                          form.setValue("sizeLabel", "M");
                        } else if (next === "in_numeric") {
                          form.setValue("sizeLabel", "38");
                        } else {
                          form.setValue("sizeLabel", "");
                        }
                      }}
                    >
                      {sizeSystems.map((item) => (
                        <option key={item} value={item}>
                          {copy.listingForm.sizeSystems[item]}
                        </option>
                      ))}
                    </select>
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="sizeLabel"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>{copy.listingForm.sizeLabel}</FormLabel>
                  <FormControl>
                    {sizeSystem === "in_alpha" ? (
                      <select {...field} className={fieldClass} disabled={locked}>
                        {alphaSizes.map((item) => (
                          <option key={item} value={item}>
                            {item}
                          </option>
                        ))}
                      </select>
                    ) : sizeSystem === "in_numeric" ? (
                      <select {...field} className={fieldClass} disabled={locked}>
                        {numericSizes.map((item) => (
                          <option key={item} value={item}>
                            {item}
                          </option>
                        ))}
                      </select>
                    ) : sizeSystem === "free" ? (
                      <Input {...field} className="h-11" readOnly value="Free" />
                    ) : (
                      <Input {...field} className="h-11" disabled={locked} />
                    )}
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <fieldset className="flex flex-col gap-3">
              <legend className="text-sm font-medium">{copy.listingForm.measurements}</legend>
              <p className="text-sm text-muted-foreground">
                {copy.listingForm.measurementsHint}
              </p>
              {(
                [
                  ["bust", copy.listingForm.bust],
                  ["waist", copy.listingForm.waist],
                  ["hip", copy.listingForm.hip],
                  ["length", copy.listingForm.length],
                  ["shoulder", copy.listingForm.shoulder],
                  ["chest", copy.listingForm.chest],
                ] as const
              ).map(([name, label]) => (
                <FormField
                  key={name}
                  control={form.control}
                  name={name}
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>{label}</FormLabel>
                      <FormControl>
                        <Input
                          {...field}
                          inputMode="numeric"
                          className="h-11"
                          disabled={locked}
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              ))}
            </fieldset>
            <FormField
              control={form.control}
              name="condition"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>{copy.listingForm.condition}</FormLabel>
                  <FormControl>
                    <select {...field} className={fieldClass} disabled={locked}>
                      {(
                        Object.keys(copy.listingLabels.conditions) as Array<
                          keyof typeof copy.listingLabels.conditions
                        >
                      ).map((item) => (
                        <option key={item} value={item}>
                          {copy.listingLabels.conditions[item]}
                        </option>
                      ))}
                    </select>
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="flaws"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>{copy.listingForm.flaws}</FormLabel>
                  <FormControl>
                    <Textarea {...field} rows={3} disabled={locked} />
                  </FormControl>
                  <FormDescription>{copy.listingForm.flawsHint}</FormDescription>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="priceRupees"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>{copy.listingForm.price}</FormLabel>
                  <FormControl>
                    <Input
                      {...field}
                      inputMode="numeric"
                      className="h-11"
                      disabled={locked}
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="city"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>{copy.listingForm.city}</FormLabel>
                  <FormControl>
                    <select {...field} className={fieldClass} disabled={locked}>
                      {PRODUCT.launchCities.map((city) => (
                        <option key={city} value={city}>
                          {city}
                        </option>
                      ))}
                    </select>
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="pincode"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>{copy.listingForm.pincode}</FormLabel>
                  <FormControl>
                    <Input
                      {...field}
                      inputMode="numeric"
                      className="h-11"
                      disabled={locked}
                    />
                  </FormControl>
                  <FormDescription>{copy.listingForm.pincodeHint}</FormDescription>
                  <FormMessage />
                </FormItem>
              )}
            />
            {formError ? (
              <p role="alert" className="text-sm text-destructive">
                {formError}
              </p>
            ) : null}
            <Button type="submit" disabled={pending || locked} className="h-12 text-base">
              {listingId ? copy.listingForm.saveDraft : copy.listingForm.continuePhotos}
            </Button>
          </form>
        </Form>
      ) : null}

      {step === 1 ? (
        <div className="flex flex-col gap-4">
          <p className="text-sm text-muted-foreground">{copy.listingForm.photoHint}</p>
          {listingId ? (
            <form onSubmit={(event) => void onUpload(event)} className="flex flex-col gap-3">
              <label className="flex flex-col gap-2 text-sm font-medium">
                {copy.listingForm.photoKind}
                <select
                  className={fieldClass}
                  value={kind}
                  onChange={(event) =>
                    setKind(event.target.value as (typeof photoKinds)[number])
                  }
                >
                  {photoKinds.map((item) => (
                    <option key={item} value={item}>
                      {copy.listingForm.kinds[item]}
                    </option>
                  ))}
                </select>
              </label>
              <label className="flex flex-col gap-2 text-sm font-medium">
                {copy.listingForm.photoFile}
                <input
                  name="file"
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  className={fieldClass}
                  required
                />
              </label>
              <Button type="submit" disabled={pending || locked} className="h-12 text-base">
                {copy.listingForm.upload}
              </Button>
            </form>
          ) : (
            <p className="text-sm text-muted-foreground">
              {copy.listingForm.continuePhotos}
            </p>
          )}
          <ul className="flex flex-col gap-3">
            {photos.map((photo, index) => (
              <li key={photo.id} className="flex flex-col gap-2 rounded-lg border border-border p-3">
                <Image
                  src={photo.storagePath}
                  alt={copy.listingForm.kinds[photo.kind as keyof typeof copy.listingForm.kinds] ?? photo.kind}
                  width={800}
                  height={600}
                  unoptimized
                  className="h-40 w-full rounded-md object-cover"
                />
                <p className="text-sm">
                  {copy.listingForm.kinds[photo.kind as keyof typeof copy.listingForm.kinds] ?? photo.kind}
                </p>
                <div className="flex flex-wrap gap-2">
                  <Button
                    type="button"
                    variant="outline"
                    className="h-11"
                    disabled={index === 0}
                    onClick={() => void move(photo.id, -1)}
                  >
                    {copy.listingForm.moveUp}
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    className="h-11"
                    disabled={index === photos.length - 1}
                    onClick={() => void move(photo.id, 1)}
                  >
                    {copy.listingForm.moveDown}
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    className="h-11"
                    disabled={locked}
                    onClick={() => void remove(photo.id)}
                  >
                    {copy.listingForm.remove}
                  </Button>
                </div>
              </li>
            ))}
          </ul>
          {formError ? (
            <p role="alert" className="text-sm text-destructive">
              {formError}
            </p>
          ) : null}
        </div>
      ) : null}

      {step === 2 ? (
        <div className="flex flex-col gap-4">
          <p className="text-base">{form.getValues("title")}</p>
          <p className="text-base">
            {/^\d+$/.test(form.getValues("priceRupees"))
              ? formatInr(Number(form.getValues("priceRupees")) * 100)
              : form.getValues("priceRupees")}
          </p>
          <p className="text-sm text-muted-foreground">
            {photos.length} photos
          </p>
          {formError ? (
            <p role="alert" className="text-sm text-destructive">
              {formError}
            </p>
          ) : null}
          {locked ? (
            <p className="text-sm text-muted-foreground">{copy.sell.soldLocked}</p>
          ) : (
            <div className="flex flex-col gap-3">
              <Button
                type="button"
                variant="outline"
                className="h-12 text-base"
                disabled={pending}
                onClick={() => void form.handleSubmit((data) => void save(data))()}
              >
                {copy.listingForm.saveDraft}
              </Button>
              <Button
                type="button"
                className="h-12 text-base"
                disabled={pending || !listingId}
                onClick={() => void publish()}
              >
                {copy.listingForm.publish}
              </Button>
            </div>
          )}
        </div>
      ) : null}
    </div>
  );
}
