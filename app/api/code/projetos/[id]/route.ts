import { createClient } from "@/lib/supabase/server";
import { apagarMidiaDoProjeto } from "@/lib/code-midia";
import { createAdminClient, semBancoPermitido } from "@/lib/supabase/admin";
import { hit } from "@/lib/ratelimit";
import { sameOrigin, isJson, lerJson, clientIp } from "@/lib/security";
import { isRecord, uuidOrNull } from "@/lib/validate";
import { arquivosValidos, LIMITES_CODE, type MensagemCode } from "@/lib/code";
import { memoria, paraCliente, resumoDaSenha, type LinhaProjeto } from "@/lib/code-servidor";
import { log } from "@/lib/log";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const resp = (b: unknown, status = 200) => Response.json(b, { status, headers: { "Cache-Control": "no-store" } });
const CAMPOS = "id, user_id, nome, arquivos, conversa, chave, slug, publicado, publicado_em, updated_at, painel_hash";
type Ctx = { params: Promise<{ id: string }> };

/** Conversa guardada: só texto e nomes de arquivos (o "antes" de cada versão fica no navegador). */
function conversaValida(x: unknown): MensagemCode[] | null {
  if (!Array.isArray(x)) return null;
  return x
    .slice(-LIMITES_CODE.conversaGuardada)
    .filter(isRecord)
    .map((m) => ({
      papel: m.papel === "aura" ? ("aura" as const) : ("voce" as const),
      texto: String(m.texto ?? "").slice(0, 6_000),
      mudou: Array.isArray(m.mudou) ? m.mudou.map(String).slice(0, 60) : undefined,
      apagou: Array.isArray(m.apagou) ? m.apagou.map(String).slice(0, 60) : undefined,
      quando: String(m.quando ?? new Date().toISOString()).slice(0, 40),
      erro: m.erro === true ? true : undefined,
      sugestoes: Array.isArray(m.sugestoes) ? m.sugestoes.filter((x) => typeof x === "string").slice(0, 3).map((x) => String(x).slice(0, 160)) : undefined,
      plano: typeof m.plano === "string" ? m.plano.slice(0, 4_000) : undefined,
    }));
}

/** Dono do projeto: devolve o usuário e o cliente admin, ou a resposta de erro. */
async function dono(id: string) {
  const admin = createAdminClient();
  if (!admin) {
    if (!semBancoPermitido()) throw new Error("sem_chave_de_servico");
    return { admin: null, user: null };
  }
  const sb = await createClient();
  const {
    data: { user },
  } = await sb.auth.getUser();
  if (!user) return { erro: resp({ erro: "conta" }, 401) };
  const { data } = await admin.from("code_projetos").select("user_id").eq("id", id).maybeSingle();
  if (!data || data.user_id !== user.id) return { erro: resp({ erro: "nao_achado" }, 404) };
  return { admin, user };
}

export async function GET(_req: Request, ctx: Ctx) {
  const id = uuidOrNull((await ctx.params).id);
  if (!id) return resp({ erro: "nao_achado" }, 404);
  const d = await dono(id);
  if ("erro" in d) return d.erro;
  if (!d.admin) {
    const l = memoria.get(id);
    return l ? resp({ projeto: paraCliente(l) }) : resp({ erro: "nao_achado" }, 404);
  }
  const { data } = await d.admin.from("code_projetos").select(CAMPOS).eq("id", id).single();
  return resp({ projeto: paraCliente(data as LinhaProjeto) });
}

/** Salva o rascunho: { nome?, arquivos?, conversa?, senhaPainel? } (senhaPainel "" tira a senha da área do dono). */
export async function PUT(req: Request, ctx: Ctx) {
  if (!sameOrigin(req)) return resp({ erro: "origem" }, 403);
  if (!isJson(req)) return resp({ erro: "formato" }, 415);
  if (!hit(`code-salvar:${clientIp(req)}`, 60, 60_000).ok) return resp({ erro: "devagar" }, 429);
  const id = uuidOrNull((await ctx.params).id);
  if (!id) return resp({ erro: "nao_achado" }, 404);
  const corpo = await lerJson(req, LIMITES_CODE.bytesProjeto + 300_000);
  if (!corpo.ok || !isRecord(corpo.dados)) return resp({ erro: "pedido" }, corpo.ok ? 400 : corpo.status);
  const mudar: Partial<LinhaProjeto> = {};
  if (typeof corpo.dados.nome === "string" && corpo.dados.nome.trim()) mudar.nome = corpo.dados.nome.trim().slice(0, 80);
  if (corpo.dados.arquivos !== undefined) {
    const a = arquivosValidos(corpo.dados.arquivos);
    if (!a) return resp({ erro: "arquivos" }, 400);
    mudar.arquivos = a;
  }
  if (corpo.dados.conversa !== undefined) {
    const c = conversaValida(corpo.dados.conversa);
    if (!c) return resp({ erro: "conversa" }, 400);
    mudar.conversa = c;
  }
  if (typeof corpo.dados.senhaPainel === "string") {
    const sp = corpo.dados.senhaPainel;
    if (sp && (sp.length < 8 || sp.length > 100)) return resp({ erro: "senha_curta" }, 400);
    mudar.painel_hash = sp ? await resumoDaSenha(sp) : null;
  }
  const agora = new Date().toISOString();

  const d = await dono(id);
  if ("erro" in d) return d.erro;
  if (!d.admin) {
    const l = memoria.get(id);
    if (!l) return resp({ erro: "nao_achado" }, 404);
    Object.assign(l, mudar, { updated_at: agora });
    return resp({ ok: true, atualizado: agora });
  }
  const { error } = await d.admin.from("code_projetos").update({ ...mudar, updated_at: agora }).eq("id", id);
  if (error) {
    log.warn("code_salvar_falhou", { err: error });
    return resp({ erro: "banco" }, 500);
  }
  return resp({ ok: true, atualizado: agora });
}

export async function DELETE(req: Request, ctx: Ctx) {
  if (!sameOrigin(req)) return resp({ erro: "origem" }, 403);
  const id = uuidOrNull((await ctx.params).id);
  if (!id) return resp({ erro: "nao_achado" }, 404);
  const d = await dono(id);
  if ("erro" in d) return d.erro;
  if (!d.admin) {
    memoria.delete(id);
    return resp({ ok: true });
  }
  const { error } = await d.admin.from("code_projetos").delete().eq("id", id);
  if (error) return resp({ erro: "banco" }, 500);
  // Vídeos e documentos do projeto: o armazenamento não apaga em cascata.
  if (!(await apagarMidiaDoProjeto(d.admin, id))) log.warn("code_midia_sobrou", { projeto: id });
  return resp({ ok: true });
}
