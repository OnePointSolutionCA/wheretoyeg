import missing from "./thumbs-missing.json";

/** Webp copies of our photos on Cloudflare Pages (free), so pages make no /_next/image requests on Vercel. */
export const THUMB_HOST = "https://wheretoyeg-thumbs.pages.dev";
export const PHOTO_HOST = "https://wheretoyeg-photos.pages.dev";
const FOLDERS: [string, string][] = [
  ["/photos/_areas/", "_areas/"],
  ["/photos/_stock/", "_stock/"],
  ["/photos/", ""],
  ["/images/businesses/", ""],
  ["/logos/", "_logos/"],
  ["/ads/", "_ads/"],
];
const MISSING = new Set<string>(missing);

/** 256, 640 and 1200 px copies of a photo path, or null when there is none yet (new or changed photo: scripts/thumbs/README.md). */
export function thumbUrls(src: string): { t256: string; t640: string; t1200: string } | null {
  if (MISSING.has(src)) return null;
  for (const [from, to] of FOLDERS) {
    if (!src.startsWith(from)) continue;
    const file = src.slice(from.length);
    if (file.includes("/")) return null;
    const name = to + encodeURIComponent(file.replace(/\.[a-z0-9]+$/i, "")) + ".webp";
    return { t256: `${THUMB_HOST}/t256/${name}`, t640: `${THUMB_HOST}/t640/${name}`, t1200: `${PHOTO_HOST}/t1200/${name}` };
  }
  return null;
}
