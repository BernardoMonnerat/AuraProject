import { createClient } from "@/lib/supabase/server";
import { assinaturaVale } from "@/lib/plans";
import { createAdminClient } from "@/lib/supabase/admin";
import { sameOrigin, isJson, bodyTooLarge, jsonComLimite } from "@/lib/security";
import { isRecord } from "@/lib/validate";
import { chaveFal } from "@/lib/fal";
import { planoStudio } from "@/lib/studio";
import { BUCKET, CAMPOS_VIDEO, contaGratis, linksAssinados, urlAssinada, videosPublicos, type VideoLinha } from "@/lib/studio-servidor";
import { CAMPOS_PROJETO, projetoPublico, type Projeto } from "@/lib/studio-fluxo";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const resp = (b: unknown, status = 200) => Response.json(b, { status, headers: { "Cache-Control": "no-store" } });
const ID = /^[0-9a-f-]{36}$/i;
const FORMATOS = ["9:16", "16:9", "1:1", "4:5"];

async function conta() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser().catch(() => ({ data: { user: null } }));
  return { user, admin: createAdminClient() };
}

/** Só arquivos da própria pessoa: `<user>/...`, sem "..". O JSON da edição vem do navegador e não é confiável. */
const caminhoProprio = (c: string, userId: string) => c.startsWith(`${userId}/`) && !c.includes("..") && !c.includes("\\");

/** Troca os caminhos guardados por links novos (os links assinados vencem). Caminho de outra conta não ganha link. */
async function renovarLinks(admin: NonNullable<ReturnType<typeof createAdminClient>>, dados: unknown, userId: string) {
  const caminhos = new Set<string>();
  JSON.stringify(dados, (k, v) => {
    if (k === "caminho" && typeof v === "string" && caminhoProprio(v, userId)) caminhos.add(v);
    return v;
  });
  const links = new Map<string, string>();
  await Promise.all([...caminhos].map(async (c) => { const u = await urlAssinada(admin, c, 6 * 3600); if (u) links.set(c, u); }));
  const trocar = (x: unknown): unknown => {
    if (Array.isArray(x)) return x.map(trocar);
    if (x && typeof x === "object") {
      const o = Object.fromEntries(Object.entries(x).map(([k, v]) => [k, trocar(v)])) as Record<string, unknown>;
      if (typeof o.caminho === "string" && links.has(o.caminho)) o.url = links.get(o.caminho);
      return o;
    }
    return x;
  };
  return trocar(dados);
}

/**
 * Edição apagada: apaga os arquivos que a pessoa enviou para ela (pasta editor/) e que nenhuma outra edição usa,
 * para liberar a cota do editor (editor/envio). Vídeos do Studio e exportados não são apagados aqui.
 */
async function liberarArquivos(admin: NonNullable<ReturnType<typeof createAdminClient>>, userId: string, dados: unknown) {
  const minhas = new Set<string>();
  JSON.stringify(dados, (k, v) => {
    if (k === "caminho" && typeof v === "string" && v.startsWith(`${userId}/editor/`) && caminhoProprio(v, userId)) minhas.add(v);
    return v;
  });
  if (!minhas.size) return;
  const { data: outras } = await admin.from("studio_edicoes").select("dados").eq("user_id", userId);
  const usados = JSON.stringify((outras ?? []).map((o) => o.dados));
  const apagar = [...minhas].filter((c) => !usados.includes(JSON.stringify(c)));
  if (apagar.length) await admin.storage.from(BUCKET).remove(apagar);
}

/**
 * GET: o que o editor precisa (biblioteca do Studio, marcas, edições guardadas, se leva marca d'água).
 * GET ?id=: uma edição guardada, com links renovados.
 */
export async function GET(req: Request) {
  const { user, admin } = await conta();
  const demo = !chaveFal() || !admin;
  if (!user || !admin) return resp({ logado: !!user, demo, marcaDagua: true, biblioteca: [], marcas: [], edicoes: [] });
  const id = new URL(req.url).searchParams.get("id");
  if (id) {
    if (!ID.test(id)) return resp({ erro: "id" }, 400);
    const { data } = await admin.from("studio_edicoes").select("id,titulo,formato,dados,updated_at").eq("id", id).eq("user_id", user.id).maybeSingle();
    if (!data) return resp({ erro: "nao_encontrado" }, 404);
    return resp({ edicao: { ...data, dados: await renovarLinks(admin, data.dados, user.id) } });
  }
  const [{ data: vs }, { data: ps }, { data: ms }, { data: eds }, { data: assin }, gratis] = await Promise.all([
    admin.from("studio_videos").select(CAMPOS_VIDEO).eq("user_id", user.id).eq("status", "pronto").in("tipo", ["clipe", "reformatar", "edicao", "narracao", "musica"]).order("created_at", { ascending: false }).limit(80),
    admin.from("studio_projetos").select(CAMPOS_PROJETO).eq("user_id", user.id).eq("status", "pronto").order("created_at", { ascending: false }).limit(30),
    admin.from("studio_marcas").select("id,nome,contato,cor,cor2,logo_path").eq("user_id", user.id).order("created_at"),
    admin.from("studio_edicoes").select("id,titulo,formato,updated_at").eq("user_id", user.id).order("updated_at", { ascending: false }).limit(40),
    admin.from("studio_assinaturas").select("plano,status,current_period_end,provider_subscription_id").eq("user_id", user.id).maybeSingle(),
    contaGratis(admin, user.id),
  ]);
  const videos = await videosPublicos(admin, (vs ?? []) as VideoLinha[]);
  const projetos = await Promise.all(((ps ?? []) as Projeto[]).map(async (p) => ({ ...projetoPublico(p, await urlAssinada(admin, p.arquivo_path)), caminho: p.arquivo_path })));
  const logos = await linksAssinados(admin, (ms ?? []).map((m) => m.logo_path));
  const brutos = new Map(((vs ?? []) as VideoLinha[]).map((v) => [v.id, v.arquivo_path]));
  const ativo = assinaturaVale(assin);
  return resp({
    logado: true,
    demo,
    marcaDagua: gratis,
    plano: ativo ? (planoStudio(assin!.plano)?.nome ?? null) : null,
    biblioteca: [
      ...projetos.filter((p) => p.video).map((p) => ({ id: p.id, nome: p.titulo, tipo: "video", url: p.video, caminho: p.caminho, duracao: p.duracao + 3, formato: p.formato, origem: "completo" })),
      ...videos.filter((v) => v.video).map((v) => ({ id: v.id, nome: v.pedido.slice(0, 60), tipo: v.tipo === "narracao" || v.tipo === "musica" ? "audio" : "video", url: v.video, caminho: brutos.get(v.id) ?? null, duracao: v.duracao, formato: v.formato, origem: v.tipo })),
    ],
    marcas: (ms ?? []).map((m) => ({ id: m.id, nome: m.nome, contato: m.contato, cor: m.cor, cor2: m.cor2, logo: (m.logo_path && logos.get(m.logo_path)) || null })),
    edicoes: eds ?? [],
  });
}

/** Guarda (cria ou atualiza) uma edição. */
export async function POST(req: Request) {
  if (!sameOrigin(req)) return resp({ erro: "origem" }, 403);
  if (!isJson(req)) return resp({ erro: "formato" }, 415);
  if (bodyTooLarge(req, 900_000)) return resp({ erro: "grande" }, 413);
  const lido = await jsonComLimite(req, 900_000);
  if (lido.grande) return resp({ erro: "grande" }, 413);
  const raw: unknown = lido.dados;
  if (!isRecord(raw) || !isRecord(raw.dados)) return resp({ erro: "pedido" }, 400);
  const { user, admin } = await conta();
  if (!user) return resp({ erro: "conta" }, 401);
  if (!admin) return resp({ erro: "banco" }, 500);
  const titulo = typeof raw.titulo === "string" && raw.titulo.trim() ? raw.titulo.trim().slice(0, 80) : "Meu vídeo";
  const formato = FORMATOS.includes(String(raw.formato)) ? String(raw.formato) : "9:16";
  // Não guarda links que só existem neste navegador nem links assinados (o caminho basta),
  // nem caminhos de arquivo que não sejam da própria conta (some a chave "caminho").
  const dados = JSON.parse(
    JSON.stringify(raw.dados, (k, v) => {
      if (k === "url" && typeof v === "string" && (v.startsWith("blob:") || v.includes("/storage/v1/object/sign/"))) return "";
      if (k === "caminho" && v !== null && (typeof v !== "string" || !caminhoProprio(v, user.id))) return undefined;
      return v;
    }),
  );
  const agora = new Date().toISOString();
  if (typeof raw.id === "string" && ID.test(raw.id)) {
    const { data, error } = await admin.from("studio_edicoes").update({ titulo, formato, dados, updated_at: agora }).eq("id", raw.id).eq("user_id", user.id).select("id").maybeSingle();
    if (error || !data) return resp({ erro: "banco" }, 500);
    return resp({ id: data.id, salvo: agora });
  }
  const { count } = await admin.from("studio_edicoes").select("id", { count: "exact", head: true }).eq("user_id", user.id);
  if ((count ?? 0) >= 200) return resp({ erro: "limite" }, 403);
  const { data, error } = await admin.from("studio_edicoes").insert({ user_id: user.id, titulo, formato, dados }).select("id").single();
  if (error || !data) return resp({ erro: "banco" }, 500);
  return resp({ id: data.id, salvo: agora });
}

export async function DELETE(req: Request) {
  if (!sameOrigin(req)) return resp({ erro: "origem" }, 403);
  const id = new URL(req.url).searchParams.get("id") ?? "";
  if (!ID.test(id)) return resp({ erro: "id" }, 400);
  const { user, admin } = await conta();
  if (!user || !admin) return resp({ erro: "conta" }, 401);
  const { data } = await admin.from("studio_edicoes").delete().eq("id", id).eq("user_id", user.id).select("dados").maybeSingle();
  if (data) await liberarArquivos(admin, user.id, data.dados).catch(() => {});
  return resp({ ok: true });
}
