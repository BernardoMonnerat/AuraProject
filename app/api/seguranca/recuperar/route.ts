import { createClientDoLogin } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { temSegundoFator } from "@/lib/segundo-fator";
import { limparCodigo, resumoCodigo } from "@/lib/recuperacao";
import { hit } from "@/lib/ratelimit";
import { clientIp, isJson, jsonComLimite, sameOriginStrict } from "@/lib/security";
import { log } from "@/lib/log";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * Perdeu o celular: já entrou com e-mail ou Google e usa um código de recuperação no lugar do app.
 * O código vale uma vez e desliga a segunda etapa, para a pessoa cadastrar o aparelho novo.
 */
export async function POST(req: Request) {
  const resp = (b: unknown, status = 200) => Response.json(b, { status, headers: { "Cache-Control": "no-store" } });
  if (!sameOriginStrict(req)) return resp({ erro: "origem" }, 403);
  if (!isJson(req)) return resp({ erro: "invalido" }, 415);
  const { dados } = await jsonComLimite(req, 1_000);
  const codigo = limparCodigo(String((dados as { codigo?: unknown } | null)?.codigo ?? "").slice(0, 60));

  const supabase = await createClientDoLogin(); // a sessão ainda está sem a segunda etapa, de propósito
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return resp({ erro: "entrar" }, 401);
  if (!temSegundoFator(user)) return resp({ ok: true });
  if (!hit(`recuperar:${user.id}`, 6, 30 * 60_000).ok) return resp({ erro: "muitas" }, 429);
  if (codigo.length !== 16) return resp({ erro: "invalido" }, 400);
  const admin = createAdminClient();
  if (!admin) return resp({ erro: "indisponivel" }, 503);

  const resumo = resumoCodigo(user.id, codigo);
  const { data: valeu, error } = await admin.rpc("usar_codigo_recuperacao", { p_user: user.id, p_resumo: resumo });
  if (error) {
    log.error("recuperacao_falhou", { err: error });
    return resp({ erro: "indisponivel" }, 500);
  }
  if (!valeu) {
    log.security("recuperacao_codigo_errado", { user: user.id, ip: clientIp(req) });
    return resp({ erro: "invalido" }, 400);
  }
  for (const f of user.factors ?? []) {
    const r = await admin.auth.admin.mfa.deleteFactor({ id: f.id, userId: user.id });
    if (r.error) {
      // Não desligou: devolve o código para a pessoa poder tentar de novo.
      await admin.from("codigos_recuperacao").update({ usado_em: null }).eq("user_id", user.id).eq("resumo", resumo);
      log.error("recuperacao_desligar_falhou", { user: user.id, err: r.error });
      return resp({ erro: "indisponivel" }, 502);
    }
  }
  await admin.from("codigos_recuperacao").delete().eq("user_id", user.id); // sem segunda etapa, os outros não servem mais
  log.security("segundo_fator_recuperado", { user: user.id, ip: clientIp(req) });
  return resp({ ok: true });
}
