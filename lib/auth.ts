/** Shared between the login form (client) and the auth callback (server). No secrets here. */

/** Cookie set before sending a magic link; the callback reads it to know where to send the user. */
export const NEXT_COOKIE = "aura_next";

/** Only allow same-site relative paths as post-login destinations (no open redirects). */
export function safeNext(value: string | null | undefined): string {
  if (!value) return "/app";
  const v = value.trim();
  if (!v.startsWith("/") || v.startsWith("//") || v.includes("://") || v.includes("\\")) return "/app";
  return v;
}

/** Reasons the callback can put in /login?error=<reason>, with what the person should do. */
export const LOGIN_ERROR_MESSAGES: Record<string, string> = {
  expired: "This link has expired. Request a new one below.",
  invalid: "This link is no longer valid — links work once. Request a new one below.",
  browser: "Open the link in the same browser you used to request it, or request a new link here.",
  auth: "Sign-in didn't complete. Please try again.",
  config: "Sign-in is unavailable right now. Please try again later.",
  unavailable: "Sign-in is unavailable right now. Please try again in a few minutes.",
};

/** Turns raw Supabase auth messages into plain language. */
export function friendlyAuthMessage(raw: string): string {
  const m = raw.toLowerCase();
  if (/only request this after|rate limit|too many/.test(m)) return "Too many attempts. Please wait a minute and try again.";
  if (/signups not allowed|signup is disabled/.test(m)) return "Sign-ups are closed right now.";
  if (/unsupported provider|provider is not enabled/.test(m)) return "Google sign-in is not enabled yet. Use email instead.";
  if (/invalid email|unable to validate email/.test(m)) return "That email address doesn't look right.";
  if (/network|fetch|failed to/.test(m)) return "Could not reach the sign-in service. Check your connection and try again.";
  return "Could not send the sign-in link. Check the email address and try again.";
}
