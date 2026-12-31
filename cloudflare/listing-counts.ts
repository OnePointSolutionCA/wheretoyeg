/**
 * How often each listing is opened, and its call, website and directions buttons tapped.
 * Kept: one total per Edmonton day, listing and kind. Never the visitor's address, a cookie, an id or the time.
 */
import type { Db } from "./shims/failed-forms";

export const KINDS = ["view", "call", "website", "directions"] as const;
export type Kind = (typeof KINDS)[number];
const SLUG = /^[a-z0-9][a-z0-9-]{0,119}$/i;

/** The listing and kind in a request body, or null when anything is off. */
export function readEvent(body: unknown): { slug: string; kind: Kind } | null {
  const { slug, kind } = (body ?? {}) as { slug?: unknown; kind?: unknown };
  if (typeof slug !== "string" || !SLUG.test(slug)) return null;
  return KINDS.includes(kind as Kind) ? { slug, kind: kind as Kind } : null;
}

/** Only our own pages may count: a browser always names the page's site on a POST. */
export function fromOurPage(req: Request): boolean {
  return req.headers.get("origin") === new URL(req.url).origin;
}

let slugs: Set<string> | undefined;
/** The listings on the site (listing-slugs.txt, made by build.mjs), read once per running Worker. */
export async function isListing(slug: string, assets: { fetch(req: Request): Promise<Response> }, base: string): Promise<boolean> {
  if (!slugs) {
    const r = await assets.fetch(new Request(new URL("/listing-slugs.txt", base)));
    if (!r.ok) throw new Error(`listing-slugs.txt ${r.status}`);
    slugs = new Set((await r.text()).split("\n"));
  }
  return slugs.has(slug);
}

/** One visitor address adds at most this many of one kind to one listing in a day (a home or an office can share an address). */
const DAY_CAP = 5;
let capDay = "";
const seen = new Map<string, number>();
/**
 * Keeps one address from pushing a listing's numbers up. Only in the memory of the running Worker: never written
 * anywhere, and gone at the end of the day at the latest. Each Worker counts for itself, so totals stay approximate.
 */
export function underDayCap(day: string, ip: string, slug: string, kind: Kind): boolean {
  if (day !== capDay || seen.size > 50_000) { seen.clear(); capDay = day; }
  const key = `${ip}|${slug}|${kind}`;
  const n = seen.get(key) ?? 0;
  if (n >= DAY_CAP) return false;
  seen.set(key, n + 1);
  return true;
}

export const addOne = (db: Db, day: string, slug: string, kind: Kind) =>
  db.batch([
    db.prepare("INSERT INTO listing_counts (slug, day, kind, n) VALUES (?, ?, ?, 1) ON CONFLICT DO UPDATE SET n = n + 1").bind(slug, day, kind),
  ]);

export type ListingRow = { slug: string; day: string; kind: Kind; n: number };

/** Daily rows for one listing, or period totals (day = "") for every listing. */
export async function readCounts(db: Db, from: string, to: string, slug?: string): Promise<ListingRow[]> {
  const q = slug
    ? db.prepare("SELECT slug, day, kind, n FROM listing_counts WHERE slug = ? AND day BETWEEN ? AND ? ORDER BY day, kind").bind(slug, from, to)
    : db.prepare("SELECT slug, '' AS day, kind, SUM(n) AS n FROM listing_counts WHERE day BETWEEN ? AND ? GROUP BY slug, kind ORDER BY slug, kind").bind(from, to);
  return (await q.all<ListingRow>()).results;
}
