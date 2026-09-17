/** Request-level guards shared by the API routes. Server only. */
import "server-only";
import { siteUrlFromEnv } from "./env";

/** Best-effort client IP behind Vercel's proxy. Only used for rate limiting and logs, never for authorization. */
export function clientIp(req: Request): string {
  const h = req.headers;
  const candidates = [h.get("x-vercel-forwarded-for"), h.get("x-real-ip"), h.get("x-forwarded-for")];
  for (const c of candidates) {
    const first = c?.split(",")[0]?.trim();
    if (first) return first.slice(0, 64);
  }
  return "unknown";
}

/** Origins allowed to call mutating endpoints from a browser. */
export function allowedOrigins(): Set<string> {
  const set = new Set<string>([siteUrlFromEnv()]);
  if (process.env.NODE_ENV !== "production") set.add("http://localhost:3000");
  if (process.env.VERCEL_URL) set.add(`https://${process.env.VERCEL_URL}`);
  if (process.env.VERCEL_BRANCH_URL) set.add(`https://${process.env.VERCEL_BRANCH_URL}`);
  return set;
}

/**
 * CSRF defense in depth for cookie-authenticated mutations.
 * Supabase cookies are SameSite=Lax (cross-site POSTs don't carry them); this adds an explicit
 * Origin check for browsers that do send one. Requests without an Origin header (non-browser
 * clients, some same-origin cases) fall through to the session check.
 */
export function sameOrigin(req: Request): boolean {
  const origin = req.headers.get("origin");
  if (!origin) return true;
  if (allowedOrigins().has(origin)) return true;
  // The request's own host is always acceptable (covers preview deployments not listed in env).
  const host = req.headers.get("x-forwarded-host") ?? req.headers.get("host");
  try {
    return Boolean(host) && new URL(origin).host === host;
  } catch {
    return false;
  }
}

/** JSON only: blocks form-encoded and text/plain bodies that a cross-site <form> could send. */
export function isJson(req: Request): boolean {
  const ct = req.headers.get("content-type") ?? "";
  return ct.toLowerCase().startsWith("application/json");
}

/** Cheap size guard before parsing a body. Returns true when the declared size exceeds `maxBytes`. */
export function bodyTooLarge(req: Request, maxBytes: number): boolean {
  const len = Number(req.headers.get("content-length") ?? "0");
  return Number.isFinite(len) && len > maxBytes;
}
