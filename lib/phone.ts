/** Indian mobile: 10 digits starting 6–9, optional +91, 91, or leading 0. */
const INDIAN_MOBILE = /^(?:\+91|91|0)?[6-9]\d{9}$/;

/** Returns the 10-digit local number, or null when the input is not an Indian mobile. */
export function normalizeIndianMobile(input: string): string | null {
  const compact = input.replace(/[\s-]/g, "");

  if (!INDIAN_MOBILE.test(compact)) {
    return null;
  }

  const digits = compact.replace(/^\+/, "");
  const local = digits.length > 10 ? digits.slice(-10) : digits.replace(/^0/, "");

  return /^[6-9]\d{9}$/.test(local) ? local : null;
}
