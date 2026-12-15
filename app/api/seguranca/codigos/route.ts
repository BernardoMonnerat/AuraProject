import { createAdminClient } from "@/lib/supabase/admin";
import { contaComIdentidadeRecente, pedirConfirmacao } from "@/lib/conta-segura";
import { temSegundoFator } from "@/lib/segundo-fator";
import { novosCodigos, resumoCodigo } from "@/lib/recuperacao";
import { hit } from "@/lib/ratelimit";
import { sameOriginStrict } from "@/lib/security";
import { log } from "@/lib/log";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Gera uma lista nova de códigos de recuperação (a antiga deixa de valer). Só aparecem nesta resposta. */
export async function POST(req: Request) {
  const resp = (b: unknown, status = 200) => Response.json(b, { status, headers: { "Cache-Control": "no-store" } });
  if (!sameOriginStrict(req)) return resp({ erro: "origem" }, 403);
  const { falta, user } = await contaComIdentidadeRecente();
  if (falta === "entrar") return resp({ erro: "entrar" }, 401);
  if (falta) return pedirConfirmacao();
  if (!temSegundoFator(user)) return resp({ erro: "sem_segundo_fator" }, 409);
  if (!hit(`codigos:${user.id}`, 5, 60 * 60_000).ok) return resp({ erro: "muitas" }, 429);
  const admin = createAdminClient();
  if (!admin) return resp({ erro: "indisponivel" }, 503);
  const codigos = novosCodigos();
  const { error } = await admin.rpc("trocar_codigos_recuperacao", { p_user: user.id, p_resumos: codigos.map((c) => resumoCodigo(user.id, c)) });
  if (error) {
    log.error("codigos_recuperacao_falhou", { err: error });
    return resp({ erro: "indisponivel" }, 500);
  }
  log.security("codigos_recuperacao_gerados", { user: user.id });
  return resp({ codigos });
}
