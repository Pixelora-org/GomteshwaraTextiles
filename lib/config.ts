/**
 * The only place the product name and launch settings live.
 * Import PRODUCT.name in UI. Do not hardcode the brand string in pages.
 */

export const PRODUCT = {
  name: "ReWear",
  tagline: "Buy and sell pre-loved clothes, prepaid and local.",
  legalEntityHint: "A Pixelora product",
  country: "IN",
  currency: "INR",
  currencyMinorUnit: "paise",
  defaultLocale: "en-IN",
  futureLocales: ["hi-IN"],
  defaultCity: "Bengaluru",
  launchCities: ["Bengaluru"],
  supportEmail: "support@example.com",
  prepaidOnly: true,
  allowCod: false,
} as const;

export type LaunchCity = (typeof PRODUCT.launchCities)[number];

/** Integer paise to rupees. 100 paise = ₹1. */
export function paiseToRupees(paise: number): number {
  return paise / 100;
}

/** Format integer paise as Indian rupees, for example ₹1,250. */
export function formatInr(paise: number): string {
  const rupees = paiseToRupees(paise);
  const hasFraction = paise % 100 !== 0;

  return new Intl.NumberFormat(PRODUCT.defaultLocale, {
    style: "currency",
    currency: PRODUCT.currency,
    minimumFractionDigits: hasFraction ? 2 : 0,
    maximumFractionDigits: hasFraction ? 2 : 0,
  }).format(rupees);
}
