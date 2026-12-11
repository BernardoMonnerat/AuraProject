import { NextResponse, type NextRequest } from "next/server";
import type { EmailOtpType } from "@supabase/supabase-js";
import { createClient } from "@/lib/supabase/server";
import { NEXT_COOKIE, safeNext } from "@/lib/auth";
import { log } from "@/lib/log";
import { createAdminClient } from "@/lib/supabase/admin";
import { clientIp } from "@/lib/security";

/**
 * Auth callback for Google OAuth and email magic links.
 *
 * Handles three shapes of URL:
 *  1. ?token_hash=...&type=email   → magic link sent with the recommended email template (works on any device/browser)
 *  2. ?code=...                    → PKCE code (Google OAuth, or the default Supabase email template)
 *  3. ?error=...&error_code=...    → Supabase redirected an expired/invalid link here
 *
 * On failure it redirects to /login?error=<reason> so the form can explain what to do.
 */

const OTP_TYPES: EmailOtpType[] = ["email", "magiclink", "signup", "invite", "recovery", "email_change"];
/**
 * Public origin of this deployment. Vercel sets x-forwarded-host from the real request host; it is
 * still validated as a bare hostname so a malformed header can never turn into a redirect elsewhere.
 */
const HOSTNAME = /^[a-z0-9.-]+(?::\d{1,5})?$/i;
function baseUrl(request: NextRequest): string {
  const { origin } = new URL(request.url);
  if (process.env.NODE_ENV === "development") return origin;
  const forwardedHost = request.headers.get("x-forwarded-host")?.trim() ?? "";
  if (forwardedHost && HOSTNAME.test(forwardedHost)) return `https://${forwardedHost}`;
  return origin;
}

function reasonFor(message: string, supabaseCode?: string | null): string {
  const m = `${message} ${supabaseCode ?? ""}`.toLowerCase();
  if (m.includes("expired")) return "expired";
  if (m.includes("code verifier") || m.includes("pkce") || m.includes("code challenge")) return "browser";
  if (m.includes("invalid") || m.includes("not found") || m.includes("already been used")) return "invalid";
  return "auth";
}

/**
 * Marco Civil, art. 15: guarda IP, data e hora de cada entrada por 6 meses (tabela registros_acesso, só servidor).
 * Nunca impede o login: se a chave de serviço faltar ou a gravação falhar, só registra o erro.
 */
async function registrarAcesso(request: NextRequest, userId: string | undefined) {
  if (!userId) return;
  try {
    const admin = createAdminClient();
    if (!admin) return;
    const { error } = await admin.from("registros_acesso").insert({
      user_id: userId,
      ip: clientIp(request),
      navegador: request.headers.get("user-agent")?.slice(0, 300) ?? null,
    });
    if (error) log.error("registro_acesso_falhou", { message: error.message });
  } catch (err) {
    log.error("registro_acesso_falhou", { err });
  }
}

export async function GET(request: NextRequest) {
  const params = new URL(request.url).searchParams;
  const base = baseUrl(request);
  const next = safeNext(params.get("next") ?? request.cookies.get(NEXT_COOKIE)?.value);

  const redirectAndClear = (to: string) => {
    const res = NextResponse.redirect(to);
    res.cookies.set(NEXT_COOKIE, "", { maxAge: 0, path: "/" });
    return res;
  };
  const fail = (reason: string) => redirectAndClear(`${base}/login?error=${encodeURIComponent(reason)}`);
  const ok = () => redirectAndClear(`${base}${next}`);

  // Supabase forwards link errors (expired, already used) as query params.
  if (params.get("error") || params.get("error_code")) {
    return fail(reasonFor(params.get("error_description") ?? "", params.get("error_code")));
  }

  const tokenHash = params.get("token_hash");
  const type = params.get("type") as EmailOtpType | null;
  const code = params.get("code");

  try {
    const supabase = await createClient();

    if (tokenHash && type && OTP_TYPES.includes(type)) {
      const { data, error } = await supabase.auth.verifyOtp({ type, token_hash: tokenHash });
      if (error) return fail(reasonFor(error.message, (error as { code?: string }).code));
      await registrarAcesso(request, data.user?.id);
      return ok();
    }

    if (code) {
      const { data, error } = await supabase.auth.exchangeCodeForSession(code);
      if (error) return fail(reasonFor(error.message, (error as { code?: string }).code));
      await registrarAcesso(request, data.user?.id);
      return ok();
    }
  } catch (err) {
    log.error("auth_callback_failed", { err }); // never logs the URL: it can carry one-time tokens
    return fail("auth");
  }

  return fail("invalid");
}
