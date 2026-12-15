/**
 * Leituras da API administrativa (contrato v1, docs/API-ADMIN.md). Sempre com a chave de serviço, sempre filtrando
 * por user_id. Nunca sai conteúdo de conversa, IP, telefone, token, instruções da empresa nem arquivos do Aura Code.
 */
import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { ErroAdmin, type Contexto } from "@/lib/admin-api/guarda";
import { custoEmCentavos, dolarDoPainel, fechar, mesDoPedido, periodo, usdDaImagem } from "@/lib/admin-api/contas";
import { getModelByOpenRouterId } from "@/lib/models";
import { TOLERANCIA_CARTAO_DIAS, TOLERANCIA_VENCIMENTO_DIAS, assinaturaVale } from "@/lib/plans";
import { EMPRESA_MIN_ASSENTOS, precoPorPessoa } from "@/lib/precos";
import { PLANOS_STUDIO } from "@/lib/studio";
import { saldoStudio } from "@/lib/studio-servidor";
import { uuidOrNull } from "@/lib/validate";

export type Conta = { id: string; email: string | null };
export type Plano = "free" | "pro" | "business";

export type ClienteNaLista = {
  id: string; email: string | null; nome: string | null; criadoEm: string; plano: Plano;
  vence: string | null; cartao: boolean; studioPlano: string | null; saldoStudio: number;
};
export type Clientes = { total: number; pagina: number; porPagina: 50; itens: ClienteNaLista[] };

type Membro = { email: string; papel: "gestor" | "membro"; status: "convidado" | "ativo" };
export type Ficha = {
  conta: { id: string; email: string | null; nome: string | null; criadoEm: string };
  chat: { plano: Plano; efetivo: Plano; status: string; vence: string | null; cartao: boolean; viaEquipe: boolean; proximaRecarga: string | null };
  studio: {
    plano: string | null; status: string | null; ciclo: "mensal" | "anual" | null; combo: boolean; vence: string | null; cartao: boolean; saldo: number;
    extrato: { id: number; delta: number; motivo: string; ref: string; valorCentavos: number | null; em: string; expiraEm: string | null }[];
  };
  assinaturasCartao: { id: string; produto: string; status: string; criadaEm: string; atualizadaEm: string }[];
  pagamentos: { id: string; status: string; produto: string; em: string }[];
  uso: { mes: { pedidos: number; custoUsd: number }; dias: { dia: string; pedidos: number; custoUsd: number }[] };
  equipe: null | { papel: "gestor" | "membro"; nome: string; assentos: number; usados: number; empresa: boolean; membros?: Membro[] };
  indicacao: { codigo: string | null; indicadoPor: Conta | null; paga: boolean };
  whatsapp: boolean;
  code: { projetos: number; publicados: number };
  acoes: { id: number; em: string; acao: string; operador: string | null; pedido: unknown; status: number | null; resultado: unknown }[];
};

const POR_PAGINA = 50 as const;
const MAX_BUSCA = 80;
const MAX_PAGINA = 100_000;
const PLANOS: readonly string[] = ["free", "pro", "business"];

const planoDe = (v: unknown): Plano => (v === "pro" || v === "business" ? v : "free");

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Linha = Record<string, any>;
type Resposta = { data: unknown; error: { message: string } | null };

/** Resultado de uma consulta do PostgREST: devolve os dados ou lança (vira 500 "interno", sem detalhe). */
function ler(r: Resposta, onde: string): Linha | null {
  if (r.error) throw new Error(`${onde}: ${r.error.message}`);
  return (r.data as Linha | null) ?? null;
}
function lista<T = Linha>(r: Resposta, onde: string): T[] {
  if (r.error) throw new Error(`${onde}: ${r.error.message}`);
  return (r.data as T[] | null) ?? [];
}

/** Número do parâmetro `pagina` (1 em diante). */
function paginaDe(url: URL): number {
  const bruto = url.searchParams.get("pagina");
  if (bruto === null || bruto === "") return 1;
  const n = Number(bruto);
  if (!Number.isInteger(n) || n < 1 || n > MAX_PAGINA) throw new ErroAdmin(400, "invalido", "Página inválida.");
  return n;
}

// ---------------------------------------------------------------- lista

type LinhaLista = {
  id: string; email: string | null; nome: string | null; criado_em: string; plano: string; vence: string | null; cartao: boolean;
  studio_plano: string | null; saldo_studio: number; total: number | string;
};

export async function listarClientes(c: Contexto): Promise<Clientes> {
  const busca = (c.url.searchParams.get("busca") ?? "").replace(/\u0000/g, "").trim().slice(0, MAX_BUSCA);
  if (busca && (busca.length < 2 || !busca.replace(/[%_\\\s]/g, ""))) {
    throw new ErroAdmin(400, "invalido", "A busca precisa de pelo menos 2 caracteres (curingas como % e _ não contam).");
  }
  const plano = (c.url.searchParams.get("plano") ?? "").trim();
  if (plano && !PLANOS.includes(plano)) throw new ErroAdmin(400, "invalido", "Plano inválido. Use free, pro ou business.");
  const pagina = paginaDe(c.url);

  const chamar = (limite: number, offset: number) =>
    c.admin.rpc("admin_clientes", {
      p_busca: busca, p_plano: plano, p_limite: limite, p_offset: offset,
      p_tol: TOLERANCIA_VENCIMENTO_DIAS, p_tol_cartao: TOLERANCIA_CARTAO_DIAS,
    });
  const linhas = lista<LinhaLista>(await chamar(POR_PAGINA, (pagina - 1) * POR_PAGINA), "admin_clientes");
  let total = linhas.length ? Number(linhas[0].total) : 0;
  if (!linhas.length && pagina > 1) {
    // Página além do fim: a contagem vem junto das linhas, então pede a primeira só para saber o total.
    const primeira = lista<LinhaLista>(await chamar(1, 0), "admin_clientes");
    total = primeira.length ? Number(primeira[0].total) : 0;
  }
  return {
    total, pagina, porPagina: POR_PAGINA,
    itens: linhas.map((l) => ({
      id: l.id, email: l.email, nome: l.nome, criadoEm: l.criado_em, plano: planoDe(l.plano), vence: l.vence, cartao: !!l.cartao,
      studioPlano: l.studio_plano, saldoStudio: Number(l.saldo_studio ?? 0),
    })),
  };
}

// ---------------------------------------------------------------- ficha

async function contaPorId(admin: SupabaseClient, id: string): Promise<Conta | null> {
  const p = ler(await admin.from("profiles").select("id, email").eq("id", id).maybeSingle(), "profiles");
  return p ? { id: p.id as string, email: (p.email as string | null) ?? null } : null;
}

async function equipeDaConta(admin: SupabaseClient, id: string): Promise<Ficha["equipe"]> {
  const agora = Date.now();
  const usadosDe = (ms: { status: string; convite_expira: string | null }[]) =>
    ms.filter((m) => m.status === "ativo" || (m.convite_expira && new Date(m.convite_expira).getTime() > agora)).length;

  const dona = ler(await admin.from("equipes").select("id, nome, assentos").eq("dono", id).maybeSingle(), "equipes");
  let equipe = dona;
  let papel: "gestor" | "membro" = "gestor";
  if (!equipe) {
    const m = ler(await admin.from("equipe_membros").select("equipe_id").eq("user_id", id).eq("status", "ativo").maybeSingle(), "equipe_membros");
    if (!m) return null;
    equipe = ler(await admin.from("equipes").select("id, nome, assentos").eq("id", m.equipe_id as string).maybeSingle(), "equipes");
    if (!equipe) return null;
    papel = "membro";
  }
  const membros = lista(
    await admin.from("equipe_membros").select("email, papel, status, convite_expira").eq("equipe_id", equipe.id as string).order("created_at"),
    "equipe_membros",
  ) as { email: string; papel: "gestor" | "membro"; status: "convidado" | "ativo"; convite_expira: string | null }[];
  const assentos = Number(equipe.assentos ?? 1);
  const saida: NonNullable<Ficha["equipe"]> = {
    papel, nome: String(equipe.nome ?? ""), assentos, usados: usadosDe(membros), empresa: assentos >= EMPRESA_MIN_ASSENTOS,
  };
  if (papel === "gestor") saida.membros = membros.map((m) => ({ email: m.email, papel: m.papel, status: m.status }));
  return saida;
}

export async function fichaDoCliente(c: Contexto, id: string): Promise<Ficha> {
  const alvo = uuidOrNull(id);
  if (!alvo) throw new ErroAdmin(400, "invalido", "Conta inválida.");
  const a = c.admin;
  const perfil = ler(await a.from("profiles").select("id, email, full_name, created_at").eq("id", alvo).maybeSingle(), "profiles");
  if (!perfil) throw new ErroAdmin(404, "nao_encontrado", "Conta não encontrada.");

  const hoje = new Date();
  const inicioMes = `${hoje.toISOString().slice(0, 7)}-01`;
  // Últimos 30 dias = hoje e os 29 anteriores (30 datas, UTC), sem contar o 31º dia.
  const ha30 = new Date(hoje.getTime() - 29 * 86_400_000).toISOString().slice(0, 10);
  const desde = inicioMes < ha30 ? inicioMes : ha30;

  const [sub, efetivo, studioAss, saldo, extrato, cartoes, pagamentos, usos, equipe, perfilStudio, zap, projetos, publicados, acoes] = await Promise.all([
    a.from("subscriptions").select("plan, status, current_period_end, provider_subscription_id, proxima_recarga").eq("user_id", alvo).maybeSingle(),
    a.rpc("admin_plano_efetivo", { p_user: alvo, p_tol: TOLERANCIA_VENCIMENTO_DIAS, p_tol_cartao: TOLERANCIA_CARTAO_DIAS }),
    a.from("studio_assinaturas").select("plano, status, ciclo, combo, current_period_end, provider_subscription_id").eq("user_id", alvo).maybeSingle(),
    saldoStudio(a, alvo),
    a.from("studio_creditos").select("id, delta, motivo, ref, valor_centavos, created_at, expira_em").eq("user_id", alvo).order("id", { ascending: false }).limit(50),
    a.from("assinaturas_mp").select("preapproval_id, produto, status, created_at, updated_at").eq("user_id", alvo).order("created_at", { ascending: false }).limit(50),
    a.from("pagamentos_mp").select("payment_id, status, produto, created_at").eq("user_id", alvo).order("created_at", { ascending: false }).limit(50),
    a.from("usage").select("day, requests, estimated_cost").eq("user_id", alvo).gte("day", desde).order("day", { ascending: false }),
    equipeDaConta(a, alvo),
    a.from("studio_perfil").select("codigo, indicado_por, indicacao_paga").eq("user_id", alvo).maybeSingle(),
    a.from("whatsapp_vinculos").select("verificado_em").eq("user_id", alvo).maybeSingle(),
    a.from("code_projetos").select("id", { count: "exact", head: true }).eq("user_id", alvo),
    a.from("code_projetos").select("id", { count: "exact", head: true }).eq("user_id", alvo).not("publicado_em", "is", null),
    a.from("admin_auditoria").select("id, em, acao, operador, pedido, status, resultado").eq("alvo", alvo).eq("tipo", "acao").order("id", { ascending: false }).limit(20),
  ]);

  const s = ler(sub, "subscriptions");
  const planoProprio = planoDe(s?.plan);
  const ef = planoDe(ler(efetivo, "admin_plano_efetivo"));
  const propriaVale = planoProprio === "business" && assinaturaVale(s);
  const sa = ler(studioAss, "studio_assinaturas");
  const ps = ler(perfilStudio, "studio_perfil");
  const indicador = ps?.indicado_por ? await contaPorId(a, ps.indicado_por as string) : null;

  const dias = lista(usos, "usage").map((u) => ({ dia: String(u.day), pedidos: Number(u.requests ?? 0), custoUsd: Number(u.estimated_cost ?? 0) }));
  const doMes = dias.filter((d) => d.dia >= inicioMes);

  return {
    conta: { id: perfil.id as string, email: (perfil.email as string | null) ?? null, nome: (perfil.full_name as string | null) ?? null, criadoEm: perfil.created_at as string },
    chat: {
      plano: planoProprio, efetivo: ef, status: s?.status ?? "active", vence: (s?.current_period_end as string | null) ?? null,
      cartao: planoProprio !== "free" && !!s?.provider_subscription_id, viaEquipe: ef === "business" && !propriaVale,
      proximaRecarga: (s?.proxima_recarga as string | null) ?? null,
    },
    studio: {
      plano: (sa?.plano as string | null) ?? null, status: (sa?.status as string | null) ?? null,
      ciclo: sa ? (sa.ciclo === "anual" ? "anual" : "mensal") : null, combo: !!sa?.combo,
      vence: (sa?.current_period_end as string | null) ?? null, cartao: !!sa?.provider_subscription_id, saldo,
      extrato: lista(extrato, "studio_creditos").map((e) => ({
        id: Number(e.id), delta: Number(e.delta), motivo: e.motivo as string, ref: e.ref as string,
        valorCentavos: e.valor_centavos === null || e.valor_centavos === undefined ? null : Number(e.valor_centavos),
        em: e.created_at as string, expiraEm: (e.expira_em as string | null) ?? null,
      })),
    },
    assinaturasCartao: lista(cartoes, "assinaturas_mp").map((x) => ({
      id: x.preapproval_id as string, produto: x.produto as string, status: x.status as string, criadaEm: x.created_at as string, atualizadaEm: x.updated_at as string,
    })),
    pagamentos: lista(pagamentos, "pagamentos_mp").map((x) => ({ id: x.payment_id as string, status: x.status as string, produto: x.produto as string, em: x.created_at as string })),
    uso: {
      mes: { pedidos: doMes.reduce((t, d) => t + d.pedidos, 0), custoUsd: doMes.reduce((t, d) => t + d.custoUsd, 0) },
      dias: dias.filter((d) => d.dia >= ha30),
    },
    equipe,
    indicacao: { codigo: (ps?.codigo as string | null) ?? null, indicadoPor: indicador, paga: !!ps?.indicacao_paga },
    whatsapp: !!ler(zap, "whatsapp_vinculos")?.verificado_em,
    code: { projetos: projetos.count ?? 0, publicados: publicados.count ?? 0 },
    acoes: lista(acoes, "admin_auditoria").map((x) => ({
      id: Number(x.id), em: x.em as string, acao: x.acao as string, operador: (x.operador as string | null) ?? null,
      pedido: x.pedido ?? null, status: x.status === null ? null : Number(x.status), resultado: x.resultado ?? null,
    })),
  };
}

// ---------------------------------------------------------------- dinheiro e uso

type Dinheiro = { custoCentavos: number; taxasCentavos: number; lucroCentavos: number };
export type LinhaLucro = {
  plano: "visitante" | Plano | "studio"; nome: string; contas: number; lugares: number;
  receitaCentavos: number; receitaEstimada: boolean; pedidos: number;
  custoUsd: number; custoStudioUsd: number; custoCentavos: number; taxasCentavos: number; lucroCentavos: number;
};
export type Lucro = {
  mes: string; dolar: number; linhas: LinhaLucro[];
  total: { receitaCentavos: number; custoCentavos: number; taxasCentavos: number; lucroCentavos: number };
};
export type Uso = {
  de: string; ate: string; dolar: number;
  total: { pedidos: number; erros: number; custoUsd: number; custoCentavos: number };
  modelos: { provider: string | null; model: string | null; rotulo: string; pedidos: number; erros: number; promptTokens: number; completionTokens: number; custoUsd: number; custoCentavos: number }[];
  tipos: { tipo: string; rotulo: string; pedidos: number; custoUsd: number; custoCentavos: number }[];
  dias: { dia: string; pedidos: number; custoUsd: number }[];
};
export type Studio = {
  dolar: number;
  meses: ({
    mes: string; receitaCentavos: number; creditosDoPlano: number; custoUsd: number;
    vendidos: number; usados: number; vencidos: number; videos: number; imagens: number; falhas: number;
  } & Dinheiro)[];
  assinantes: { plano: string; mensal: number; anual: number; combo: number }[];
  porModelo: { modelo: string; videos: number }[];
  porModeloDeImagem: { modelo: string; imagens: number }[];
};

const NOMES_LUCRO: Record<LinhaLucro["plano"], string> = { visitante: "Visitante", free: "Grátis", pro: "Pro", business: "Business", studio: "Studio" };
const ROTULOS_TIPO: Record<string, string> = {
  chat: "Chat", compare: "Comparar", synthesis: "Síntese", divergencia: "Divergência", whatsapp: "WhatsApp", code: "Aura Code", tarefas: "Tarefas",
};
const MAX_DIAS_USO = 92;
const PADRAO_DIAS_USO = 30;
const MESES_STUDIO = 6;
const num = (v: unknown) => Number(v ?? 0) || 0;

/** Assinaturas do Studio (planos antigos e combo) que ainda valem, pela regra de lib/plans.ts. */
async function assinaturasStudioValendo(c: Contexto) {
  // Pré-filtro no banco (ativa e sem vencimento ou vencida há menos que a maior tolerância), a regra fina em assinaturaVale.
  const corte = new Date(Date.now() - Math.max(TOLERANCIA_CARTAO_DIAS, TOLERANCIA_VENCIMENTO_DIAS) * 86_400_000).toISOString();
  const linhas = lista(
    await c.admin
      .from("studio_assinaturas")
      .select("plano, status, ciclo, combo, current_period_end, provider_subscription_id")
      .eq("status", "active")
      .or(`current_period_end.is.null,current_period_end.gt.${corte}`),
    "studio_assinaturas",
  ) as { plano: string; status: string; ciclo: string; combo: boolean; current_period_end: string | null; provider_subscription_id: string | null }[];
  const agora = new Date();
  return linhas.filter((a) => assinaturaVale(a, agora));
}

/** Último dia (AAAA-MM-DD) do mês AAAA-MM. */
function fimDoMes(mes: string): string {
  const [ano, m] = mes.split("-").map(Number);
  return new Date(Date.UTC(ano, m, 0)).toISOString().slice(0, 10);
}

type LinhaChat = { plano: string; contas: number; lugares: number; lugares_empresa: number; contas_combo: number; pedidos: number | string; custo_usd: number | string; custo_studio_usd: number | string };

/**
 * Lucro por plano no mês (?mes=AAAA-MM). A receita do chat é estimada (a Aura não guarda o valor pago nem o ciclo do
 * plano do chat): lugares pagantes × preço mensal de lib/precos.ts, com o preço Empresa nas equipes de 10 lugares ou
 * mais; conta com combo antigo fica de fora (o valor do combo é receita do Studio). A receita do Studio é real: só
 * pagamentos de produto do Studio. O Studio de quem é Pro ou Business é custo do plano; o de quem é grátis vai na linha Studio.
 */
export async function lucroPorPlano(c: Contexto): Promise<Lucro> {
  const mes = mesDoPedido(c.url);
  const dolar = dolarDoPainel();
  const [chat, receita, studio] = await Promise.all([
    c.admin.rpc("admin_lucro_chat", {
      p_mes: `${mes}-01`, p_tol: TOLERANCIA_VENCIMENTO_DIAS, p_tol_cartao: TOLERANCIA_CARTAO_DIAS,
      p_min_empresa: EMPRESA_MIN_ASSENTOS, p_usd_imagem: usdDaImagem(),
    }),
    c.admin.rpc("admin_receita_studio", { p_de: `${mes}-01`, p_ate: fimDoMes(mes) }),
    assinaturasStudioValendo(c),
  ]);
  const porPlano = new Map(lista<LinhaChat>(chat, "admin_lucro_chat").map((l) => [l.plano, l]));
  const doMes = lista(receita, "admin_receita_studio").find((r) => r.mes === mes);

  const linha = (plano: LinhaLucro["plano"], contas: number, lugares: number, receitaCentavos: number, pedidos: number, custoUsd: number, custoStudioUsd: number): LinhaLucro => ({
    plano, nome: NOMES_LUCRO[plano], contas, lugares, receitaCentavos, receitaEstimada: plano !== "studio", pedidos, custoUsd, custoStudioUsd,
    ...fechar(receitaCentavos, custoUsd + custoStudioUsd, dolar),
  });
  const de = (plano: string) => {
    const l = porPlano.get(plano);
    return {
      contas: num(l?.contas), lugares: num(l?.lugares), empresa: num(l?.lugares_empresa), combo: num(l?.contas_combo),
      pedidos: num(l?.pedidos), custoUsd: num(l?.custo_usd), custoStudioUsd: num(l?.custo_studio_usd),
    };
  };
  const [vis, free, pro, bus] = [de("visitante"), de("free"), de("pro"), de("business")];
  // Pro: os lugares da linha são os que pagam o Pro (sem combo); a receita, esses lugares × o preço mensal.
  const lugaresPro = Math.max(pro.lugares - pro.combo, 0);
  const receitaBusiness =
    Math.max(bus.lugares - bus.empresa, 0) * precoPorPessoa("business", "mensal", 1) + bus.empresa * precoPorPessoa("business", "mensal", EMPRESA_MIN_ASSENTOS);

  const linhas = [
    linha("visitante", vis.contas, 0, 0, vis.pedidos, vis.custoUsd, 0),
    linha("free", free.contas, 0, 0, free.pedidos, free.custoUsd, 0),
    linha("pro", pro.contas, lugaresPro, lugaresPro * precoPorPessoa("pro", "mensal"), pro.pedidos, pro.custoUsd, pro.custoStudioUsd),
    linha("business", bus.contas, bus.lugares, receitaBusiness, bus.pedidos, bus.custoUsd, bus.custoStudioUsd),
    linha("studio", studio.length, 0, num(doMes?.receita_centavos), 0, 0, free.custoStudioUsd),
  ];
  const soma = (k: "receitaCentavos" | "custoCentavos" | "taxasCentavos" | "lucroCentavos") => linhas.reduce((t, l) => t + l[k], 0);
  return {
    mes, dolar, linhas,
    total: { receitaCentavos: soma("receitaCentavos"), custoCentavos: soma("custoCentavos"), taxasCentavos: soma("taxasCentavos"), lucroCentavos: soma("lucroCentavos") },
  };
}

/** Uso e custo de IA no período (?de=&ate=, até 92 dias; padrão: os últimos 30): por modelo, por tipo de uso e por dia. */
export async function usoPorIa(c: Contexto): Promise<Uso> {
  const { de, ate } = periodo(c.url, MAX_DIAS_USO, PADRAO_DIAS_USO);
  const dolar = dolarDoPainel();
  const args = { p_de: de, p_ate: ate };
  const [modelos, tipos, dias] = await Promise.all([
    c.admin.rpc("admin_uso_por_modelo", args),
    c.admin.rpc("admin_uso_por_tipo", args),
    c.admin.rpc("admin_uso_por_dia", args),
  ]);
  const porModelo = lista(modelos, "admin_uso_por_modelo")
    .map((m) => {
      const model = (m.model as string | null) ?? null;
      const custoUsd = num(m.custo_usd);
      return {
        provider: (m.provider as string | null) ?? null, model,
        rotulo: (model && getModelByOpenRouterId(model)?.label) ?? model ?? "(sem modelo)",
        pedidos: num(m.pedidos), erros: num(m.erros), promptTokens: num(m.prompt_tokens), completionTokens: num(m.completion_tokens),
        custoUsd, custoCentavos: custoEmCentavos(custoUsd, dolar),
      };
    })
    .sort((a, b) => b.custoUsd - a.custoUsd || b.pedidos - a.pedidos);
  const porTipo = lista(tipos, "admin_uso_por_tipo")
    .map((t) => {
      const tipo = String(t.tipo);
      const custoUsd = num(t.custo_usd);
      return { tipo, rotulo: ROTULOS_TIPO[tipo] ?? tipo, pedidos: num(t.pedidos), custoUsd, custoCentavos: custoEmCentavos(custoUsd, dolar) };
    })
    .sort((a, b) => b.custoUsd - a.custoUsd || b.pedidos - a.pedidos);
  // Definições: em modelos, tipos e total, pedidos = model_requests 'ok' e o custo soma todas as linhas (inclusive
  // 'parado' e 'error' que gastaram), então tipos e modelos fecham com o total. dias vem do usage (o rollup diário):
  // pedidos = 'ok' + 'parado', custo de todas as linhas; por isso a soma de dias[].pedidos pode passar de total.pedidos.
  const custoUsd = porModelo.reduce((t, m) => t + m.custoUsd, 0);
  return {
    de, ate, dolar,
    total: {
      pedidos: porModelo.reduce((t, m) => t + m.pedidos, 0), erros: porModelo.reduce((t, m) => t + m.erros, 0),
      custoUsd, custoCentavos: custoEmCentavos(custoUsd, dolar),
    },
    modelos: porModelo,
    tipos: porTipo,
    dias: lista(dias, "admin_uso_por_dia").map((d) => ({ dia: String(d.dia).slice(0, 10), pedidos: num(d.pedidos), custoUsd: num(d.custo_usd) })),
  };
}

/**
 * O Studio inteiro nos últimos 6 meses (o atual e os 5 anteriores, UTC), com as contas do painel do dono
 * (app/api/studio/painel) e três correções: a receita só conta pagamentos de produto do Studio (o painel também soma o
 * valor dos planos do chat, que trazem créditos); o custo soma as imagens; e saem os créditos que vieram com os planos,
 * as imagens e as imagens por modelo.
 */
export async function painelDoStudio(c: Contexto): Promise<Studio> {
  const dolar = dolarDoPainel();
  const agora = new Date();
  const meses = Array.from({ length: MESES_STUDIO }, (_, i) => new Date(Date.UTC(agora.getUTCFullYear(), agora.getUTCMonth() - i, 1)).toISOString().slice(0, 7));
  const de = `${meses[MESES_STUDIO - 1]}-01`;
  const ate = agora.toISOString().slice(0, 10);
  const [porMes, receita, modelos, assinaturas] = await Promise.all([
    c.admin.rpc("admin_studio_meses", { p_de: de, p_ate: ate, p_usd_imagem: usdDaImagem() }),
    c.admin.rpc("admin_receita_studio", { p_de: de, p_ate: ate }),
    c.admin.rpc("admin_studio_modelos", { p_de: de, p_ate: ate }),
    assinaturasStudioValendo(c),
  ]);
  const contas = new Map(lista(porMes, "admin_studio_meses").map((m) => [String(m.mes), m]));
  const receitas = new Map(lista(receita, "admin_receita_studio").map((r) => [String(r.mes), r]));
  const ms = lista(modelos, "admin_studio_modelos");
  const doTipo = (tipo: string) =>
    ms.filter((m) => m.tipo === tipo).map((m) => ({ modelo: String(m.modelo), n: num(m.quantidade) })).sort((a, b) => b.n - a.n || a.modelo.localeCompare(b.modelo));

  return {
    dolar,
    meses: meses.map((mes) => {
      const m = contas.get(mes);
      const r = receitas.get(mes);
      const receitaCentavos = num(r?.receita_centavos);
      const custoUsd = num(m?.custo_usd);
      return {
        mes, receitaCentavos, creditosDoPlano: num(r?.creditos_do_plano), custoUsd,
        vendidos: num(m?.vendidos), usados: num(m?.usados), vencidos: num(m?.vencidos), videos: num(m?.videos), imagens: num(m?.imagens), falhas: num(m?.falhas),
        ...fechar(receitaCentavos, custoUsd, dolar),
      };
    }),
    assinantes: PLANOS_STUDIO.map((p) => ({
      plano: p.nome,
      mensal: assinaturas.filter((a) => a.plano === p.id && a.ciclo !== "anual" && !a.combo).length,
      anual: assinaturas.filter((a) => a.plano === p.id && a.ciclo === "anual").length,
      combo: assinaturas.filter((a) => a.plano === p.id && a.combo).length,
    })),
    porModelo: doTipo("video").map((m) => ({ modelo: m.modelo, videos: m.n })),
    porModeloDeImagem: doTipo("imagem").map((m) => ({ modelo: m.modelo, imagens: m.n })),
  };
}
