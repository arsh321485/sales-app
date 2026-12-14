/** Shared Google qualification / quote form used across the platform. */
export const QUALIFICATION_FORM_URL =
  "https://docs.google.com/forms/d/e/1FAIpQLSfCXFmQU7b7GBl2o6MMqDJDrqdwQ3595IFNiNQ1lTziVrIaTg/viewform";

export const QUALIFICATION_FORM_EMBED_URL = `${QUALIFICATION_FORM_URL}?embedded=true`;

export function qualificationFormForProduct(productLabel?: string | null) {
  if (!productLabel?.trim()) return QUALIFICATION_FORM_URL;
  const u = new URL(QUALIFICATION_FORM_URL);
  // Google Forms ignores unknown params; keep product in hash for our UI deep links.
  u.hash = `product=${encodeURIComponent(productLabel.trim())}`;
  return u.toString();
}
