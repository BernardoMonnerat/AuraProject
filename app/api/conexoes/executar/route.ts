import { hit } from "@/lib/ratelimit";
import { sameOrigin, isJson, lerJson, clientIp } from "@/lib/security";
import { isRecord } from "@/lib/validate";
import { ferramentasDe, lerAcao } from "@/lib/conexoes-servidor";
import { log } from "@/lib/log";
import { contaEBanco, resp } from "../comum";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

/**
 * A pessoa confirmou uma ação que a IA propôs no chat (criar contato, rascunho de campanha, página no Notion...).
 * { acao }: pedido assinado pelo servidor (só vale para esta conta, esta conexão e estes dados, por 30 minutos).
 */
export async function POST(req: Request) {
  if (!sameOrigin(req)) return resp({ erro: "origem" }, 403);
  if (!isJson(req)) return resp({ erro: "pedido" }, 415);
  if (!hit(`conexoes-executar:${clientIp(req)}`, 30, 10 * 60_000).ok) return resp({ erro: "devagar" }, 429);
  const c = await contaEBanco();
  if ("erro" in c) return c.erro;
  const lido = await lerJson(req, 210_000);
  if (!lido.ok || !isRecord(lido.dados)) return resp({ erro: "pedido" }, 400);
  const a = lerAcao(String((lido.dados as { acao?: unknown }).acao ?? ""));
  if (!a || a.u !== c.user.id) return resp({ erro: "expirou" }, 400);
  const kit = await ferramentasDe(c.admin, c.user.id, [a.c]);
  const f = kit.ferramentas.find((x) => x.conexao === a.c && x.original === a.f);
  if (!f) return resp({ erro: "conexao" }, 400);
  const texto = await kit.executar(f.nome, a.a);
  log.info("conexao_acao", { servico: f.servico, ferramenta: a.f, erro: texto.startsWith("ERROR") });
  return resp({ ok: !texto.startsWith("ERROR"), texto: texto.slice(0, 2_000) });
}
