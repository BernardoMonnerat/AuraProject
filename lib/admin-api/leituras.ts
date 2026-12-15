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
  chat: { plano: Plano; efetivo: Plano; status: string | null; vence: string | null; cartao: boolean; viaEquipe: boolean; proximaRecarga: string | null };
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

/** Lugares usados: membros ativos mais convites ainda não vencidos (a mesma regra de /api/equipe; o gestor conta). */
function usadosDe(ms: { status: string; convite_expira: string | null }[]): number {
  const agora = Date.now();
  return ms.filter((m) => m.status === "ativo" || (m.convite_expira && new Date(m.convite_expira).getTime() > agora)).length;
}

async function equipeDaConta(admin: SupabaseClient, id: string): Promise<Ficha["equipe"]> {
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

  // Cartão = provider_subscription_id preenchido e sem a assinatura cancelada em assinaturas_mp (a regra de
  // admin_estender_vencimento e de admin_clientes): depois de cancelar, a coluna segue com o id até o aviso do MP chegar.
  const preapprovals = [s?.provider_subscription_id, sa?.provider_subscription_id].filter((x): x is string => typeof x === "string" && x !== "");
  const canceladas = new Set(
    preapprovals.length === 0
      ? []
      : lista(await a.from("assinaturas_mp").select("preapproval_id").in("preapproval_id", preapprovals).eq("status", "cancelled"), "assinaturas_mp").map((m) => m.preapproval_id as string),
  );
  const noCartao = (id: unknown) => typeof id === "string" && id !== "" && !canceladas.has(id);

  const dias = lista(usos, "usage").map((u) => ({ dia: String(u.day), pedidos: Number(u.requests ?? 0), custoUsd: Number(u.estimated_cost ?? 0) }));
  const doMes = dias.filter((d) => d.dia >= inicioMes);

  return {
    conta: { id: perfil.id as string, email: (perfil.email as string | null) ?? null, nome: (perfil.full_name as string | null) ?? null, criadoEm: perfil.created_at as string },
    chat: {
      // sem linha em subscriptions o status é null (nada a inventar)
      plano: planoProprio, efetivo: ef, status: (s?.status as string | null) ?? null, vence: (s?.current_period_end as string | null) ?? null,
      cartao: planoProprio !== "free" && noCartao(s?.provider_subscription_id), viaEquipe: ef === "business" && !propriaVale,
      proximaRecarga: (s?.proxima_recarga as string | null) ?? null,
    },
    studio: {
      plano: (sa?.plano as string | null) ?? null, status: (sa?.status as string | null) ?? null,
      ciclo: sa ? (sa.ciclo === "anual" ? "anual" : "mensal") : null, combo: !!sa?.combo,
      vence: (sa?.current_period_end as string | null) ?? null, cartao: noCartao(sa?.provider_subscription_id), saldo,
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

// ---------------------------------------------------------------- lista de espera, indicações, avaliações e equipes

export type Espera = {
  total: number; pagina: number; porPagina: 50;
  /** `whatsapp`: só os 4 últimos dígitos ("•••• 4321"); o número inteiro fica na Aura. */
  itens: { id: string; nome: string; email: string; whatsapp: string | null; usoPrincipal: string | null; origem: string; em: string }[];
};
export type Indicacoes = {
  total: number; pagas: number;
  itens: { indicado: Conta; quemIndicou: Conta; paga: boolean; em: string; creditos: number }[];
};
export type Avaliacoes = {
  de: string; ate: string; total: { likes: number; dislikes: number };
  modelos: { provider: string | null; model: string | null; likes: number; dislikes: number }[];
  pagina: number; porPagina: 50;
  comentarios: { id: string; nota: "like" | "dislike"; comentario: string | null; provider: string | null; model: string | null; categoria: string | null; em: string; conta: Conta }[];
};
export type Equipes = {
  total: number;
  itens: { id: string; nome: string; dono: Conta; assentos: number; usados: number; valendo: boolean; empresa: boolean; membros: Membro[] }[];
};

const MAX_INDICACOES = 200;
const LOTE_REFS = 25;
const MAX_EQUIPES = 100;
const MAX_DIAS_AVALIACOES = 92;
const PADRAO_DIAS_AVALIACOES = 30;
const LOTE = 100;

/** E-mails por id (profiles), em lotes para a URL não estourar. Id sem perfil fica com e-mail nulo. */
async function contasPorId(admin: SupabaseClient, ids: string[]): Promise<Map<string, Conta>> {
  const unicos = [...new Set(ids)];
  const mapa = new Map<string, Conta>(unicos.map((id) => [id, { id, email: null }]));
  for (let i = 0; i < unicos.length; i += LOTE) {
    for (const p of lista(await admin.from("profiles").select("id, email").in("id", unicos.slice(i, i + LOTE)), "profiles")) {
      mapa.set(p.id as string, { id: p.id as string, email: (p.email as string | null) ?? null });
    }
  }
  return mapa;
}

/** Só os 4 últimos dígitos do telefone ("•••• 4321"); nulo se não houver dígitos. */
function mascararWhatsapp(v: unknown): string | null {
  const digitos = String(v ?? "").replace(/\D/g, "");
  return digitos ? `•••• ${digitos.slice(-4)}` : null;
}

/** Lista de espera da landing: mais novos primeiro, 50 por página. */
export async function listaDeEspera(c: Contexto): Promise<Espera> {
  const pagina = paginaDe(c.url);
  const ini = (pagina - 1) * POR_PAGINA;
  const r = await c.admin
    .from("waitlist")
    .select("id, name, email, whatsapp, main_use, source, created_at", { count: "exact" })
    .order("created_at", { ascending: false })
    .order("id", { ascending: false })
    .range(ini, ini + POR_PAGINA - 1);
  return {
    total: r.count ?? 0, pagina, porPagina: POR_PAGINA,
    itens: lista(r, "waitlist").map((w) => ({
      id: w.id as string, nome: w.name as string, email: w.email as string, whatsapp: mascararWhatsapp(w.whatsapp),
      usoPrincipal: (w.main_use as string | null) ?? null, origem: w.source as string, em: w.created_at as string,
    })),
  };
}

/** Indicações do Studio (as 200 mais novas): quem indicou, quem foi indicado, se pagou e os créditos das duas pontas. */
export async function indicacoes(c: Contexto): Promise<Indicacoes> {
  const a = c.admin;
  const [recentes, total, pagas] = await Promise.all([
    a.from("studio_perfil").select("user_id, indicado_por, indicacao_paga, created_at").not("indicado_por", "is", null).order("created_at", { ascending: false }).limit(MAX_INDICACOES),
    a.from("studio_perfil").select("user_id", { count: "exact", head: true }).not("indicado_por", "is", null),
    a.from("studio_perfil").select("user_id", { count: "exact", head: true }).not("indicado_por", "is", null).eq("indicacao_paga", true),
  ]);
  const linhas = lista(recentes, "studio_perfil");
  const ids = linhas.flatMap((l) => [l.user_id as string, l.indicado_por as string]);
  const contas = await contasPorId(a, ids);
  // Créditos pelas refs de cada indicado (as mesmas de app/api/pagamentos/aviso): no máximo 2 linhas por indicado.
  const porIndicado = new Map<string, number>();
  const indicados = linhas.map((l) => l.user_id as string);
  const todasAsRefs = indicados.flatMap((id) => [`indicacao:${id}:indicado`, `indicacao:${id}:quem-indicou`]);
  // Lotes de 25 refs: cada ref vai inteira na URL do PostgREST, e o lote pequeno a mantém curta.
  for (let i = 0; i < todasAsRefs.length; i += LOTE_REFS) {
    const refs = todasAsRefs.slice(i, i + LOTE_REFS);
    for (const cr of lista(await a.from("studio_creditos").select("delta, ref").in("ref", refs), "studio_creditos")) {
      const indicado = String(cr.ref).split(":")[1];
      porIndicado.set(indicado, (porIndicado.get(indicado) ?? 0) + Number(cr.delta));
    }
  }
  return {
    total: total.count ?? 0, pagas: pagas.count ?? 0,
    itens: linhas.map((l) => ({
      indicado: contas.get(l.user_id as string)!, quemIndicou: contas.get(l.indicado_por as string)!,
      paga: !!l.indicacao_paga, em: l.created_at as string, creditos: porIndicado.get(l.user_id as string) ?? 0,
    })),
  };
}

/** Avaliações das respostas no período: totais por IA (agregados no banco) e a página de comentários. Nunca a conversa. */
export async function avaliacoes(c: Contexto): Promise<Avaliacoes> {
  const { de, ate } = periodo(c.url, MAX_DIAS_AVALIACOES, PADRAO_DIAS_AVALIACOES);
  const nota = (c.url.searchParams.get("nota") ?? "").trim();
  if (nota && nota !== "like" && nota !== "dislike") throw new ErroAdmin(400, "invalido", "Nota inválida. Use like ou dislike.");
  const pagina = paginaDe(c.url);
  const ini = (pagina - 1) * POR_PAGINA;
  let q = c.admin
    .from("feedback")
    .select("id, user_id, rating, comment, created_at, messages(provider, model, route_category)")
    .gte("created_at", `${de}T00:00:00Z`)
    .lt("created_at", new Date(Date.parse(`${ate}T00:00:00Z`) + 86_400_000).toISOString());
  if (nota) q = q.eq("rating", nota);
  const [porModelo, pagina_] = await Promise.all([
    c.admin.rpc("admin_avaliacoes_por_modelo", { p_de: de, p_ate: ate }),
    q.order("created_at", { ascending: false }).order("id", { ascending: false }).range(ini, ini + POR_PAGINA - 1),
  ]);
  const modelos = lista(porModelo, "admin_avaliacoes_por_modelo")
    .map((m) => ({ provider: (m.provider as string | null) ?? null, model: (m.model as string | null) ?? null, likes: num(m.likes), dislikes: num(m.dislikes) }))
    .sort((x, y) => y.likes + y.dislikes - (x.likes + x.dislikes));
  const linhas = lista(pagina_, "feedback");
  const contas = await contasPorId(c.admin, linhas.map((l) => l.user_id as string));
  return {
    de, ate,
    total: { likes: modelos.reduce((t, m) => t + m.likes, 0), dislikes: modelos.reduce((t, m) => t + m.dislikes, 0) },
    modelos, pagina, porPagina: POR_PAGINA,
    comentarios: linhas.map((l) => {
      const msg = (Array.isArray(l.messages) ? l.messages[0] : l.messages) as Linha | null;
      return {
        id: l.id as string, nota: l.rating === "like" ? "like" : "dislike", comentario: (l.comment as string | null) ?? null,
        provider: (msg?.provider as string | null) ?? null, model: (msg?.model as string | null) ?? null, categoria: (msg?.route_category as string | null) ?? null,
        em: l.created_at as string, conta: contas.get(l.user_id as string)!,
      };
    }),
  };
}

/** Equipes do Business (as 100 mais novas): lugares, lugares usados, se o plano do dono vale e todos os membros. */
export async function equipes(c: Contexto): Promise<Equipes> {
  const a = c.admin;
  const r = await a.from("equipes").select("id, nome, dono, assentos", { count: "exact" }).order("created_at", { ascending: false }).order("id", { ascending: false }).limit(MAX_EQUIPES);
  const eqs = lista(r, "equipes");
  const donos = eqs.map((e) => e.dono as string);
  const [contas, assinaturas, membrosPorEquipe] = await Promise.all([
    contasPorId(a, donos),
    donos.length ? a.from("subscriptions").select("user_id, plan, status, current_period_end, provider_subscription_id").in("user_id", donos) : Promise.resolve({ data: [], error: null }),
    // Uma consulta por equipe: o corte de 1000 linhas do PostgREST não pega equipe nenhuma (no máximo 500 lugares).
    Promise.all(eqs.map(async (e) => lista(await a.from("equipe_membros").select("email, papel, status, convite_expira").eq("equipe_id", e.id as string).order("created_at"), "equipe_membros") as {
      email: string; papel: "gestor" | "membro"; status: "convidado" | "ativo"; convite_expira: string | null;
    }[])),
  ]);
  const subs = new Map(lista(assinaturas as Resposta, "subscriptions").map((s) => [s.user_id as string, s]));
  return {
    total: r.count ?? 0,
    itens: eqs.map((e, i) => {
      const s = subs.get(e.dono as string);
      const assentos = Number(e.assentos ?? 1);
      const ms = membrosPorEquipe[i];
      return {
        id: e.id as string, nome: String(e.nome ?? ""), dono: contas.get(e.dono as string)!, assentos, usados: usadosDe(ms),
        valendo: planoDe(s?.plan) === "business" && assinaturaVale(s), empresa: assentos >= EMPRESA_MIN_ASSENTOS,
        membros: ms.map((m) => ({ email: m.email, papel: m.papel, status: m.status })),
      };
    }),
  };
}
