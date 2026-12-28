import { createClient } from "@/lib/supabase/server";
import { createAdminClient, semBancoPermitido } from "@/lib/supabase/admin";
import { hit } from "@/lib/ratelimit";
import { sameOrigin, isJson, lerJson, clientIp } from "@/lib/security";
import { isRecord } from "@/lib/validate";
import { planoDaConta } from "@/lib/plano-conta";
import { arquivosValidos, LIMITES_CODE } from "@/lib/code";
import { memoria, novaChave, novoProjetoMemoria, paraCliente, type LinhaProjeto } from "@/lib/code-servidor";
import { log } from "@/lib/log";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const resp = (b: unknown, status = 200) => Response.json(b, { status, headers: { "Cache-Control": "no-store" } });
const CAMPOS = "id, user_id, nome, arquivos, conversa, chave, slug, publicado, publicado_em, updated_at, painel_hash";

/** Projetos do Aura Code: GET lista os da conta, POST cria um novo ({ nome, arquivos? }). */
export async function GET() {
  const admin = createAdminClient();
  if (!admin && !semBancoPermitido()) return Response.json({ erro: "servico" }, { status: 503 });
  if (!admin)
    return resp({ logado: true, demo: true, semBanco: true, projetos: [...memoria.values()].sort((a, b) => b.updated_at.localeCompare(a.updated_at)).map((l) => ({ id: l.id, nome: l.nome, atualizado: l.updated_at, slug: l.slug })) });
  const sb = await createClient();
  const {
    data: { user },
  } = await sb.auth.getUser();
  if (!user) return resp({ logado: false, projetos: [] });
  const { data, error } = await sb.from("code_projetos").select("id, nome, updated_at, slug").eq("user_id", user.id).order("updated_at", { ascending: false }).limit(60);
  if (error) {
    log.warn("code_lista_falhou", { err: error });
    return resp({ logado: true, faltaBanco: true, projetos: [] });
  }
  return resp({ logado: true, projetos: (data ?? []).map((p) => ({ id: p.id, nome: p.nome, atualizado: p.updated_at, slug: p.slug })) });
}

export async function POST(req: Request) {
  if (!sameOrigin(req)) return resp({ erro: "origem" }, 403);
  if (!isJson(req)) return resp({ erro: "formato" }, 415);
  if (!hit(`code-criar:${clientIp(req)}`, 20, 60_000).ok) return resp({ erro: "devagar" }, 429);
  const corpo = await lerJson(req, LIMITES_CODE.bytesProjeto + 10_000);
  if (!corpo.ok || !isRecord(corpo.dados)) return resp({ erro: "pedido" }, 400);
  const nome = typeof corpo.dados.nome === "string" && corpo.dados.nome.trim() ? corpo.dados.nome.trim().slice(0, 80) : "Novo projeto";
  const arquivos = corpo.dados.arquivos === undefined ? {} : arquivosValidos(corpo.dados.arquivos);
  if (!arquivos) return resp({ erro: "arquivos" }, 400);

  const admin = createAdminClient();
  if (!admin && !semBancoPermitido()) return Response.json({ erro: "servico" }, { status: 503 });
  if (!admin) return resp({ projeto: paraCliente(novoProjetoMemoria(nome, arquivos)) });

  const sb = await createClient();
  const {
    data: { user },
  } = await sb.auth.getUser();
  if (!user) return resp({ erro: "conta" }, 401);
  const conta = await planoDaConta(sb, user.id);
  const max = conta.id === "free" ? LIMITES_CODE.projetosGratis : LIMITES_CODE.projetosPagos;
  const { count } = await admin.from("code_projetos").select("id", { count: "exact", head: true }).eq("user_id", user.id);
  if ((count ?? 0) >= max) return resp({ erro: "limite_projetos", limite: max }, 403);

  const { data, error } = await admin.from("code_projetos").insert({ user_id: user.id, nome, arquivos, chave: novaChave() }).select(CAMPOS).single();
  if (error || !data) {
    log.warn("code_criar_falhou", { err: error });
    return resp({ erro: "banco" }, 500);
  }
  return resp({ projeto: paraCliente(data as LinhaProjeto) });
}
