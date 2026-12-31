/**
 * Server side of the static site on Cloudflare: the two forms, the sponsor ad counts and the listing counts.
 * Every page, photo and data file is a static asset and never reaches this code. Addresses without a
 * file do, and get the 404 page.
 */
import { POST as contact } from "@/app/api/contact/route";
import { POST as getListed } from "@/app/api/get-listed/route";
import { AD_PLACEMENTS, ROTATION } from "@/lib/advertisers";
import { edmontonDate } from "@/lib/openNow";
import { addOne, fromOurPage, isListing, readCounts, readEvent, underDayCap } from "./listing-counts";
import { countFailedForms, useDb, type Db } from "./shims/failed-forms";
import { allowed, useLimiter, type Limiter } from "./shims/form-limit";

interface Env {
  ASSETS: { fetch(req: Request): Promise<Response> };
  AD_DB: Db;
  FORM_LIMIT: Limiter; // 5 a minute
  AD_LIMIT: Limiter; // 20 a minute
  AD_STATS_TOKEN?: string;
}

const SPONSORS = new Set<string>(ROTATION);
const PLACES = new Set<string>(AD_PLACEMENTS);
const BOT = /bot|crawl|spider|slurp|preview|headless|lighthouse|pingdom|monitor|facebookexternalhit|curl|wget|python|axios/i;
const DAY = /^\d{4}-\d{2}-\d{2}$/;

const empty = (status = 204, headers?: HeadersInit) => new Response(null, { status, headers });

/** Same rules as src/app/api/ad-event/route.ts, counted in D1. No IP, cookie or user agent is kept. */
async function adEvent(req: Request, env: Env): Promise<Response> {
  try {
    if (BOT.test(req.headers.get("user-agent") ?? "")) return empty();
    const body = (await req.json().catch(() => null)) as { type?: string; items?: unknown } | null;
    const type = body?.type === "click" || body?.type === "view" ? body.type : null;
    const items: unknown[] = Array.isArray(body?.items) ? body.items.slice(0, 20) : [];
    const pairs = new Map<string, [string, string]>();
    for (const it of items) {
      if (!Array.isArray(it) || it.length !== 2) continue;
      const [s, p] = it;
      if (typeof s === "string" && typeof p === "string" && SPONSORS.has(s) && PLACES.has(p)) pairs.set(`${s}_${p}`, [s, p]);
    }
    if (!type || !pairs.size || (type === "click" && pairs.size > 1)) return empty();
    // Per visitor and minute: 20 view requests (a page sends one or two) or 5 clicks. The address is not kept.
    const key = `ad-${type}:${req.headers.get("cf-connecting-ip") ?? "unknown"}`;
    if (!(await allowed(type === "click" ? env.FORM_LIMIT : env.AD_LIMIT, key))) return empty();
    const add = env.AD_DB.prepare(
      "INSERT INTO ad_counts (day, type, sponsor, placement, n) VALUES (?, ?, ?, ?, 1) ON CONFLICT DO UPDATE SET n = n + 1",
    );
    const day = edmontonDate();
    await env.AD_DB.batch([...pairs.values()].map(([s, p]) => add.bind(day, type, s, p)));
  } catch (err) {
    console.error("ad-event failed", err);
  }
  return empty();
}

async function authorized(req: Request, want = ""): Promise<boolean> {
  if (want.length < 24) return false;
  const auth = req.headers.get("authorization") ?? "";
  const hash = async (s: string) => new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s)));
  const [a, b] = await Promise.all([hash(auth.startsWith("Bearer ") ? auth.slice(7) : ""), hash(want)]);
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a[i] ^ b[i];
  return diff === 0;
}

type Counts = { views: number; clicks: number };
type Row = { day: string; type: "view" | "click"; sponsor: string; placement: string; n: number };

/** Same address, login and JSON as src/app/api/ad-stats/route.ts, so the daily report needs no change. */
async function adStats(req: Request, env: Env): Promise<Response> {
  if (!(await authorized(req, env.AD_STATS_TOKEN))) return Response.json({ error: "Unauthorized" }, { status: 401 });
  const q = new URL(req.url).searchParams;
  const day = q.get("day");
  const from = q.get("from") ?? day ?? edmontonDate();
  const to = q.get("to") ?? day ?? from;
  if (!DAY.test(from) || !DAY.test(to) || from > to) {
    return Response.json({ error: "Use day=YYYY-MM-DD or from=YYYY-MM-DD&to=YYYY-MM-DD" }, { status: 400 });
  }
  const { results } = await env.AD_DB.prepare(
    "SELECT day, type, sponsor, placement, n + imported AS n FROM ad_counts WHERE day BETWEEN ? AND ? ORDER BY day, sponsor, placement",
  ).bind(from, to).all<Row>();

  const totals: Record<string, Counts> = {};
  const bySponsorPlacement: Record<string, Record<string, Counts>> = {};
  const byDay: Record<string, Record<string, Counts>> = {};
  const zero = (): Counts => ({ views: 0, clicks: 0 });
  for (const r of results) {
    if (!SPONSORS.has(r.sponsor) || !PLACES.has(r.placement)) continue;
    const k = r.type === "click" ? "clicks" : "views";
    (totals[r.sponsor] ??= zero())[k] += r.n;
    ((bySponsorPlacement[r.sponsor] ??= {})[r.placement] ??= zero())[k] += r.n;
    ((byDay[r.day] ??= {})[r.sponsor] ??= zero())[k] += r.n;
  }
  return Response.json({ from, to, timezone: "Edmonton (UTC-6)", totals, bySponsorPlacement, byDay, failedForms: await countFailedForms(), generatedAt: new Date().toISOString() });
}

/** One listing opened, or its call, website or directions button tapped. The address only feeds the limit and is not kept. */
async function listingEvent(req: Request, env: Env): Promise<Response> {
  try {
    if (!fromOurPage(req) || BOT.test(req.headers.get("user-agent") ?? "")) return empty();
    const event = readEvent(await req.json().catch(() => null));
    if (!event) return empty();
    const ip = req.headers.get("cf-connecting-ip") ?? "unknown";
    if (!(await allowed(event.kind === "view" ? env.AD_LIMIT : env.FORM_LIMIT, `listing-${event.kind}:${ip}`))) return empty();
    const day = edmontonDate();
    if ((await isListing(event.slug, env.ASSETS, req.url)) && underDayCap(day, ip, event.slug, event.kind)) await addOne(env.AD_DB, day, event.slug, event.kind);
  } catch (err) {
    console.error("listing-event failed", err);
  }
  return empty();
}

/** Private, same login as /api/ad-stats. ?slug= gives one listing day by day, without it every listing's totals. */
async function listingStats(req: Request, env: Env): Promise<Response> {
  if (!(await authorized(req, env.AD_STATS_TOKEN))) return Response.json({ error: "Unauthorized" }, { status: 401 });
  const q = new URL(req.url).searchParams;
  const from = q.get("from") ?? edmontonDate();
  const to = q.get("to") ?? edmontonDate();
  if (!DAY.test(from) || !DAY.test(to) || from > to) {
    return Response.json({ error: "Use from=YYYY-MM-DD&to=YYYY-MM-DD" }, { status: 400 });
  }
  const rows = await readCounts(env.AD_DB, from, to, q.get("slug") ?? undefined);
  return Response.json({ from, to, timezone: "Edmonton (UTC-6)", rows });
}

/** The page after a form sent without JavaScript. build.mjs makes one plain page per result. */
const RESULTS = new Set(["sent", "outside", "failed", "busy", "error"]);
async function formResult(req: Request, env: Env): Promise<Response> {
  const status = new URL(req.url).searchParams.get("status") ?? "";
  return env.ASSETS.fetch(new Request(new URL(`/get-listed/result/${RESULTS.has(status) ? status : "error"}`, req.url)));
}

/** Links to the photo resizer the site had on Vercel (/_next/image?url=/photos/a.jpg&w=640) go to the photo itself. */
function oldImage(url: URL): Response | null {
  const file = url.searchParams.get("url") ?? "";
  if (url.pathname !== "/_next/image" || !/^\/(photos|logos)\/[\w.\/-]+$/.test(file) || file.includes("..")) return null;
  return new Response(null, { status: 308, headers: { Location: file, "Cache-Control": "public, max-age=86400" } });
}

const ROUTES: Record<string, { method: string; run: (req: Request, env: Env) => Promise<Response> }> = {
  "/api/contact": { method: "POST", run: contact },
  "/api/get-listed": { method: "POST", run: getListed },
  "/api/ad-event": { method: "POST", run: adEvent },
  "/api/ad-stats": { method: "GET", run: adStats },
  "/api/listing-event": { method: "POST", run: listingEvent },
  "/api/listing-stats": { method: "GET", run: listingStats },
};

export default {
  async fetch(req: Request, env: Env): Promise<Response> {
    useDb(env.AD_DB);
    useLimiter(env.FORM_LIMIT);
    const url = new URL(req.url);
    const { pathname } = url;
    if (pathname === "/get-listed/result" && (req.method === "GET" || req.method === "HEAD")) return formResult(req, env);
    const route = ROUTES[pathname];
    if (!route) {
      const image = oldImage(url);
      if (image) return image;
      const page = await env.ASSETS.fetch(new Request(new URL("/404", req.url)));
      return new Response(req.method === "HEAD" ? null : page.body, { status: 404, headers: page.headers });
    }
    const out = req.method === route.method ? await route.run(req, env) : empty(405, { Allow: route.method });
    const res = new Response(out.body, out);
    res.headers.set("Cache-Control", "no-store");
    res.headers.set("X-Robots-Tag", "noindex");
    // public/_headers only covers static files.
    res.headers.set("X-Content-Type-Options", "nosniff");
    res.headers.set("X-Frame-Options", "SAMEORIGIN");
    res.headers.set("Referrer-Policy", "strict-origin-when-cross-origin");
    res.headers.set("Permissions-Policy", "camera=(), microphone=(), payment=(), usb=()");
    res.headers.set("Strict-Transport-Security", "max-age=63072000");
    return res;
  },
};
