import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { getModel } from "@/lib/models";
import { serverEnv } from "@/lib/env";
import { hit } from "@/lib/ratelimit";
import { sameOrigin, isJson, lerJson, clientIp } from "@/lib/security";
import { isRecord } from "@/lib/validate";
import { planoDaConta } from "@/lib/plano-conta";
import { limitesDaConta, limitesDeRitmo } from "@/app/api/chat/limites";
import { completar } from "@/lib/ia-simples";
import { blocoInstrucoesEmpresa, equipeDaPessoa, SEM_UNIDADE, unidadeTravada } from "@/lib/equipe-espaco";
import { avisos, num, PERFIS, resumoParaIa, setor as achaSetor, SETORES, tipoDe, type PerfilId, type Registro, type SetorId } from "@/lib/empresa-setores";
import { log } from "@/lib/log";
import { gerarRelatorios, listarRelatorios, mesFechado, novoToken } from "@/lib/empresa-relatorios";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * Central da empresa (2.17.0). Com equipe, todos usam a mesma central; sem equipe, é só da pessoa.
 * GET → { espaco, gestor, equipe, unidadeTravada, config, registros, avisos }
 * POST { acao: "configurar", perfil, setores, restricoes }            (só gestor ou conta pessoal)
 *      { acao: "criar", setor, tipo, dados } | { acao: "criar", setor, tipo, lista: [dados...] } (importar planilha, até 500)
 *      { acao: "atualizar", id, dados } | { acao: "apagar", id }      (apagar: só gestor numa equipe)
 *      { acao: "nota", itens: [{ nome, codigo, quantidade, custo, unidade_medida }] } → entrada da nota fiscal no estoque
 *      { acao: "perguntar", setor, pedido, lang } → assistente do setor (lê os registros; mesma cota do chat)
 * Movimento de estoque (Entrada/Saída) muda a quantidade do produto de mesmo nome ou código.
 * Pessoa com unidade travada (restricoes: e-mail → unidade) só vê e grava registros daquela unidade.
 */
const MAX_REGISTROS = 5000;
const CAMPOS = "id, setor, tipo, dados, unidade, updated_at";
const resp = (b: unknown, status = 200) => Response.json(b, { status, headers: { "Cache-Control": "no-store" } });
const ID = /^[0-9a-f-]{36}$/i;

type Ctx = { equipeId: string | null; donoEspaco: string; gestor: boolean; unidade: string | null; nomeEquipe: string | null; instrucoes: string | null };

/** Limpa os dados pelo desenho do tipo: só campos conhecidos, números de verdade, datas AAAA-MM-DD, opções da lista. */
function limpar(setorId: string, tipo: string, v: unknown): Record<string, string | number | null> | null {
  const s = achaSetor(setorId);
  const t = s && tipoDe(s, tipo);
  if (!t || !isRecord(v)) return null;
  const out: Record<string, string | number | null> = {};
  for (const c of t.campos) {
    const x = v[c.id];
    let val: string | number | null = null;
    if (c.tipo === "numero" || c.tipo === "dinheiro") val = x === "" || x == null ? null : Math.round(num(x) * 100) / 100;
    else if (c.tipo === "mes") {
      // AAAA-MM, ou MM/AAAA vindo de planilha
      const t = typeof x === "string" ? x.trim() : "";
      const br = /^(\d{1,2})\/(\d{4})$/.exec(t);
      const m = br ? `${br[2]}-${br[1].padStart(2, "0")}` : t.slice(0, 7);
      val = /^\d{4}-(0[1-9]|1[0-2])$/.test(m) ? m : null;
    } else if (c.tipo === "data") val = typeof x === "string" && /^\d{4}-\d{2}-\d{2}$/.test(x) && !Number.isNaN(Date.parse(x)) ? x : null;
    else if (c.tipo === "opcao") val = typeof x === "string" && c.opcoes?.includes(x) ? x : null;
    else if (typeof x === "string" || typeof x === "number") val = String(x).trim().slice(0, c.tipo === "longo" ? 3000 : 200) || null;
    if (c.obrigatorio && (val === null || val === "")) return null;
    out[c.id] = val;
  }
  return out;
}

/** De qual unidade é o registro (para quem só vê a própria unidade). */
const unidadeDe = (setorId: string, d: Record<string, unknown>) =>
  (String((setorId === "unidades" ? d.nome : (d.unidade ?? d.local)) ?? "").trim().slice(0, 120) || null);

async function contexto() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser().catch(() => ({ data: { user: null } }));
  return { supabase, user, admin: createAdminClient() };
}

type Admin = NonNullable<ReturnType<typeof createAdminClient>>;

/**
 * Setores que valem para a rede inteira: só o gestor grava (auditoria 28/12, M2). A base de respostas do suporte
 * automático é lida pelo robô e repetida para todos os franqueados; a diretoria tem números da empresa toda.
 */
const soGestorGrava = (setor: string, tipo: string) => setor === "diretoria" || (setor === "suporte_rede" && tipo === "artigo");


async function espaco(admin: Admin, userId: string, _email?: string): Promise<Ctx> {
  const eq = await equipeDaPessoa(admin, userId);
  if (!eq) return { equipeId: null, donoEspaco: userId, gestor: true, unidade: null, nomeEquipe: null, instrucoes: null };
  const unidade = await unidadeTravada(admin, eq);
  return { equipeId: eq.id, donoEspaco: userId, gestor: eq.gestor, unidade, nomeEquipe: eq.nome, instrucoes: eq.instrucoes };
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any -- os construtores de consulta do Supabase têm tipos fundos demais para um filtro genérico
function doEspaco<Q>(q: Q, c: Ctx): Q {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  let x = q as any;
  x = c.equipeId ? x.eq("equipe_id", c.equipeId) : x.eq("dono", c.donoEspaco).is("equipe_id", null);
  if (c.unidade) x = x.eq("unidade", c.unidade);
  return x as Q;
}

async function lerConfig(admin: Admin, c: Ctx) {
  const q = admin.from("empresa_config").select("perfil, setores, restricoes, relatorio_auto, suporte_token");
  const { data } = c.equipeId ? await q.eq("equipe_id", c.equipeId).maybeSingle() : await q.eq("dono", c.donoEspaco).is("equipe_id", null).maybeSingle();
  return data as { perfil: PerfilId; setores: SetorId[]; restricoes: Record<string, string>; relatorio_auto: boolean; suporte_token: string | null } | null;
}

export async function GET() {
  const { user, admin } = await contexto();
  if (!user) return resp({ erro: "conta" }, 401);
  if (!admin) return resp({ erro: "servico" }, 503);
  const c = await espaco(admin, user.id, user.email);
  const config = await lerConfig(admin, c);
  const { data, error } = await doEspaco(admin.from("empresa_registros").select(CAMPOS).order("updated_at", { ascending: false }).limit(MAX_REGISTROS), c);
  if (error) {
    log.warn("empresa_ler_falhou", { err: error });
    return resp({ erro: "servico" }, 503);
  }
  const registros = (data ?? []) as Registro[];
  return resp({
    espaco: c.equipeId ? "equipe" : "pessoal",
    gestor: c.gestor,
    equipe: c.nomeEquipe,
    unidadeTravada: c.unidade === SEM_UNIDADE ? null : c.unidade,
    semUnidade: c.unidade === SEM_UNIDADE,
    config: config
      ? { perfil: config.perfil, setores: config.setores, restricoes: c.gestor ? config.restricoes : {}, relatorioAuto: !!config.relatorio_auto, suporteToken: c.gestor ? config.suporte_token : null }
      : null,
    // Relatórios dos franqueados: o gestor vê todos; quem só vê a própria unidade, só os dela.
    relatorios: config?.setores.includes("trafego") ? await listarRelatorios(admin, { equipe_id: c.equipeId, dono: c.donoEspaco }, c.unidade) : [],
    mesFechado: mesFechado(),
    registros,
    avisos: config ? avisos(registros, config.setores) : [],
  });
}

export async function POST(req: Request) {
  if (!sameOrigin(req)) return resp({ erro: "origem" }, 403);
  if (!isJson(req)) return resp({ erro: "formato" }, 415);
  if (!hit(`empresa:${clientIp(req)}`, 240, 10 * 60_000).ok) return resp({ erro: "devagar" }, 429);
  const { supabase, user, admin } = await contexto();
  if (!user) return resp({ erro: "conta" }, 401);
  if (!admin) return resp({ erro: "servico" }, 503);
  const corpo = await lerJson(req, 600_000);
  const raw = corpo.ok ? corpo.dados : null;
  if (!isRecord(raw)) return resp({ erro: "pedido" }, corpo.ok ? 400 : corpo.status);
  const c = await espaco(admin, user.id, user.email);
  if (c.unidade === SEM_UNIDADE) return resp({ erro: "sem_unidade" }, 403);
  const base = () => ({ equipe_id: c.equipeId, dono: c.donoEspaco, criado_por: user.id });

  if (raw.acao === "configurar") {
    if (!c.gestor) return resp({ erro: "so_gestor" }, 403);
    const perfil = PERFIS.find((p) => p.id === raw.perfil)?.id ?? "outro";
    const setores = (Array.isArray(raw.setores) ? raw.setores : []).filter((s): s is SetorId => typeof s === "string" && SETORES.some((x) => x.id === s));
    const restricoes: Record<string, string> = {};
    if (c.equipeId && isRecord(raw.restricoes))
      for (const [e, u] of Object.entries(raw.restricoes).slice(0, 200))
        if (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e) && typeof u === "string" && u.trim()) restricoes[e.toLowerCase().slice(0, 200)] = u.trim().slice(0, 120);
    const linha = { perfil, setores: setores.length ? [...new Set(setores)] : PERFIS.find((p) => p.id === perfil)!.setores, restricoes, updated_at: new Date().toISOString() };
    const atual = await lerConfig(admin, c);
    const q = atual
      ? doEspaco(admin.from("empresa_config").update(linha), { ...c, unidade: null })
      : admin.from("empresa_config").insert({ ...linha, equipe_id: c.equipeId, dono: c.donoEspaco });
    const { error } = await q;
    if (error) {
      log.warn("empresa_config_falhou", { err: error });
      return resp({ erro: "servico" }, 503);
    }
    return resp({ ok: true, config: linha });
  }

  if (raw.acao === "criar") {
    const setorId = String(raw.setor ?? "");
    const tipo = String(raw.tipo ?? "");
    const entrada = Array.isArray(raw.lista) ? raw.lista.slice(0, 500) : [raw.dados];
    const lista = entrada.map((d) => limpar(setorId, tipo, d)).filter((d): d is Record<string, string | number | null> => !!d);
    if (!lista.length) return resp({ erro: "pedido" }, 400);
    if (c.equipeId && !c.gestor && soGestorGrava(setorId, tipo)) return resp({ erro: "so_gestor" }, 403);
    const { count } = await doEspaco(admin.from("empresa_registros").select("id", { count: "exact", head: true }), { ...c, unidade: null });
    if ((count ?? 0) + lista.length > MAX_REGISTROS) return resp({ erro: "limite" }, 409);
    // Quem só vê a própria unidade não cadastra outra unidade da rede.
    if (c.unidade && setorId === "unidades" && lista.some((d) => d.nome !== c.unidade)) return resp({ erro: "so_gestor" }, 403);
    const linhas = lista.map((d) => {
      if (c.unidade && setorId !== "unidades") d.unidade = c.unidade;
      const unidade = c.unidade ?? unidadeDe(setorId, d);
      return { ...base(), setor: setorId, tipo, dados: d, unidade };
    });
    const { data, error } = await admin.from("empresa_registros").insert(linhas).select(CAMPOS);
    if (error) {
      log.warn("empresa_criar_falhou", { err: error });
      return resp({ erro: "servico" }, 503);
    }
    // Movimento de estoque muda a quantidade do produto.
    if (setorId === "estoque" && tipo === "movimento") for (const d of lista) await mexerEstoque(admin, c, String(d.produto ?? ""), d.tipo === "Saída" ? -num(d.quantidade) : num(d.quantidade));
    return resp({ registros: data ?? [] });
  }

  if (raw.acao === "nota") {
    const itens = (Array.isArray(raw.itens) ? raw.itens : []).slice(0, 300).filter(isRecord);
    if (!itens.length) return resp({ erro: "pedido" }, 400);
    const hoje = new Date().toISOString().slice(0, 10);
    let novos = 0;
    for (const it of itens) {
      const nome = String(it.nome ?? "").trim().slice(0, 200);
      const qtd = num(it.quantidade);
      if (!nome || !(qtd > 0)) continue;
      const achou = await mexerEstoque(admin, c, nome, qtd, String(it.codigo ?? "").trim() || null, num(it.custo) || null);
      if (!achou) {
        const d = limpar("estoque", "produto", { nome, codigo: it.codigo, quantidade: qtd, minimo: null, unidade_medida: it.unidade_medida, custo: it.custo, local: c.unidade ?? "" });
        if (d) {
          await admin.from("empresa_registros").insert({ ...base(), setor: "estoque", tipo: "produto", dados: d, unidade: c.unidade ?? unidadeDe("estoque", d) });
          novos++;
        }
      }
      const m = limpar("estoque", "movimento", { produto: nome, tipo: "Entrada", quantidade: qtd, data: hoje, obs: "Nota fiscal" });
      if (m) await admin.from("empresa_registros").insert({ ...base(), setor: "estoque", tipo: "movimento", dados: m, unidade: c.unidade });
    }
    return resp({ ok: true, novos });
  }

  if (raw.acao === "atualizar" || raw.acao === "apagar") {
    const id = typeof raw.id === "string" && ID.test(raw.id) ? raw.id : null;
    if (!id) return resp({ erro: "pedido" }, 400);
    const { data: atual } = await doEspaco(admin.from("empresa_registros").select("setor, tipo, dados").eq("id", id), c).maybeSingle();
    if (!atual) return resp({ erro: "nao_achei" }, 404);
    if (c.equipeId && !c.gestor && soGestorGrava(atual.setor, atual.tipo)) return resp({ erro: "so_gestor" }, 403);
    if (raw.acao === "apagar") {
      if (c.equipeId && !c.gestor) return resp({ erro: "so_gestor" }, 403);
      const { error } = await doEspaco(admin.from("empresa_registros").delete().eq("id", id), c);
      return error ? resp({ erro: "servico" }, 503) : resp({ ok: true });
    }
    const d = limpar(atual.setor, atual.tipo, raw.dados);
    if (!d) return resp({ erro: "pedido" }, 400);
    if (c.unidade && atual.setor !== "unidades") d.unidade = c.unidade;
    if (c.unidade && atual.setor === "unidades" && d.nome !== c.unidade) return resp({ erro: "so_gestor" }, 403);
    const { data, error } = await doEspaco(
      admin.from("empresa_registros").update({ dados: d, unidade: c.unidade ?? unidadeDe(atual.setor, d), updated_at: new Date().toISOString() }).eq("id", id),
      c,
    )
      .select(CAMPOS)
      .maybeSingle();
    if (error) return resp({ erro: "servico" }, 503);
    return data ? resp({ registro: data }) : resp({ erro: "nao_achei" }, 404);
  }

  // Relatório de tráfego de cada franqueado (2.21.0): gerar agora um mês, ou ligar o automático do dia 1.
  if (raw.acao === "relatorios") {
    if (!c.gestor) return resp({ erro: "so_gestor" }, 403);
    const mes = typeof raw.mes === "string" && /^\d{4}-(0[1-9]|1[0-2])$/.test(raw.mes) ? raw.mes : mesFechado();
    const e = { equipe_id: c.equipeId, dono: c.donoEspaco };
    try {
      const g = await gerarRelatorios(admin, e, mes, false);
      return resp({ ok: true, mes, prontos: g.prontos, relatorios: await listarRelatorios(admin, e, null) });
    } catch (err) {
      log.warn("empresa_relatorios_falhou", { err: String(err) });
      return resp({ erro: "servico" }, 503);
    }
  }
  // Troca o link de um relatório (o antigo para de abrir na hora): link vazado ou franqueado que saiu (auditoria L4).
  if (raw.acao === "relatorio_trocar_link") {
    if (!c.gestor) return resp({ erro: "so_gestor" }, 403);
    const id = typeof raw.id === "string" && /^[0-9a-f-]{36}$/i.test(raw.id) ? raw.id : null;
    if (!id) return resp({ erro: "pedido" }, 400);
    const token = novoToken();
    const { data, error } = await doEspaco(admin.from("empresa_relatorios").update({ token }).eq("id", id), { ...c, unidade: null }).select("id").maybeSingle();
    if (error) {
      log.warn("empresa_relatorio_link_falhou", { err: error });
      return resp({ erro: "servico" }, 503);
    }
    if (!data) return resp({ erro: "nao_achado" }, 404);
    return resp({ ok: true, id, token });
  }
  if (raw.acao === "relatorio_auto" || raw.acao === "suporte_link") {
    if (!c.gestor) return resp({ erro: "so_gestor" }, 403);
    if (!(await lerConfig(admin, c))) return resp({ erro: "pedido" }, 400);
    const mudar = raw.acao === "relatorio_auto" ? { relatorio_auto: raw.ligado === true } : { suporte_token: raw.desligar === true ? null : novoToken() };
    const { error } = await doEspaco(admin.from("empresa_config").update({ ...mudar, updated_at: new Date().toISOString() }), { ...c, unidade: null });
    if (error) {
      log.warn("empresa_config_falhou", { err: error });
      return resp({ erro: "servico" }, 503);
    }
    return resp({ ok: true, ...mudar });
  }

  if (raw.acao === "perguntar") {
    const s = achaSetor(String(raw.setor ?? ""));
    const pedido = typeof raw.pedido === "string" ? raw.pedido.trim().slice(0, 4000) : "";
    if (!s || pedido.length < 3) return resp({ erro: "pedido" }, 400);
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
    const config = await lerConfig(admin, c);
    // A diretoria lê todos os setores ligados (resumo executivo); os outros, só o próprio setor.
    const ligados = s.id === "diretoria" ? (config?.setores ?? []).map((x) => achaSetor(x)).filter((x): x is NonNullable<typeof x> => !!x) : [s];
    const { data: regs } = await doEspaco(
      admin.from("empresa_registros").select(CAMPOS).in("setor", ligados.map((x) => x.id)).order("updated_at", { ascending: false }).limit(3000),
      c,
    );
    const lidos = (regs ?? []) as Registro[];
    const registrosTexto =
      ligados.length > 1
        ? ligados.map((x) => { const t = resumoParaIa(x, lidos, 6_000); return t ? `# ${x.nome}\n${t}` : ""; }).filter(Boolean).join("\n\n").slice(0, 40_000)
        : resumoParaIa(s, lidos);
    const perfil = PERFIS.find((p) => p.id === config?.perfil)?.nome ?? "empresa";
    const hoje = new Date().toISOString().slice(0, 10);
    let custo = 0;
    let status = "ok";
    let texto = "";
    try {
      const r = await completar({
        modelo: modelo.openRouterId,
        maxTokens: 2500,
        temperatura: 0.3,
        signal: AbortSignal.any([AbortSignal.timeout(45_000), req.signal]),
        mensagens: [
          {
            role: "system",
            content: `You are the "${s.nome}" assistant inside Aura, helping a company of type "${perfil}"${c.unidade ? ` (this person only manages the unit "${c.unidade}")` : ""}. Today is ${hoje}.
Use ONLY the records below as facts. Do the math carefully and show totals. Never invent numbers, names, prices or dates that are not in the records; when something is missing, say what to fill in.
Be practical: short sections, tables when they help, clear next actions. Write in ${raw.lang === "en" ? "English" : "Brazilian Portuguese"}.${blocoInstrucoesEmpresa(c.nomeEquipe ?? "", c.instrucoes)}

RECORDS (fields separated by |):
${registrosTexto || "(no records yet)"}${s.id === "trafego" || ligados.some((x) => x.id === "trafego") ? `\n\nMetrics: CTR = clicks/impressions, CPC = spend/clicks, CPL = spend/leads, cost per MQL = spend/MQL, ROAS = revenue/spend, CAC = spend/sales. MQL and SQL are separate counts; never divide one by the other.` : ""}`,
          },
          { role: "user", content: pedido },
        ],
      });
      custo = r.custo;
      texto = r.texto.trim();
      if (!texto) status = "error";
    } catch (err) {
      status = "error";
      log.warn("empresa_perguntar_falhou", { err: String(err) });
    } finally {
      const { error } = await admin.from("model_requests").insert({ user_id: user.id, kind: "empresa", requested_mode: modelo.id, route_category: "general", provider: modelo.provider, model: modelo.openRouterId, prompt_tokens: 0, completion_tokens: 0, estimated_cost: custo, status });
      if (error) log.warn("empresa_registro_falhou", { err: error });
    }
    if (status !== "ok") return resp({ erro: "falhou" }, 502);
    return resp({ texto });
  }

  return resp({ erro: "pedido" }, 400);
}

/** Soma (ou tira) do produto com o mesmo código ou nome. Devolve false se não achou o produto. */
async function mexerEstoque(admin: Admin, c: Ctx, nome: string, delta: number, codigo: string | null = null, custo: number | null = null): Promise<boolean> {
  if (!nome && !codigo) return false;
  const { data } = await doEspaco(admin.from("empresa_registros").select("id, dados").eq("setor", "estoque").eq("tipo", "produto").limit(5000), c);
  const alvo = (data ?? []).find((r) => {
    const d = r.dados as Record<string, unknown>;
    return (codigo && String(d.codigo ?? "").trim() === codigo) || String(d.nome ?? "").trim().toLowerCase() === nome.trim().toLowerCase();
  });
  if (!alvo) return false;
  const d = { ...(alvo.dados as Record<string, unknown>) };
  d.quantidade = Math.round((num(d.quantidade) + delta) * 100) / 100;
  if (custo) d.custo = custo;
  await admin.from("empresa_registros").update({ dados: d, updated_at: new Date().toISOString() }).eq("id", alvo.id);
  return true;
}
