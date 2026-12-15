/**
 * Leituras da API administrativa (contrato v1, docs/API-ADMIN.md). Sempre com a chave de serviço, sempre filtrando
 * por user_id. Nunca sai conteúdo de conversa, IP, telefone, token, instruções da empresa nem arquivos do Aura Code.
 */
import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { ErroAdmin, type Contexto } from "@/lib/admin-api/guarda";
import { TOLERANCIA_CARTAO_DIAS, TOLERANCIA_VENCIMENTO_DIAS, assinaturaVale } from "@/lib/plans";
import { EMPRESA_MIN_ASSENTOS } from "@/lib/precos";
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
