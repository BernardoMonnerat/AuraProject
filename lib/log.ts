/**
 * Server-side logging with secret redaction. Never import from client components.
 * Server logs may carry technical detail (codes, statuses, ids), never keys, tokens or cookies.
 */
import "server-only";

const PATTERNS: [RegExp, string][] = [
  [/sk-or-[A-Za-z0-9_-]{6,}/g, "sk-or-[redacted]"],                       // OpenRouter keys
  [/Bearer\s+[A-Za-z0-9._~+/=-]{10,}/gi, "Bearer [redacted]"],             // any bearer token
  [/eyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}/g, "[jwt-redacted]"], // JWTs (Supabase anon/service/access)
  [/(token_hash|access_token|refresh_token|code|token)=([^&\s"']+)/gi, "$1=[redacted]"], // auth params in URLs
  [/(sb-[a-z0-9-]+-auth-token[^=]*=)[^;\s]+/gi, "$1[redacted]"],           // Supabase auth cookies
  [/(SUPABASE_SERVICE_ROLE_KEY|OPENROUTER_API_KEY|NEXT_PUBLIC_SUPABASE_ANON_KEY)\s*[=:]\s*\S+/g, "$1=[redacted]"],
];

/** Removes anything that looks like a credential from a string. */
export function redact(input: unknown): string {
  let s: string;
  if (typeof input === "string") s = input;
  else if (input instanceof Error) s = `${input.name}: ${input.message}`;
  else {
    try {
      // Um Error dentro do objeto vira {} no JSON: escreve o nome e a mensagem.
      s = JSON.stringify(input, (_k, v) => (v instanceof Error ? `${v.name}: ${v.message}` : v));
    } catch {
      s = String(input);
    }
  }
  for (const [re, rep] of PATTERNS) s = s.replace(re, rep);
  return s.length > 2000 ? s.slice(0, 2000) + "…[truncated]" : s;
}

type Fields = Record<string, unknown>;

function line(level: string, event: string, fields?: Fields) {
  const base = `[aura][${level}] ${event}`;
  return fields ? `${base} ${redact(fields)}` : base;
}

export const log = {
  /** Routine events worth keeping (rate limits, fallbacks). */
  info(event: string, fields?: Fields) {
    console.log(line("info", event, fields));
  },
  warn(event: string, fields?: Fields) {
    console.warn(line("warn", event, fields));
  },
  error(event: string, fields?: Fields) {
    console.error(line("error", event, fields));
  },
  /** Operator problems that need a human: bad key, no credits, missing config. Filter Vercel logs by "[aura][ALERT]". */
  alert(event: string, fields?: Fields) {
    console.error(line("ALERT", event, fields));
  },
  /** Abuse signals: repeated 401/403/429, origin mismatches, honeypot hits. */
  security(event: string, fields?: Fields) {
    console.warn(line("security", event, fields));
  },
};
