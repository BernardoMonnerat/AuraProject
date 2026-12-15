import { createClientDoLogin } from "@/lib/supabase/server";
import { registrarAcesso } from "@/lib/acesso";
import { NEXT_COOKIE, safeNext } from "@/lib/auth";
import { faltaSegundoFator, TELA_SEGUNDO_FATOR } from "@/lib/segundo-fator";
import { hit } from "@/lib/ratelimit";
import { clientIp, isJson, jsonComLimite, sameOriginStrict } from "@/lib/security";
import { log } from "@/lib/log";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

/**
 * Entrar com o código do e-mail, digitado na mesma tela em que a pessoa pediu o acesso (não precisa abrir o link).
 * Só aceita pedido da própria Aura, com limite por IP e por e-mail; o Supabase também limita e vence o código.
 */
export async function POST(req: Request) {
  const resp = (b: unknown, status = 200, apagarNext = false) =>
    Response.json(b, {
      status,
      headers: { "Cache-Control": "no-store", ...(apagarNext ? { "Set-Cookie": `${NEXT_COOKIE}=; Path=/; Max-Age=0; SameSite=Lax` } : {}) },
    });
  if (!sameOriginStrict(req)) {
    log.security("login_codigo_cross_site", { origin: req.headers.get("origin") });
    return resp({ erro: "invalido" }, 403);
  }
  if (!isJson(req)) return resp({ erro: "invalido" }, 415);
  const { dados, grande } = await jsonComLimite(req, 2_000);
  if (grande) return resp({ erro: "invalido" }, 413);
  const b = (dados ?? {}) as { email?: unknown; codigo?: unknown; next?: unknown };
  const email = typeof b.email === "string" ? b.email.trim().toLowerCase().slice(0, 200) : "";
  const codigo = typeof b.codigo === "string" ? b.codigo.replace(/\D/g, "") : "";
  if (!EMAIL.test(email) || codigo.length < 6 || codigo.length > 10) return resp({ erro: "invalido" }, 400);
  if (!hit(`codigo-ip:${clientIp(req)}`, 20, 10 * 60_000).ok || !hit(`codigo-email:${email}`, 8, 10 * 60_000).ok) {
    log.security("login_codigo_limite", { ip: clientIp(req) });
    return resp({ erro: "muitas" }, 429);
  }
  try {
    const supabase = await createClientDoLogin();
    const { data, error } = await supabase.auth.verifyOtp({ email, token: codigo, type: "email" });
    if (error || !data.user) return resp({ erro: error?.status === 429 ? "muitas" : "invalido" }, error?.status === 429 ? 429 : 400);
    await registrarAcesso(req, data.user.id);
    const next = safeNext(typeof b.next === "string" ? b.next : null);
    return resp({ destino: faltaSegundoFator(data.user, data.session?.access_token) ? `${TELA_SEGUNDO_FATOR}?next=${encodeURIComponent(next)}` : next }, 200, true);
  } catch (err) {
    log.error("login_codigo_falhou", { err }); // nunca loga o corpo: tem o código
    return resp({ erro: "rede" }, 502);
  }
}
