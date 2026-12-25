/**
 * Server side of the static site on Cloudflare: the two forms and the sponsor ad counts.
 * Every page, photo and data file is a static asset and never reaches this code. Addresses without a
 * file do, and get the 404 page.
 */
import { POST as contact } from "@/app/api/contact/route";
import { POST as getListed } from "@/app/api/get-listed/route";
import { AD_PLACEMENTS, ROTATION } from "@/lib/advertisers";
import { edmontonDate } from "@/lib/openNow";

interface Statement { bind(...values: unknown[]): Statement; all<T>(): Promise<{ results: T[] }> }
interface Env {
  ASSETS: { fetch(req: Request): Promise<Response> };
  AD_DB: { prepare(sql: string): Statement; batch(list: Statement[]): Promise<unknown> };
  FORM_LIMIT: { limit(o: { key: string }): Promise<{ success: boolean }> };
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
  return Response.json({ from, to, timezone: "Edmonton (UTC-6)", totals, bySponsorPlacement, byDay, generatedAt: new Date().toISOString() });
}

/**
 * Runs a form handler from src/app/api. It reads the visitor's address from x-real-ip (Vercel's header)
 * for its own 5 per 10 minutes brake, which each Worker instance counts alone, so Cloudflare's shared
 * limit of 5 a minute goes first.
 */
const form = (handler: (req: Request) => Promise<Response>) => async (req: Request, env: Env) => {
  const ip = req.headers.get("cf-connecting-ip") ?? "unknown";
  const path = new URL(req.url).pathname;
  if (!(await env.FORM_LIMIT.limit({ key: `${path}:${ip}` })).success) {
    // Same answers as the get-listed route: a page for a plain form post, JSON for the script.
    if (/form-urlencoded|multipart/.test(req.headers.get("content-type") ?? "")) {
      return new Response(null, { status: 303, headers: { Location: "/get-listed/result?status=busy" } });
    }
    return Response.json({ error: "Too many messages. Please wait a few minutes and try again." }, { status: 429 });
  }
  const headers = new Headers(req.headers);
  headers.set("x-real-ip", ip);
  return handler(new Request(req, { headers }));
};

/** The page after a form sent without JavaScript. build.mjs makes one plain page per result. */
const RESULTS = new Set(["sent", "outside", "failed", "busy", "error"]);
async function formResult(req: Request, env: Env): Promise<Response> {
  const status = new URL(req.url).searchParams.get("status") ?? "";
  return env.ASSETS.fetch(new Request(new URL(`/get-listed/result/${RESULTS.has(status) ? status : "error"}`, req.url)));
}

const ROUTES: Record<string, { method: string; run: (req: Request, env: Env) => Promise<Response> }> = {
  "/api/contact": { method: "POST", run: form(contact) },
  "/api/get-listed": { method: "POST", run: form(getListed) },
  "/api/ad-event": { method: "POST", run: adEvent },
  "/api/ad-stats": { method: "GET", run: adStats },
};

export default {
  async fetch(req: Request, env: Env): Promise<Response> {
    const { pathname } = new URL(req.url);
    if (pathname === "/get-listed/result" && (req.method === "GET" || req.method === "HEAD")) return formResult(req, env);
    const route = ROUTES[pathname];
    if (!route) {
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
