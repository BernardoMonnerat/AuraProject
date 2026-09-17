/**
 * In-memory sliding-window rate limiter (per server instance).
 *
 * Honest scope: on Vercel each warm instance keeps its own counters, so this is burst protection,
 * not a global limit. The durable limits live in the database (per-minute, in-flight, daily) and
 * at the edge (Vercel WAF rate limiting — see SECURITY-CHECKLIST.md). Defense in depth, three layers.
 */
import "server-only";

interface Bucket {
  hits: number[];
}

const buckets = new Map<string, Bucket>();
const MAX_KEYS = 20_000;
let lastSweep = Date.now();

function sweep(now: number) {
  if (now - lastSweep < 60_000 && buckets.size < MAX_KEYS) return;
  lastSweep = now;
  for (const [key, b] of buckets) {
    b.hits = b.hits.filter((t) => now - t < 3_600_000);
    if (b.hits.length === 0) buckets.delete(key);
  }
  if (buckets.size >= MAX_KEYS) buckets.clear(); // memory guard; limits reset, never blocks
}

export interface LimitResult {
  ok: boolean;
  remaining: number;
  retryAfterSec: number;
}

/** Records one hit for `key` and tells whether it is within `limit` per `windowMs`. */
export function hit(key: string, limit: number, windowMs: number): LimitResult {
  const now = Date.now();
  sweep(now);
  const b = buckets.get(key) ?? { hits: [] };
  b.hits = b.hits.filter((t) => now - t < windowMs);
  if (b.hits.length >= limit) {
    const retryAfterSec = Math.max(1, Math.ceil((b.hits[0] + windowMs - now) / 1000));
    buckets.set(key, b);
    return { ok: false, remaining: 0, retryAfterSec };
  }
  b.hits.push(now);
  buckets.set(key, b);
  return { ok: true, remaining: limit - b.hits.length, retryAfterSec: 0 };
}
