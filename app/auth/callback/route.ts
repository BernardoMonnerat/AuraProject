import { NextResponse, type NextRequest } from "next/server";
import type { EmailOtpType } from "@supabase/supabase-js";
import { createClient } from "@/lib/supabase/server";
import { NEXT_COOKIE, safeNext } from "@/lib/auth";
import { log } from "@/lib/log";
import { createAdminClient } from "@/lib/supabase/admin";
import { clientIp, lerCorpo, sameOriginStrict } from "@/lib/security";
import { simulacaoLocal } from "@/lib/simulacao";

/**
 * Auth callback for Google OAuth and email magic links.
 *
 * Handles three shapes of URL:
 *  1. ?token_hash=...&type=email   → magic link sent with the recommended email template (works on any device/browser).
 *                                    The GET does NOT sign in: it shows /login/confirmar, whose button POSTs here.
 *                                    (Login CSRF: an attacker could send the victim a link from the attacker's OWN
 *                                    inbox; a GET that signs in right away would silently swap the victim's session.)
 *  2. ?code=...                    → PKCE code (Google OAuth, or the default Supabase email template). The PKCE
 *                                    verifier lives in the browser that started the sign-in, so it can't be forced.
 *  3. ?error=...&error_code=...    → Supabase redirected an expired/invalid link here
 *
 * POST (form from /login/confirmar, same origin only) → verifies the token_hash and signs in.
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
  // Simulação local (next start em http, fora da Vercel): a origem real, sem forçar https (lib/simulacao.ts).
  if (process.env.NODE_ENV === "development" || simulacaoLocal()) return origin;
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

  // Link mágico: só mostra a confirmação. Nada é verificado aqui (nem gasta o link: leitores de e-mail que abrem
  // links sozinhos para checar vírus também deixam de queimar o acesso).
  if (tokenHash && type && OTP_TYPES.includes(type)) {
    const destino = new URL(`${base}/login/confirmar`);
    destino.searchParams.set("token_hash", tokenHash);
    destino.searchParams.set("type", type);
    destino.searchParams.set("next", next);
    const res = NextResponse.redirect(destino.toString(), 303);
    res.headers.set("Referrer-Policy", "no-referrer");
    res.headers.set("Cache-Control", "no-store");
    return res;
  }

  try {
    const supabase = await createClient();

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

/** Conclui o link mágico depois do clique em /login/confirmar. Só aceita o formulário da própria Aura. */
export async function POST(request: NextRequest) {
  const base = baseUrl(request);
  const redirectAndClear = (to: string) => {
    const res = NextResponse.redirect(to, 303); // 303: o navegador segue com GET
    res.cookies.set(NEXT_COOKIE, "", { maxAge: 0, path: "/" });
    res.headers.set("Cache-Control", "no-store");
    return res;
  };
  const fail = (reason: string) => redirectAndClear(`${base}/login?error=${encodeURIComponent(reason)}`);

  // Outro site não pode enviar este formulário pela pessoa (seria o mesmo ataque, só que por POST).
  if (!sameOriginStrict(request)) {
    log.security("login_confirm_cross_site", { origin: request.headers.get("origin"), site: request.headers.get("sec-fetch-site") });
    return fail("invalid");
  }
  const ct = (request.headers.get("content-type") ?? "").toLowerCase();
  if (!ct.startsWith("application/x-www-form-urlencoded")) return fail("invalid");
  const corpo = await lerCorpo(request, 4_096);
  if (!corpo) return fail("invalid");
  const form = new URLSearchParams(new TextDecoder().decode(corpo));
  const tokenHash = form.get("token_hash") ?? "";
  const type = form.get("type") as EmailOtpType | null;
  const next = safeNext(form.get("next"));
  if (!tokenHash || tokenHash.length > 512 || !type || !OTP_TYPES.includes(type)) return fail("invalid");

  try {
    const supabase = await createClient();
    const { data, error } = await supabase.auth.verifyOtp({ type, token_hash: tokenHash });
    if (error) return fail(reasonFor(error.message, (error as { code?: string }).code));
    await registrarAcesso(request, data.user?.id);
    return redirectAndClear(`${base}${next}`);
  } catch (err) {
    log.error("auth_confirm_failed", { err }); // nunca loga o corpo: tem o token do link
    return fail("auth");
  }
}
