import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { getModel } from "@/lib/models";
import { serverEnv } from "@/lib/env";
import { hit } from "@/lib/ratelimit";
import { sameOrigin, isJson, lerJson, clientIp } from "@/lib/security";
import { isRecord } from "@/lib/validate";
import { planoDaConta } from "@/lib/plano-conta";
import { limitesDaConta, limitesDeRitmo } from "@/app/api/chat/limites";
import { completar, extrairJson } from "@/lib/ia-simples";
import { equipeDaPessoa, unidadeTravada } from "@/lib/equipe-espaco";

/**
 * Franqueado travado numa unidade não vê o quadro da rede inteira (auditoria 28/12, M2): só as tarefas que ele criou
 * ou que estão com o e-mail dele como responsável. Devolve o filtro do PostgREST, ou null quando vê tudo.
 */
async function soAsMinhas(admin: NonNullable<ReturnType<typeof createAdminClient>>, eq: Awaited<ReturnType<typeof equipeDaPessoa>>, userId: string): Promise<string | null> {
  if (!eq || !(await unidadeTravada(admin, eq))) return null;
  const e = eq.emailConvite && /^[^\s@,()"]+@[^\s@,()"]+$/.test(eq.emailConvite) ? `,responsavel.eq.${eq.emailConvite}` : "";
  return `dono.eq.${userId}${e}`;
}
import { log } from "@/lib/log";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * Quadro de tarefas. Com equipe (Business), todos da equipe veem e mexem nas mesmas tarefas; sem equipe, são só suas.
 * GET → { espaco, equipe, pessoas, tarefas }
 * POST { acao: "criar", tarefas: [...] } | { acao: "atualizar", id, ...campos } | { acao: "apagar", id }
 *      | { acao: "extrair", texto, lang } → sugestões de tarefas lidas pela IA (não grava; a pessoa confirma e cria).
 * Tudo passa pelo servidor com a chave de serviço; a tabela não aceita escrita direta do navegador.
 */
const MAX_TAREFAS = 500;
const STATUS = ["a_fazer", "fazendo", "feito"] as const;
const PRIORIDADES = ["baixa", "media", "alta"] as const;
const CAMPOS = "id, titulo, descricao, responsavel, status, prioridade, area, prazo, origem, created_at";
const resp = (b: unknown, status = 200) => Response.json(b, { status, headers: { "Cache-Control": "no-store" } });

type Tarefa = { titulo: string; descricao: string | null; responsavel: string | null; prioridade: (typeof PRIORIDADES)[number]; area: string | null; prazo: string | null };

const texto = (v: unknown, max: number) => {
  const s = typeof v === "string" ? v.replace(/\s+/g, " ").trim().slice(0, max) : "";
  return s || null;
};
const data = (v: unknown) => (typeof v === "string" && /^\d{4}-\d{2}-\d{2}$/.test(v) && !Number.isNaN(Date.parse(v)) ? v : null);
const umDe = <T extends string>(v: unknown, lista: readonly T[], padrao: T): T => (lista.includes(v as T) ? (v as T) : padrao);

function limparTarefa(v: unknown): Tarefa | null {
  if (!isRecord(v)) return null;
  const titulo = texto(v.titulo, 200);
  if (!titulo) return null;
  return {
    titulo,
    descricao: typeof v.descricao === "string" ? v.descricao.trim().slice(0, 2000) || null : null,
    responsavel: texto(v.responsavel, 200),
    prioridade: umDe(v.prioridade, PRIORIDADES, "media"),
    area: texto(v.area, 40),
    prazo: data(v.prazo),
  };
}

async function contexto() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser().catch(() => ({ data: { user: null } }));
  return { supabase, user, admin: createAdminClient() };
}

export async function GET() {
  const { user, admin } = await contexto();
  if (!user) return resp({ erro: "conta" }, 401);
  if (!admin) return resp({ erro: "servico" }, 503);
  const eq = await equipeDaPessoa(admin, user.id);
  const minhas = await soAsMinhas(admin, eq, user.id);
  let q = admin.from("tarefas").select(CAMPOS).order("created_at", { ascending: false }).limit(MAX_TAREFAS);
  if (minhas) q = q.or(minhas);
  const { data: tarefas, error } = eq ? await q.eq("equipe_id", eq.id) : await q.eq("dono", user.id).is("equipe_id", null);
  if (error) {
    log.warn("tarefas_ler_falhou", { err: error });
    return resp({ erro: "servico" }, 503);
  }
  let pessoas: string[] = [];
  if (eq && minhas) pessoas = eq.emailConvite ? [eq.emailConvite] : [];
  else if (eq) {
    const { data: m } = await admin.from("equipe_membros").select("email").eq("equipe_id", eq.id).eq("status", "ativo");
    pessoas = (m ?? []).map((x) => x.email).filter(Boolean);
  }
  return resp({ espaco: eq ? "equipe" : "pessoal", equipe: eq?.nome ?? null, pessoas, tarefas: tarefas ?? [] });
}

export async function POST(req: Request) {
  if (!sameOrigin(req)) return resp({ erro: "origem" }, 403);
  if (!isJson(req)) return resp({ erro: "formato" }, 415);
  if (!hit(`tarefas:${clientIp(req)}`, 120, 10 * 60_000).ok) return resp({ erro: "devagar" }, 429);
  const { supabase, user, admin } = await contexto();
  if (!user) return resp({ erro: "conta" }, 401);
  if (!admin) return resp({ erro: "servico" }, 503);
  const corpo = await lerJson(req, 40_000);
  const raw = corpo.ok ? corpo.dados : null;
  if (!isRecord(raw)) return resp({ erro: "pedido" }, corpo.ok ? 400 : corpo.status);
  const eq = await equipeDaPessoa(admin, user.id);
  /** Só mexe em tarefas do próprio espaço (equipe ou pessoal). */
  // eslint-disable-next-line @typescript-eslint/no-explicit-any -- os construtores de consulta do Supabase têm tipos fundos demais para um filtro genérico
  const minhas = await soAsMinhas(admin, eq, user.id);
  const doEspaco = <Q,>(q: Q): Q => {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    let x = q as any;
    x = eq ? x.eq("equipe_id", eq.id) : x.eq("dono", user.id).is("equipe_id", null);
    if (minhas) x = x.or(minhas);
    return x as Q;
  };

  if (raw.acao === "criar") {
    const lista = (Array.isArray(raw.tarefas) ? raw.tarefas : []).slice(0, 30).map(limparTarefa).filter((t): t is Tarefa => !!t);
    if (!lista.length) return resp({ erro: "pedido" }, 400);
    const { count } = await doEspaco(admin.from("tarefas").select("id", { count: "exact", head: true }));
    if ((count ?? 0) + lista.length > MAX_TAREFAS) return resp({ erro: "limite" }, 409);
    const origem = raw.origem === "ia" ? "ia" : "manual";
    const { data: novas, error } = await admin
      .from("tarefas")
      .insert(lista.map((t) => ({ ...t, equipe_id: eq?.id ?? null, dono: user.id, origem })))
      .select(CAMPOS);
    if (error) {
      log.warn("tarefas_criar_falhou", { err: error });
      return resp({ erro: "servico" }, 503);
    }
    return resp({ tarefas: novas ?? [] });
  }

  if (raw.acao === "atualizar" || raw.acao === "apagar") {
    const id = typeof raw.id === "string" && /^[0-9a-f-]{36}$/i.test(raw.id) ? raw.id : null;
    if (!id) return resp({ erro: "pedido" }, 400);
    if (raw.acao === "apagar") {
      const { error } = await doEspaco(admin.from("tarefas").delete().eq("id", id));
      return error ? resp({ erro: "servico" }, 503) : resp({ ok: true });
    }
    const mudar: Record<string, unknown> = { updated_at: new Date().toISOString() };
    if ("status" in raw) mudar.status = umDe(raw.status, STATUS, "a_fazer");
    if ("prioridade" in raw) mudar.prioridade = umDe(raw.prioridade, PRIORIDADES, "media");
    if ("titulo" in raw) {
      const t = texto(raw.titulo, 200);
      if (!t) return resp({ erro: "pedido" }, 400);
      mudar.titulo = t;
    }
    if ("descricao" in raw) mudar.descricao = typeof raw.descricao === "string" ? raw.descricao.trim().slice(0, 2000) || null : null;
    if ("responsavel" in raw) mudar.responsavel = texto(raw.responsavel, 200);
    if ("area" in raw) mudar.area = texto(raw.area, 40);
    if ("prazo" in raw) mudar.prazo = data(raw.prazo);
    const { data: t, error } = await doEspaco(admin.from("tarefas").update(mudar).eq("id", id)).select(CAMPOS).maybeSingle();
    if (error) return resp({ erro: "servico" }, 503);
    return t ? resp({ tarefa: t }) : resp({ erro: "nao_achei" }, 404);
  }

  if (raw.acao === "extrair") {
    const entrada = typeof raw.texto === "string" ? raw.texto.trim().slice(0, 12_000) : "";
    if (entrada.length < 10) return resp({ erro: "pedido" }, 400);
    let chave: string | null | undefined;
    try {
      chave = serverEnv().openRouterApiKey;
    } catch {
      chave = undefined;
    }
    if (!chave) return resp({ erro: "servico" }, 503);
    const conta = await planoDaConta(supabase, user.id);
    if (conta.erroTabela) return resp({ erro: "servico" }, 503);
    const { bloqueio } = await limitesDaConta(supabase, user.id, conta);
    const ritmo = bloqueio ? null : await limitesDeRitmo(supabase, admin, user.id, conta.limites, null);
    const b = bloqueio ?? ritmo;
    if (b) return resp({ erro: b.code }, b.status);
    const modelo = getModel("gemini-flash") ?? getModel("gpt-mini");
    if (!modelo) return resp({ erro: "servico" }, 503);
    const hoje = new Date().toISOString().slice(0, 10);
    let pessoas: string[] = [];
    if (eq && minhas) pessoas = eq.emailConvite ? [eq.emailConvite] : [];
    else if (eq) {
      const { data: m } = await admin.from("equipe_membros").select("email").eq("equipe_id", eq.id).eq("status", "ativo");
      pessoas = (m ?? []).map((x) => x.email);
    }
    let custo = 0;
    let status = "ok";
    let sugestoes: Tarefa[] = [];
    try {
      const r = await completar({
        modelo: modelo.openRouterId,
        maxTokens: 1500,
        temperatura: 0.1,
        signal: AbortSignal.any([AbortSignal.timeout(25_000), req.signal]),
        mensagens: [
          {
            role: "system",
            content: `You turn meeting notes, briefings, e-mails or campaign reports into a clear task list for a company team.
Return ONLY JSON: {"tarefas":[{"titulo":"short action starting with a verb","descricao":"optional detail","responsavel":"name or e-mail if the text says who, else null","prioridade":"baixa|media|alta","area":"short area like Tráfego pago, Conteúdo, Comercial, Financeiro, or null","prazo":"YYYY-MM-DD or null"}]}
Rules: at most 20 tasks; only tasks the text really implies; never invent people or dates. Today is ${hoje}; turn relative dates ("next Friday") into real dates. ${pessoas.length ? `Team e-mails: ${pessoas.join(", ")}. Use one of them as responsavel only when the text clearly names that person.` : ""} Write titles and descriptions in ${raw.lang === "en" ? "English" : "Brazilian Portuguese"}.`,
          },
          { role: "user", content: entrada },
        ],
      });
      custo = r.custo;
      const j = extrairJson<{ tarefas?: unknown[] }>(r.texto);
      sugestoes = (j?.tarefas ?? []).slice(0, 20).map(limparTarefa).filter((t): t is Tarefa => !!t);
    } catch (err) {
      status = "error";
      log.warn("tarefas_extrair_falhou", { err: String(err) });
    } finally {
      const { error } = await admin.from("model_requests").insert({ user_id: user.id, kind: "tarefas", requested_mode: modelo.id, route_category: "general", provider: modelo.provider, model: modelo.openRouterId, prompt_tokens: 0, completion_tokens: 0, estimated_cost: custo, status });
      if (error) log.warn("tarefas_registro_falhou", { err: error });
    }
    if (status !== "ok") return resp({ erro: "falhou" }, 502);
    return resp({ sugestoes });
  }

  return resp({ erro: "pedido" }, 400);
}
