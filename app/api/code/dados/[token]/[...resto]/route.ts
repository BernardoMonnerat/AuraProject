import { randomUUID } from "node:crypto";
import { contatoDoSite } from "@/lib/empresa-leads";
import { PESSOAL } from "@/lib/atelier";
import { consumirCota } from "@/lib/visitante";
import { createAdminClient, semBancoPermitido } from "@/lib/supabase/admin";
import { hit } from "@/lib/ratelimit";
import { clientIp, lerJson } from "@/lib/security";
import { isRecord, uuidOrNull } from "@/lib/validate";
import { LIMITES_CODE } from "@/lib/code";
import { projetoPorToken, senhaConfere } from "@/lib/code-servidor";
import { log } from "@/lib/log";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * Aura Dados: o "servidor" dos sistemas feitos no Aura Code. /api/code/dados/<token>/<coleção>[/<id>]
 *  GET lista (mais novos primeiro) · POST adiciona · PUT junta campos · DELETE apaga.
 * <token> = slug do site publicado ou r_<chave> do rascunho (prévia e aba Dados do editor).
 * Chamado pelas páginas dos sites (origem opaca, sem cookies): CORS aberto e nenhuma conta envolvida.
 * Coleções "privado-...": no site publicado qualquer um só ADICIONA; ler, mudar e apagar pedem a senha do dono
 * (cabeçalho X-Aura-Senha, conferida aqui). O editor, pela chave do rascunho, sempre vê tudo.
 * Limites: registro de até 8 KB, 2.000 por coleção, 20 coleções por projeto, ritmo por IP.
 */
const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, PUT, DELETE, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, X-Aura-Senha",
  "Access-Control-Max-Age": "600",
  "Cache-Control": "no-store",
};
const resp = (b: unknown, status = 200) => Response.json(b, { status, headers: CORS });
const COLECAO = /^[a-z0-9_-]{1,40}$/;

type Item = { id: string; dados: Record<string, unknown>; created_at: string; updated_at: string };
const paraSite = (i: Item) => ({ ...i.dados, id: i.id, criado: i.created_at, atualizado: i.updated_at });

// Modo sem banco (só no computador de quem desenvolve): registros na memória.
const g = globalThis as unknown as { __auraDados?: Map<string, Item[]> };
const memoria = (g.__auraDados ??= new Map<string, Item[]>());

type Ctx = { params: Promise<{ token: string; resto: string[] }> };

async function abrir(req: Request, ctx: Ctx, escrita: boolean) {
  const ip = clientIp(req);
  if (!hit(`code-dados:${ip}`, 240, 60_000).ok || (escrita && !hit(`code-dados-escrita:${ip}`, 40, 60_000).ok)) return { erro: resp({ erro: "Muitos pedidos. Tente em 1 minuto." }, 429) };
  const { token, resto } = await ctx.params;
  const [colecao, idBruto, ...sobra] = resto;
  if (!colecao || !COLECAO.test(colecao) || sobra.length) return { erro: resp({ erro: "Coleção inválida." }, 400) };
  const id = idBruto === undefined ? null : uuidOrNull(idBruto);
  if (idBruto !== undefined && !id) return { erro: resp({ erro: "Registro não encontrado." }, 404) };
  const admin = createAdminClient();
  if (!admin && !semBancoPermitido()) return { erro: resp({ erro: "Serviço indisponível." }, 503) };
  const p = await projetoPorToken(admin, token);
  if (!p) return { erro: resp({ erro: "Projeto não encontrado." }, 404) };
  // Site publicado (auditoria 28/12, H2): visitante só lista e adiciona. Mudar e apagar pede a senha do dono em
  // qualquer coleção; ler pede a senha nas "privado-" e nas que têm cara de dado pessoal (agenda, pedidos, contatos...).
  const m = req.method;
  const exigeSenha =
    p.publicado &&
    ((colecao.startsWith("privado-") && !(m === "POST" && !id)) || m === "PUT" || m === "DELETE" || (m === "GET" && PESSOAL.test(colecao)));
  if (exigeSenha) {
    const senha = req.headers.get("x-aura-senha") ?? "";
    if (!senha) return { erro: resp({ erro: "Área do dono: entre com a senha." }, 401) };
    if (!(await conferirSenha(ip, p.id, senha, p.painel))) return { erro: resp({ erro: "Senha incorreta." }, 401) };
  }
  return { admin, projeto: p.id, colecao, id };
}

const podeTentar = (ip: string, projeto: string) => hit(`code-senha:${ip}:${projeto}`, 8, 60_000).ok && hit(`code-senha:${projeto}`, 60, 60 * 60_000).ok;

/** Confere a senha da área do dono. Erros contam por IP e por projeto: não dá para adivinhar por tentativa. */
/** Senhas erradas por projeto no dia, contadas no banco (vale para todos os servidores; auditoria 28/12, L1). */
const MAX_ERROS_DIA = 100;
async function errosHoje(projeto: string): Promise<number> {
  const admin = createAdminClient();
  if (!admin) return 0;
  const { data } = await admin.from("uso_visitantes").select("pedidos").eq("chave", `cs:${projeto}`).eq("dia", new Date().toISOString().slice(0, 10)).maybeSingle();
  return data?.pedidos ?? 0;
}

async function conferirSenha(ip: string, projeto: string, senha: string, guardada: string | null) {
  // Cada conferência conta como tentativa (a certa também): 8 por minuto por IP e 60 por hora no projeto.
  if (!podeTentar(ip, projeto)) return false;
  if ((await errosHoje(projeto)) >= MAX_ERROS_DIA) return false;
  const ok = await senhaConfere(senha, guardada);
  if (!ok) await consumirCota(`cs:${projeto}`, MAX_ERROS_DIA + 1);
  return ok;
}

async function corpoValido(req: Request) {
  const c = await lerJson(req, LIMITES_CODE.bytesRegistro + 500);
  if (!c.ok || !isRecord(c.dados)) return null;
  const { id: _i, criado: _c, atualizado: _a, ...dados } = c.dados;
  return JSON.stringify(dados).length <= LIMITES_CODE.bytesRegistro ? dados : null;
}

export function OPTIONS() {
  return new Response(null, { status: 204, headers: CORS });
}

export async function GET(req: Request, ctx: Ctx) {
  const a = await abrir(req, ctx, false);
  if ("erro" in a) return a.erro;
  if (!a.admin) {
    const lista = memoria.get(`${a.projeto}:${a.colecao}`) ?? [];
    if (a.id) {
      const i = lista.find((x) => x.id === a.id);
      return i ? resp({ item: paraSite(i) }) : resp({ erro: "Registro não encontrado." }, 404);
    }
    return resp({ itens: [...lista].reverse().map(paraSite) });
  }
  let q = a.admin.from("code_dados").select("id, dados, created_at, updated_at").eq("projeto_id", a.projeto).eq("colecao", a.colecao);
  if (a.id) q = q.eq("id", a.id);
  const { data, error } = await q.order("created_at", { ascending: false }).limit(LIMITES_CODE.registrosPorColecao);
  if (error) return resp({ erro: "Não deu para ler os dados agora." }, 500);
  if (a.id) return data?.[0] ? resp({ item: paraSite(data[0] as Item) }) : resp({ erro: "Registro não encontrado." }, 404);
  return resp({ itens: (data ?? []).map((i) => paraSite(i as Item)) });
}

export async function POST(req: Request, ctx: Ctx) {
  // Aura.entrar(senha): confere a senha da área do dono sem ler nada.
  const { token, resto } = await ctx.params;
  if (resto.length === 1 && resto[0] === "_entrar") {
    const ip = clientIp(req);
    const p = await projetoPorToken(createAdminClient(), token);
    if (!p) return resp({ erro: "Projeto não encontrado." }, 404);
    if (!p.painel) return resp({ erro: "O dono ainda não criou a senha." }, 403);
    if (!podeTentar(ip, p.id)) return resp({ erro: "Muitas tentativas. Espere 1 minuto." }, 429);
    const c = await lerJson(req, 500);
    const senha = c.ok && isRecord(c.dados) && typeof c.dados.senha === "string" ? c.dados.senha : "";
    return (await senhaConfere(senha, p.painel)) ? resp({ ok: true }) : resp({ erro: "Senha incorreta." }, 401);
  }
  const a = await abrir(req, ctx, true);
  if ("erro" in a) return a.erro;
  if (a.id) return resp({ erro: "Para adicionar, não informe o id." }, 400);
  const dados = await corpoValido(req);
  if (!dados) return resp({ erro: "Registro inválido ou maior que 8 KB." }, 400);
  const agora = new Date().toISOString();

  if (!a.admin) {
    const k = `${a.projeto}:${a.colecao}`;
    const lista = memoria.get(k) ?? [];
    if (lista.length >= LIMITES_CODE.registrosPorColecao) return resp({ erro: "Esta coleção está cheia." }, 403);
    const item: Item = { id: randomUUID(), dados, created_at: agora, updated_at: agora };
    memoria.set(k, [...lista, item]);
    return resp({ item: paraSite(item) }, 201);
  }
  const [{ count: naColecao }, { data: colecoes }] = await Promise.all([
    a.admin.from("code_dados").select("id", { count: "exact", head: true }).eq("projeto_id", a.projeto).eq("colecao", a.colecao),
    a.admin.from("code_dados").select("colecao").eq("projeto_id", a.projeto).neq("colecao", a.colecao).limit(5_000),
  ]);
  if ((naColecao ?? 0) >= LIMITES_CODE.registrosPorColecao) return resp({ erro: "Esta coleção está cheia." }, 403);
  if ((naColecao ?? 0) === 0 && new Set((colecoes ?? []).map((c) => c.colecao)).size >= LIMITES_CODE.colecoes) return resp({ erro: "Limite de coleções do projeto." }, 403);
  const { data, error } = await a.admin.from("code_dados").insert({ projeto_id: a.projeto, colecao: a.colecao, dados }).select("id, dados, created_at, updated_at").single();
  if (error || !data) {
    log.warn("code_dados_falhou", { err: error });
    return resp({ erro: "Não deu para salvar agora." }, 500);
  }
  await contatoDoSite(a.admin, a.projeto, a.colecao, dados as Record<string, unknown>);
  return resp({ item: paraSite(data as Item) }, 201);
}

export async function PUT(req: Request, ctx: Ctx) {
  const a = await abrir(req, ctx, true);
  if ("erro" in a) return a.erro;
  if (!a.id) return resp({ erro: "Informe o id do registro." }, 400);
  const dados = await corpoValido(req);
  if (!dados) return resp({ erro: "Registro inválido ou maior que 8 KB." }, 400);
  const agora = new Date().toISOString();

  if (!a.admin) {
    const i = (memoria.get(`${a.projeto}:${a.colecao}`) ?? []).find((x) => x.id === a.id);
    if (!i) return resp({ erro: "Registro não encontrado." }, 404);
    const junto = { ...i.dados, ...dados };
    if (JSON.stringify(junto).length > LIMITES_CODE.bytesRegistro) return resp({ erro: "Registro maior que 8 KB." }, 400);
    Object.assign(i, { dados: junto, updated_at: agora });
    return resp({ item: paraSite(i) });
  }
  const { data: atual } = await a.admin.from("code_dados").select("dados").eq("id", a.id).eq("projeto_id", a.projeto).eq("colecao", a.colecao).maybeSingle();
  if (!atual) return resp({ erro: "Registro não encontrado." }, 404);
  const junto = { ...(atual.dados as Record<string, unknown>), ...dados };
  if (JSON.stringify(junto).length > LIMITES_CODE.bytesRegistro) return resp({ erro: "Registro maior que 8 KB." }, 400);
  const { data, error } = await a.admin.from("code_dados").update({ dados: junto, updated_at: agora }).eq("id", a.id).select("id, dados, created_at, updated_at").single();
  if (error || !data) return resp({ erro: "Não deu para salvar agora." }, 500);
  return resp({ item: paraSite(data as Item) });
}

export async function DELETE(req: Request, ctx: Ctx) {
  const a = await abrir(req, ctx, true);
  if ("erro" in a) return a.erro;
  if (!a.id) return resp({ erro: "Informe o id do registro." }, 400);
  if (!a.admin) {
    const k = `${a.projeto}:${a.colecao}`;
    memoria.set(k, (memoria.get(k) ?? []).filter((x) => x.id !== a.id));
    return resp({ ok: true });
  }
  const { error } = await a.admin.from("code_dados").delete().eq("id", a.id).eq("projeto_id", a.projeto).eq("colecao", a.colecao);
  return error ? resp({ erro: "Não deu para apagar agora." }, 500) : resp({ ok: true });
}
