import { createClient } from "@/lib/supabase/server";
import { ConectorErro, lerPagina, lerPlanilha } from "@/lib/conector-servidor";
import { hit } from "@/lib/ratelimit";
import { sameOrigin, clientIp, isJson, lerJson } from "@/lib/security";
import { isRecord } from "@/lib/validate";
import { log } from "@/lib/log";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 30;

/**
 * Conectores do chat: recebe { tipo: "planilha" | "pagina", url } e devolve o texto, que o chat manda como anexo.
 * Precisa de conta (como os anexos). Sem custo de IA aqui.
 */
export async function POST(req: Request) {
  const resp = (b: unknown, status = 200) => Response.json(b, { status, headers: { "Cache-Control": "no-store" } });
  if (!sameOrigin(req)) return resp({ erro: "origem" }, 403);
  if (!isJson(req)) return resp({ erro: "endereco" }, 400);
  if (!hit(`conector:${clientIp(req)}`, 15, 10 * 60_000).ok) return resp({ erro: "devagar" }, 429);

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser().catch(() => ({ data: { user: null } }));
  if (!user) return resp({ erro: "conta" }, 401);
  if (!hit(`conector-u:${user.id}`, 30, 60 * 60_000).ok) return resp({ erro: "devagar" }, 429);

  const corpo = await lerJson(req, 4_000);
  if (!corpo.ok || !isRecord(corpo.dados)) return resp({ erro: "endereco" }, 400);
  const { tipo, url } = corpo.dados as { tipo?: unknown; url?: unknown };
  if ((tipo !== "planilha" && tipo !== "pagina") || typeof url !== "string" || url.length > 2_000) return resp({ erro: "endereco" }, 400);

  try {
    const r = tipo === "planilha" ? await lerPlanilha(url) : await lerPagina(url);
    return resp({ ...r, caracteres: r.texto.length });
  } catch (err) {
    if (err instanceof ConectorErro) return resp({ erro: err.codigo }, err.codigo === "grande" ? 413 : 400);
    log.error("conector_falhou", { err });
    return resp({ erro: "falhou" }, 400);
  }
}
