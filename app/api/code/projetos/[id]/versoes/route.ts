import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { hit } from "@/lib/ratelimit";
import { sameOrigin, isJson, lerJson, clientIp } from "@/lib/security";
import { isRecord, uuidOrNull } from "@/lib/validate";
import { LIMITES_CODE, type Arquivos } from "@/lib/code";
import { memoria, memoriaVersoes, type LinhaVersao } from "@/lib/code-servidor";
import { log } from "@/lib/log";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const resp = (b: unknown, status = 200) => Response.json(b, { status, headers: { "Cache-Control": "no-store" } });
type Ctx = { params: Promise<{ id: string }> };

/**
 * Histórico do projeto no Atelier.
 *  GET            lista (sem os arquivos) · GET ?versao=<id> uma versão inteira
 *  POST { titulo } guarda o rascunho salvo agora como versão (o servidor lê os arquivos do banco: nada vem do navegador)
 *  PATCH { versao, favorita } marca ou desmarca como favorita (favoritas nunca saem do histórico)
 * Ficam as LIMITES_CODE.versoes mais novas, mais as favoritas.
 */
async function dono(id: string) {
  const admin = createAdminClient();
  if (!admin) return memoria.has(id) ? { admin: null } : { erro: resp({ erro: "nao_achado" }, 404) };
  const sb = await createClient();
  const {
    data: { user },
  } = await sb.auth.getUser();
  if (!user) return { erro: resp({ erro: "conta" }, 401) };
  const { data } = await admin.from("code_projetos").select("user_id").eq("id", id).maybeSingle();
  if (!data || data.user_id !== user.id) return { erro: resp({ erro: "nao_achado" }, 404) };
  return { admin };
}

const resumo = (v: LinhaVersao) => ({ id: v.id, titulo: v.titulo, favorita: v.favorita, quando: v.created_at });

export async function GET(req: Request, ctx: Ctx) {
  const id = uuidOrNull((await ctx.params).id);
  if (!id) return resp({ erro: "nao_achado" }, 404);
  const d = await dono(id);
  if ("erro" in d) return d.erro;
  const versao = uuidOrNull(new URL(req.url).searchParams.get("versao"));
  if (!d.admin) {
    const lista = memoriaVersoes.get(id) ?? [];
    if (versao) {
      const v = lista.find((x) => x.id === versao);
      return v ? resp({ versao: { ...resumo(v), arquivos: v.arquivos } }) : resp({ erro: "nao_achado" }, 404);
    }
    return resp({ versoes: lista.map(resumo) });
  }
  if (versao) {
    const { data } = await d.admin.from("code_versoes").select("id, titulo, favorita, created_at, arquivos").eq("projeto_id", id).eq("id", versao).maybeSingle();
    return data ? resp({ versao: { ...resumo(data as LinhaVersao), arquivos: data.arquivos } }) : resp({ erro: "nao_achado" }, 404);
  }
  const { data, error } = await d.admin.from("code_versoes").select("id, titulo, favorita, created_at").eq("projeto_id", id).order("created_at", { ascending: false }).limit(200);
  if (error) return resp({ versoes: [], faltaBanco: true });
  return resp({ versoes: (data ?? []).map((v) => resumo(v as LinhaVersao)) });
}

export async function POST(req: Request, ctx: Ctx) {
  if (!sameOrigin(req)) return resp({ erro: "origem" }, 403);
  if (!isJson(req)) return resp({ erro: "formato" }, 415);
  if (!hit(`code-versao:${clientIp(req)}`, 30, 60_000).ok) return resp({ erro: "devagar" }, 429);
  const id = uuidOrNull((await ctx.params).id);
  if (!id) return resp({ erro: "nao_achado" }, 404);
  const corpo = await lerJson(req, 2_000);
  const titulo = corpo.ok && isRecord(corpo.dados) && typeof corpo.dados.titulo === "string" ? corpo.dados.titulo.replace(/\s+/g, " ").trim().slice(0, 140) : "";
  if (!titulo) return resp({ erro: "pedido" }, 400);
  const d = await dono(id);
  if ("erro" in d) return d.erro;
  const agora = new Date().toISOString();

  if (!d.admin) {
    const l = memoria.get(id)!;
    const v: LinhaVersao = { id: crypto.randomUUID(), titulo, arquivos: { ...l.arquivos }, favorita: false, created_at: agora };
    const lista = [v, ...(memoriaVersoes.get(id) ?? [])];
    let comuns = 0;
    memoriaVersoes.set(id, lista.filter((x) => x.favorita || ++comuns <= LIMITES_CODE.versoes));
    return resp({ versao: resumo(v) });
  }
  const { data: p } = await d.admin.from("code_projetos").select("arquivos").eq("id", id).single();
  const { data, error } = await d.admin.from("code_versoes").insert({ projeto_id: id, titulo, arquivos: (p?.arquivos ?? {}) as Arquivos }).select("id, titulo, favorita, created_at").single();
  if (error || !data) {
    log.warn("code_versao_falhou", { err: error });
    return resp({ erro: "banco" }, 500);
  }
  // Poda: só as mais novas que não são favoritas.
  const { data: velhas } = await d.admin.from("code_versoes").select("id").eq("projeto_id", id).eq("favorita", false).order("created_at", { ascending: false }).range(LIMITES_CODE.versoes, LIMITES_CODE.versoes + 200);
  if (velhas?.length) await d.admin.from("code_versoes").delete().in("id", velhas.map((v) => v.id));
  return resp({ versao: resumo(data as LinhaVersao) });
}

export async function PATCH(req: Request, ctx: Ctx) {
  if (!sameOrigin(req)) return resp({ erro: "origem" }, 403);
  if (!isJson(req)) return resp({ erro: "formato" }, 415);
  const id = uuidOrNull((await ctx.params).id);
  const corpo = await lerJson(req, 500);
  const versao = corpo.ok && isRecord(corpo.dados) ? uuidOrNull(corpo.dados.versao) : null;
  if (!id || !versao || !isRecord(corpo.ok ? corpo.dados : null)) return resp({ erro: "pedido" }, 400);
  const favorita = (corpo as { dados: Record<string, unknown> }).dados.favorita === true;
  const d = await dono(id);
  if ("erro" in d) return d.erro;
  if (!d.admin) {
    const v = (memoriaVersoes.get(id) ?? []).find((x) => x.id === versao);
    if (!v) return resp({ erro: "nao_achado" }, 404);
    v.favorita = favorita;
    return resp({ ok: true });
  }
  const { error } = await d.admin.from("code_versoes").update({ favorita }).eq("id", versao).eq("projeto_id", id);
  return error ? resp({ erro: "banco" }, 500) : resp({ ok: true });
}
