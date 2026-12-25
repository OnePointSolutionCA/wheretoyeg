// Replaces src/lib/rateLimit.ts inside the Worker: Cloudflare's shared limit first (5 a minute per visitor
// and form, one count per Cloudflare location), then the same 5 per 10 minutes each instance keeps on its own.
import { isRateLimited } from "../../src/lib/rateLimit";

export type Limiter = { limit(o: { key: string }): Promise<{ success: boolean }> };
let shared: Limiter | undefined;
export const useLimiter = (l: Limiter) => { shared = l; };

/** A limiter that fails never blocks a real visitor. */
export async function allowed(limiter: Limiter | undefined, key: string): Promise<boolean> {
  try {
    return limiter ? (await limiter.limit({ key })).success : true;
  } catch (err) {
    console.error("rate limit failed", err);
    return true;
  }
}

export async function overFormLimit(form: string, req: Request): Promise<boolean> {
  const key = `${form}:${req.headers.get("cf-connecting-ip") ?? "unknown"}`;
  return !(await allowed(shared, key)) || isRateLimited(key);
}
