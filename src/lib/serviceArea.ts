/**
 * Who can ask to be listed (Moe 2026-12-21): only businesses located in Edmonton and the
 * surrounding area. Used by the Get Listed form and by /api/get-listed, so both check the same way.
 * This replaces the Nov 22 rule about Canadian businesses that only ship to Edmonton.
 * Existing listings are not affected.
 *
 * Postal prefixes (first 3 characters) are from the Canada Post list of Alberta "T" codes
 * (Wikipedia "List of postal codes of Canada: T", checked 2026-12-21).
 * Rural T0 prefixes cover huge areas (T0C runs from Calmar to Westerose), so for those
 * only the full codes of nearby towns are accepted.
 */

export const OTHER_AREA = "Somewhere else";

/** Towns and areas shown in the City or town dropdown. */
export const SERVICE_AREA_CITIES = [
  "Edmonton",
  "Sherwood Park",
  "Strathcona County",
  "St. Albert",
  "Sturgeon County",
  "Spruce Grove",
  "Stony Plain",
  "Parkland County",
  "Acheson",
  "Leduc",
  "Nisku",
  "Leduc County",
  "Beaumont",
  "Fort Saskatchewan",
  "Devon",
  "Morinville",
  "Gibbons",
  "Bon Accord",
  "Legal",
  "Namao",
  "Calahoo",
  "Calmar",
  "New Sarepta",
  "Bruderheim",
] as const;

const PREFIXES = new Set([
  // Edmonton
  ..."ABCEGHJKLMNPRSTVWXYZ".split("").map((l) => `T5${l}`),
  ..."ABCEGHJKLMNPRSTVWXY".split("").map((l) => `T6${l}`),
  // Sherwood Park and Ardrossan
  "T8A", "T8B", "T8C", "T8E", "T8G", "T8H",
  "T8L", // Fort Saskatchewan
  "T8N", // St. Albert
  "T8T", // Sturgeon County
  "T8R", // Morinville
  "T7X", "T7Y", // Spruce Grove, Acheson, Parkland County
  "T7Z", // Stony Plain
  "T9E", // Leduc, Nisku, Edmonton International Airport
  "T9G", // Devon
  "T4X", // Beaumont
]);

/** Full rural codes for nearby towns only. */
const RURAL_CODES = new Set([
  "T0A0K0", // Bon Accord
  "T0A1N0", // Gibbons
  "T0A2N0", // Namao
  "T0G1L0", // Legal
  "T0G0J0", // Calahoo
  "T0C0V0", // Calmar
  "T0B3M0", // New Sarepta
  "T0B0S0", // Bruderheim
]);

export const OUTSIDE_AREA_MESSAGE =
  "Sorry, WhereToYEG only lists businesses located in Edmonton and the surrounding area, so we can't add this one.";

export const POSTAL_FORMAT_MESSAGE = "Please enter a full Canadian postal code, like T5J 0N3.";

/** Uppercase, no spaces or dashes. "t5j 0n3" and "T5J0N3" both become "T5J0N3". */
export function normalizePostal(raw: string): string {
  return String(raw ?? "").toUpperCase().replace(/[\s-]/g, "");
}

export function formatPostal(raw: string): string {
  const p = normalizePostal(raw);
  return p.length === 6 ? `${p.slice(0, 3)} ${p.slice(3)}` : p;
}

export function isPostalFormat(raw: string): boolean {
  return /^[A-Z]\d[A-Z]\d[A-Z]\d$/.test(normalizePostal(raw));
}

export function isAreaPostal(raw: string): boolean {
  const p = normalizePostal(raw);
  if (!isPostalFormat(p)) return false;
  return PREFIXES.has(p.slice(0, 3)) || RURAL_CODES.has(p);
}

export function isAreaCity(city: string): boolean {
  return (SERVICE_AREA_CITIES as readonly string[]).includes(String(city ?? "").trim());
}

export type AreaCheck = { ok: true } | { ok: false; reason: "outside" | "postal_format" };

/** City must be one of ours and the postal code must be in the area. */
export function checkServiceArea(city: string, postal: string): AreaCheck {
  if (!isAreaCity(city)) return { ok: false, reason: "outside" };
  const p = normalizePostal(postal);
  // A US ZIP code (5 or 9 digits) is a clear outside address.
  if (/^\d{5}(\d{4})?$/.test(p)) return { ok: false, reason: "outside" };
  if (!isPostalFormat(p)) return { ok: false, reason: "postal_format" };
  if (!isAreaPostal(p)) return { ok: false, reason: "outside" };
  return { ok: true };
}
