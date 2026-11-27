import { PRODUCT } from "@/lib/config";
import { conditions, listingCategories } from "@/lib/listing-form";

export const browsePageSize = 24;

export type BrowseSort = "newest" | "price_asc" | "price_desc";

export type BrowseFilters = {
  q: string;
  city: string;
  category: string;
  size: string;
  condition: string;
  minRupees: string;
  maxRupees: string;
  sort: BrowseSort;
  page: number;
};

type SearchParams = Record<string, string | string[] | undefined>;

function first(value: string | string[] | undefined) {
  return (Array.isArray(value) ? value[0] : value)?.trim() ?? "";
}

export function parseBrowseFilters(raw: SearchParams): BrowseFilters {
  const category = first(raw.category);
  const condition = first(raw.condition);
  const city = first(raw.city);
  const sort = first(raw.sort);
  const page = Number(first(raw.page));

  return {
    q: first(raw.q).slice(0, 80),
    city: (PRODUCT.launchCities as readonly string[]).includes(city)
      ? city
      : PRODUCT.defaultCity,
    category: (listingCategories as readonly string[]).includes(category)
      ? category
      : "",
    size: first(raw.size).slice(0, 20),
    condition: (conditions as readonly string[]).includes(condition)
      ? condition
      : "",
    minRupees: wholeRupees(first(raw.min)),
    maxRupees: wholeRupees(first(raw.max)),
    sort: sort === "price_asc" || sort === "price_desc" ? sort : "newest",
    page: Number.isInteger(page) && page > 0 ? page : 1,
  };
}

function wholeRupees(value: string) {
  return /^\d+$/.test(value) && Number(value) <= 500000 ? value : "";
}

export function browseHref(
  filters: BrowseFilters,
  overrides: Partial<BrowseFilters> = {},
) {
  const next = { ...filters, ...overrides };
  const params = new URLSearchParams();

  if (next.q) params.set("q", next.q);
  if (next.city && next.city !== PRODUCT.defaultCity) params.set("city", next.city);
  if (next.category) params.set("category", next.category);
  if (next.size) params.set("size", next.size);
  if (next.condition) params.set("condition", next.condition);
  if (next.minRupees) params.set("min", next.minRupees);
  if (next.maxRupees) params.set("max", next.maxRupees);
  if (next.sort !== "newest") params.set("sort", next.sort);
  if (next.page > 1) params.set("page", String(next.page));

  const query = params.toString();
  return query ? `/browse?${query}` : "/browse";
}
