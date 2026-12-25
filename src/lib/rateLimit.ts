// Small in-memory rate limit for the contact and get-listed forms.
// Each server instance keeps its own counts, so this is a best-effort brake on
// bursts and bots, not a hard global limit. No IPs are stored beyond the window.

type Hit = { count: number; resetAt: number };
const buckets = new Map<string, Hit>();

export function clientIp(req: Request): string {
  // Vercel sets x-real-ip and puts the client first in x-forwarded-for.
  const real = req.headers.get("x-real-ip")?.trim();
  if (real) return real;
  const fwd = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim();
  return fwd || "unknown";
}

/** Returns true when this key is over `max` hits inside `windowMs`. */
export function isRateLimited(key: string, max = 5, windowMs = 10 * 60 * 1000): boolean {
  const now = Date.now();
  if (buckets.size > 5000) {
    for (const [k, v] of buckets) if (v.resetAt <= now) buckets.delete(k);
  }
  const hit = buckets.get(key);
  if (!hit || hit.resetAt <= now) {
    buckets.set(key, { count: 1, resetAt: now + windowMs });
    return false;
  }
  hit.count += 1;
  return hit.count > max;
}

/** Asked once a submission has passed every check, so typing mistakes never use up a visitor's tries. */
export async function overFormLimit(form: string, req: Request): Promise<boolean> {
  return isRateLimited(`${form}:${clientIp(req)}`);
}
