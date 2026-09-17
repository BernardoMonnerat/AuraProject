/**
 * Server-side environment validation. Import only from server code.
 * Fails safely: a missing required variable produces one clear log line and a typed error,
 * never a stack trace to the user and never a crash at build time (validation is lazy).
 */
import "server-only";

export class EnvError extends Error {
  constructor(public missing: string[]) {
    super(`Missing required environment variables: ${missing.join(", ")}`);
    this.name = "EnvError";
  }
}

export interface ServerEnv {
  supabaseUrl: string;
  supabaseAnonKey: string;
  /** Null when not configured: the chat reports "not_configured"; the rest of the app keeps working. */
  openRouterApiKey: string | null;
  /** Optional: only needed for account deletion and the server-side request ledger. */
  supabaseServiceRoleKey: string | null;
  siteUrl: string;
  isProd: boolean;
}

let cached: ServerEnv | null = null;
let warned = false;

function clean(v: string | undefined): string {
  return (v ?? "").trim();
}

/** https, or plain http only for a local Supabase (localhost / 127.0.0.1). */
function isHttpsUrl(v: string): boolean {
  try {
    const u = new URL(v);
    if (u.protocol === "https:") return true;
    return u.protocol === "http:" && (u.hostname === "localhost" || u.hostname === "127.0.0.1");
  } catch {
    return false;
  }
}

/** Validates and returns the server environment. Throws EnvError listing what is missing. */
export function serverEnv(): ServerEnv {
  if (cached) return cached;
  const supabaseUrl = clean(process.env.NEXT_PUBLIC_SUPABASE_URL);
  const supabaseAnonKey = clean(process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY);
  const openRouterApiKey = clean(process.env.OPENROUTER_API_KEY) || null;
  const supabaseServiceRoleKey = clean(process.env.SUPABASE_SERVICE_ROLE_KEY) || null;

  // Supabase is required everywhere (auth, pages). OpenRouter is checked where it is used, so a missing
  // model key degrades the chat only, never sign-in.
  const missing: string[] = [];
  if (!isHttpsUrl(supabaseUrl)) missing.push("NEXT_PUBLIC_SUPABASE_URL");
  if (!supabaseAnonKey) missing.push("NEXT_PUBLIC_SUPABASE_ANON_KEY");
  if (missing.length) throw new EnvError(missing);

  const isProd = process.env.NODE_ENV === "production";
  if (!warned) {
    warned = true;
    if (!openRouterApiKey) console.error("[aura][ALERT] OPENROUTER_API_KEY is not set: the chat cannot answer until it is.");
    if (isProd && !supabaseServiceRoleKey)
      console.warn("[aura][security] SUPABASE_SERVICE_ROLE_KEY is not set: account deletion is disabled and the request ledger runs in degraded mode (see SECURITY-CHECKLIST.md).");
  }

  cached = {
    supabaseUrl,
    supabaseAnonKey,
    openRouterApiKey,
    supabaseServiceRoleKey,
    siteUrl: siteUrlFromEnv(),
    isProd,
  };
  return cached;
}

/** Public site origin, normalized (no trailing slash). Falls back to the Vercel production URL, then localhost. */
export function siteUrlFromEnv(): string {
  const raw =
    clean(process.env.NEXT_PUBLIC_SITE_URL) ||
    (process.env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}` : "");
  if (raw) {
    try {
      return new URL(/^https?:\/\//i.test(raw) ? raw : `https://${raw}`).origin;
    } catch {
      /* fall through */
    }
  }
  return "http://localhost:3000";
}
