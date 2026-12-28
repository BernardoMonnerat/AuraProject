/**
 * Pagamentos do Mercado Pago: fila, cálculo e gravação (só servidor).
 *
 *  1. O aviso (app/api/pagamentos/aviso) só confere a assinatura, grava na fila e responde. Nada pesado dentro dele.
 *  2. processarFila() pega um item por vez, relê o pagamento na API do MP (o aviso nunca é a fonte da verdade) e calcula.
 *  3. A gravação é uma chamada só ao banco (aplicar_pagamento / estornar_pagamento, migração 2026-12-23): plano, créditos,
 *     equipe, bônus e registro entram juntos ou não entram. Repetir não dobra nada.
 *  4. Falhou? O item volta para a fila com espera crescente. O que depende do MP depois da gravação (cancelar a assinatura
 *     antiga) entra na mesma fila, na mesma transação, e também é tentado de novo até dar certo.
 *
 * Quem esvazia a fila: o próprio aviso (logo depois de responder), a tela do Pix enquanto espera e a rotina diária.
 */
import "server-only";
import type { createAdminClient } from "./supabase/admin";
import {
  buscarAssinatura,
  buscarCobrancaAssinatura,
  buscarPagamento,
  cancelarAssinatura,
  lerReferencia,
  type AssinaturaMp,
  type PagamentoMp,
  type Referencia,
} from "./mercadopago";
import { CREDITOS_PLANO, PACOTE, PACOTE_MINIMO, PACOTE_STUDIO_MINIMO, pacoteCode, valorMinimoAceito, valorMinimoNaMoeda, type PlanoPago } from "./precos";
import { CASAS, converter, isMoeda, type Moeda } from "./moedas";
import { CARENCIA_DIAS, MODELOS, REGRAS_PADRAO, calcularComissao, planoDaComissao, type Modelo, type Regra } from "./afiliados";
import { COMBO_STUDIO, CREDITOS_INDICACAO, PACOTE_STUDIO, VALIDADE_CREDITOS_DIAS, planoStudio, precoStudio, precoStudioNaMoeda } from "./studio";
import { log } from "./log";

type Admin = NonNullable<ReturnType<typeof createAdminClient>>;

/** Estados que desfazem o que um pagamento aprovado concedeu. "cancelled" só conta se ele chegou a ser aprovado aqui. */
const ESTORNOS = ["refunded", "charged_back", "cancelled"];
const TIPOS_AVISO = ["payment", "subscription_preapproval", "subscription_authorized_payment"] as const;
export type TipoAviso = (typeof TIPOS_AVISO)[number];

/** Nome do aviso no MP → tipo da fila. null = aviso que não interessa. */
export function tipoDoAviso(tipo: string): TipoAviso | null {
  if (tipo === "preapproval") return "subscription_preapproval";
  return (TIPOS_AVISO as readonly string[]).includes(tipo) ? (tipo as TipoAviso) : null;
}

/** Erro do banco vira exceção: o item volta para a fila. */
function ok<T extends { error: unknown }>(r: T): T {
  if (r.error) throw r.error;
  return r;
}

// ---------------------------------------------------------------- Fila

export async function enfileirar(admin: Admin, tipo: TipoAviso, id: string) {
  ok(await admin.rpc("enfileirar_pagamento", { p_tipo: tipo, p_ref: id }));
}

type ItemFila = { id: number; tipo: TipoAviso | "cancelar_assinatura"; ref_id: string; tentativas: number };

/**
 * Processa o que estiver na vez até esvaziar a fila ou acabar o tempo (`ms`). Uma falha passageira volta para a fila e,
 * se ainda houver tempo, é tentada de novo aqui mesmo. Nunca lança erro. Devolve quantos itens foram concluídos.
 */
export async function processarFila(admin: Admin, ms = 45_000): Promise<number> {
  const fim = Date.now() + ms;
  let feitos = 0;
  let esperando = 0; // falhas desta rodada que voltaram para a fila
  try {
    while (Date.now() < fim) {
      const { data } = ok(await admin.rpc("pegar_pagamento"));
      const item = (data as ItemFila[] | null)?.[0];
      if (!item) {
        if (!esperando || Date.now() + 5_500 > fim) break;
        esperando--;
        await new Promise((r) => setTimeout(r, 5_200)); // a primeira nova tentativa é 5 s depois
        continue;
      }
      let erro: string | null = null;
      try {
        await executar(admin, item);
      } catch (err) {
        const e = err as { message?: string; code?: string };
        // Conta que já foi excluída: não há o que conceder.
        if (e?.code === "23503") log.warn("pagamento_sem_conta", { tipo: item.tipo, id: item.ref_id });
        else {
          erro = String(e?.code ?? "") + " " + String(e?.message ?? err);
          log.warn("pagamento_tentativa_falhou", { tipo: item.tipo, id: item.ref_id, tentativa: item.tentativas, err });
        }
      }
      const { data: estado } = ok(await admin.rpc("fechar_pagamento", { p_id: item.id, p_tentativa: item.tentativas, p_ok: erro === null, p_erro: erro }));
      if (estado === "feito") feitos++;
      else if (estado === "pendente" && item.tentativas === 1) esperando++;
      else if (estado === "falhou") log.alert("pagamento_desistiu", { tipo: item.tipo, id: item.ref_id, erro });
    }
  } catch (err) {
    log.error("fila_pagamentos_parou", { err }); // o que estava na mão volta para a fila sozinho em 2 minutos
  }
  return feitos;
}

async function executar(admin: Admin, item: ItemFila) {
  if (item.tipo === "payment") return tratarPagamento(admin, await buscarPagamento(item.ref_id)); // 404 aqui tenta de novo: o aviso pode chegar antes
  if (item.tipo === "cancelar_assinatura") {
    await cancelarAssinatura(item.ref_id);
    log.info("assinatura_cancelada_no_mp", { assinatura: item.ref_id });
    return;
  }
  try {
    if (item.tipo === "subscription_preapproval") await tratarAssinatura(admin, await buscarAssinatura(item.ref_id));
    else await tratarCobranca(admin, item.ref_id);
  } catch (err) {
    // Assinatura que o MP não conhece (ex.: aviso de teste do painel): não adianta repetir.
    if ((err as Error)?.message !== "mercadopago_404") throw err;
    log.warn("aviso_mp_ignorado", { tipo: item.tipo, id: item.ref_id });
  }
}

// ---------------------------------------------------------------- Gravação

type LinhaPlano = {
  plan?: string | null;
  plano?: string | null;
  status?: string | null;
  ciclo?: string | null;
  current_period_end?: string | null;
  proxima_recarga?: string | null;
  ultimo_pagamento_id?: string | null;
  provider_subscription_id?: string | null;
  updated_at?: string | null;
} | null;

type Conta = { chat: LinhaPlano; studio: LinhaPlano; assentos: number | null };
/** O que muda na conta; a função aplicar_pagamento grava tudo numa transação. */
type Mudanca = {
  chat?: Record<string, unknown>;
  studio?: Record<string, unknown> & { plano: string };
  credito?: { delta: number; motivo: "plano" | "pacote"; ref: string; valor_centavos: number; expira_em: string | null };
  equipe?: { assentos: number; email: string };
  pacote?: { usd: number; mes: string };
  code?: { creditos: number; centavos: number };
  indicacao?: { quem: string; creditos: number; vale: boolean };
  comissao?: { afiliado: string; pago: number; centavos: number; libera_em: string; tipo: Modelo };
  assinatura?: { id: string; produto: string; status: string };
  cancelar?: string[];
};

async function lerConta(admin: Admin, userId: string): Promise<Conta> {
  const [chat, studio, eq] = await Promise.all([
    admin.from("subscriptions").select("plan,status,current_period_end,proxima_recarga,ultimo_pagamento_id,provider_subscription_id,updated_at").eq("user_id", userId).maybeSingle(),
    admin.from("studio_assinaturas").select("plano,status,ciclo,current_period_end,proxima_recarga,ultimo_pagamento_id,provider_subscription_id,updated_at").eq("user_id", userId).maybeSingle(),
    admin.from("equipes").select("assentos").eq("dono", userId).maybeSingle(),
  ]);
  return { chat: ok(chat).data, studio: ok(studio).data, assentos: ok(eq).data?.assentos ?? null };
}

/**
 * Lê a conta, calcula a mudança e grava. Se outra coisa mexeu na conta entre ler e gravar, o banco recusa ("conflito")
 * e a conta é refeita com os dados novos. `calcular` devolve null quando não há nada a gravar.
 */
async function gravar(admin: Admin, userId: string, pagamento: Record<string, unknown> | null, calcular: (c: Conta) => Promise<Mudanca | null>): Promise<"aplicado" | "repetido" | "nada"> {
  for (let i = 0; i < 4; i++) {
    const conta = await lerConta(admin, userId);
    const m = await calcular(conta);
    if (!m) return "nada";
    const p = { user: userId, ...(pagamento ? { pagamento } : {}), base: { chat: conta.chat?.updated_at ?? null, studio: conta.studio?.updated_at ?? null }, ...m };
    const { data } = ok(await admin.rpc("aplicar_pagamento", { p }));
    if (data === "aplicado" || data === "repetido") return data;
  }
  throw new Error("conta_em_disputa");
}

// ---------------------------------------------------------------- Pagamentos

/**
 * Pagamento em outra moeda (Stripe, lib/stripe.ts) → o mesmo pagamento em real, para o resto do cálculo não mudar.
 * Confere o valor pago contra o preço daquela moeda (lib/moedas.ts): pagou o preço, vale como se tivesse pago o
 * preço em real do mesmo produto (créditos, comissão e registros seguem em real); pagou menos ou numa moeda que a
 * Aura não vende, vale zero e nada é concedido ("valor divergente"). Real passa direto.
 */
export function emReais(ref: Referencia, p: PagamentoMp): PagamentoMp {
  const moeda = (p.currency_id ?? "BRL").toUpperCase();
  if (moeda === "BRL") return p;
  const esperado = isMoeda(moeda) ? valorEsperado(ref, moeda) : null;
  const pago = Math.round(p.transaction_amount * 10 ** (isMoeda(moeda) ? CASAS[moeda] : 2));
  const vale = !!esperado && esperado.local > 0 && pago >= esperado.local;
  if (!vale && p.status === "approved") log.security("pagamento_moeda_divergente", { pagamento: p.id, moeda, pago, esperado: esperado?.local ?? null });
  return { ...p, transaction_amount: vale ? esperado.real / 100 : 0 };
}

/** Preço do produto da referência: na moeda (menor unidade) e em real (centavos). */
function valorEsperado(ref: Referencia, moeda: Moeda): { local: number; real: number } | null {
  const ambos = (real: number) => ({ local: converter(real, moeda), real });
  switch (ref.produto) {
    case "plano":
      // Menor preço aceito (o de Natal continua valendo para quem assinou na promoção), como no real.
      return { local: valorMinimoNaMoeda(ref.plano, ref.ciclo, ref.assentos, moeda), real: valorMinimoAceito(ref.plano, ref.ciclo, ref.assentos) };
    case "pacote":
      return ambos(PACOTE_MINIMO);
    case "studio-pacote":
      return ambos(PACOTE_STUDIO_MINIMO);
    case "combo":
      return ambos(COMBO_STUDIO.centavos);
    case "code-pacote": {
      const pc = pacoteCode(ref.pacote);
      return pc ? ambos(pc.centavos) : null;
    }
    case "studio": {
      const ps = planoStudio(ref.plano);
      return ps ? { local: precoStudioNaMoeda(ps, ref.ciclo, moeda), real: precoStudio(ps, ref.ciclo) } : null;
    }
  }
}

/**
 * Pagamento relido na API do MP. Aprovado: concede (plano, créditos, pacote). Estornado, contestado (chargeback)
 * ou cancelado depois de aprovado: desfaz o que ele concedeu. `refReserva` é a referência da assinatura,
 * para a cobrança recorrente que chegar sem external_reference.
 */
/**
 * `combinado`: valor (centavos) da assinatura no cartão que gerou a cobrança, gravado pelo servidor ao criar a
 * assinatura. Renovação vale pelo combinado com o cliente, não pela tabela de hoje: depois de um aumento de preço
 * ou do fim de uma promoção, quem já assinava continua com o plano (auditoria 28/12, M4).
 */
export async function tratarPagamento(admin: Admin, pagamento: PagamentoMp, refReserva?: string, combinado?: number) {
  const ref = lerReferencia(pagamento.external_reference) ?? lerReferencia(refReserva);
  if (!ref) return;
  const p = emReais(ref, pagamento);
  const id = String(p.id);
  const payer = p.payer?.id ? String(p.payer.id) : null;
  if (ESTORNOS.includes(p.status)) {
    const { data } = ok(await admin.rpc("estornar_pagamento", { p_user: ref.userId, p_payment: id, p_status: p.status, p_produto: ref.produto, p_payer: payer }));
    if (data === "desfeito") log.security("pagamento_desfeito", { user: ref.userId, produto: ref.produto, pagamento: p.id, status: p.status });
    return;
  }
  if (p.status !== "approved") return; // pendente, recusado, em disputa: nada muda

  // Cobrança de uma assinatura no cartão: o vencimento segue a próxima cobrança, não soma ao atual.
  const cartao = p.operation_type === "recurring_payment" || refReserva !== undefined;
  let tipoComissao: Modelo | undefined;
  const r = await gravar(admin, ref.userId, { id, status: p.status, produto: ref.produto, payer }, async (conta) => {
    const m = await calcularPagamento(admin, ref, p, cartao, conta, cartao ? combinado : undefined);
    if (m && p.provedor === "stripe") {
      // Pagamento internacional: a conta guarda a assinatura da Stripe, para renovar, cancelar e não cobrar duas vezes.
      if (m.chat) {
        m.chat.provider = "stripe";
        if (p.assinatura_externa) m.chat.provider_subscription_id = p.assinatura_externa;
      }
      if (m.studio && p.assinatura_externa) m.studio.provider_subscription_id = p.assinatura_externa;
    }
    if (m && ref.produto === "plano") m.comissao = await comissaoAfiliado(admin, ref, p);
    tipoComissao = m?.comissao?.tipo;
    return m;
  });
  if (r === "aplicado") log.info("pagamento_aplicado", { user: ref.userId, produto: ref.produto, pagamento: p.id });
  // Rótulo do tipo de comissão para o painel (o valor já foi gravado junto com o pagamento).
  if (r === "aplicado" && tipoComissao && tipoComissao !== "revshare") {
    const { error } = await admin.rpc("marcar_tipo_comissao", { p_payment: id, p_tipo: tipoComissao });
    if (error) log.warn("comissao_tipo_nao_marcado", { pagamento: p.id, err: error });
  }
}

function creditoDe(id: string, delta: number, motivo: "plano" | "pacote", centavos: number): Mudanca["credito"] {
  return { delta, motivo, ref: `mp:${id}`, valor_centavos: centavos, expira_em: motivo === "plano" ? new Date(Date.now() + VALIDADE_CREDITOS_DIAS * 86_400_000).toISOString() : null };
}
const iso = (d: Date | null) => (d ? d.toISOString() : null);

/** O que o pagamento aprovado comprou. null se o valor não confere: nada é concedido. */
async function calcularPagamento(admin: Admin, ref: Referencia, p: PagamentoMp, cartao: boolean, conta: Conta, combinado?: number): Promise<Mudanca | null> {
  const pago = Math.round(p.transaction_amount * 100);
  /** Preço que vale para conferir: o da tabela, ou o combinado na assinatura quando for uma renovação no cartão. */
  const preco = (tabela: number) => (combinado && combinado > 0 ? Math.min(tabela, combinado) : tabela);
  const id = String(p.id);
  // O vencimento conta da aprovação (date_approved), não da hora em que o aviso chegou, ou do vencimento atual quando
  // renova o mesmo plano antes do fim (periodoPago, abaixo).
  const aprovado = dataValida(p.date_approved) ?? new Date();
  const divergente = () => {
    log.security("aviso_mp_valor_divergente", { pagamento: p.id });
    return null;
  };

  // Aura Studio: cada pagamento aprovado soma créditos (ref "mp:<id>" impede somar duas vezes).
  if (ref.produto === "studio" || ref.produto === "studio-pacote" || ref.produto === "combo") {
    const combo = ref.produto === "combo";
    const ps = ref.produto === "studio" ? planoStudio(ref.plano) : combo ? planoStudio(COMBO_STUDIO.studio) : null;
    const ciclo = ref.produto === "studio" ? ref.ciclo : "mensal";
    if (pago < preco(combo ? COMBO_STUDIO.centavos : ps ? precoStudio(ps, ciclo) : PACOTE_STUDIO_MINIMO)) return divergente();
    const m: Mudanca = { credito: creditoDe(id, ps ? ps.creditos : PACOTE_STUDIO.creditos, ps ? "plano" : "pacote", pago) };
    if (ps) {
      const atual = conta.studio;
      const periodo = periodoPago(atual, atual?.plano === ps.id, id, aprovado, ciclo === "anual" ? 12 : 1, cartao);
      if (periodo === "manter") log.info("studio_plano_mantido", { user: ref.userId, pagamento: p.id, plano: atual?.plano });
      else if (periodo) {
        // Anual em curso do mesmo plano: continua anual e as recargas mensais seguem até o novo vencimento. Somando a ele,
        // vão uma casa adiante (os créditos deste pagamento ocupam a próxima recarga); cobrança do cartão por cima de um
        // anual não mexe nas recargas. Senão, anual novo começa a recarregar um mês depois do início pago.
        const fimAtual = dataValida(atual?.current_period_end);
        const anualEmCurso = atual?.ciclo === "anual" && atual.plano === ps.id && atual.status === "active" && !!fimAtual && fimAtual > aprovado;
        const recargaAtual = dataValida(atual?.proxima_recarga);
        const cicloFinal = anualEmCurso ? "anual" : ciclo;
        const proxima = anualEmCurso
          ? periodo.estende
            ? somaMeses(recargaAtual ?? periodo.inicio, 1)
            : recargaAtual
          : cicloFinal === "anual"
            ? somaMeses(periodo.inicio, 1)
            : null;
        m.studio = { plano: ps.id, status: "active", ciclo: cicloFinal, combo, current_period_end: iso(periodo.fim), proxima_recarga: iso(proxima), ultimo_pagamento_id: id };
      }
    }
    if (combo) {
      // O combinado também ativa o plano Pro do chat por 1 mês (somado ao Pro que ainda vale; um plano que vale mais tempo fica).
      const periodo = periodoPago(conta.chat, conta.chat?.plan === COMBO_STUDIO.chat, id, aprovado, 1, cartao);
      if (periodo === "manter") log.info("plano_mantido", { user: ref.userId, pagamento: p.id, plano: conta.chat?.plan });
      else if (periodo) m.chat = { plan: COMBO_STUDIO.chat, status: "active", provider: "mercadopago", current_period_end: iso(periodo.fim), ultimo_pagamento_id: id };
    }
    // Indique e ganhe: no primeiro pagamento do Studio de quem foi indicado, os dois ganham créditos (uma vez só).
    const { data: perfil } = ok(await admin.from("studio_perfil").select("indicado_por").eq("user_id", ref.userId).eq("indicacao_paga", false).not("indicado_por", "is", null).maybeSingle());
    if (perfil?.indicado_por) {
      const auto = await mesmaPessoa(admin, ref.userId, perfil.indicado_por, p);
      if (auto) log.security("studio_indicacao_recusada", { indicado: ref.userId, motivo: "autoindicacao" });
      m.indicacao = { quem: perfil.indicado_por, creditos: CREDITOS_INDICACAO, vale: !auto };
    }
    return m;
  }

  // Créditos do Aura Code: o pacote vem pela referência, o valor tem de bater com o preço dele.
  if (ref.produto === "code-pacote") {
    const pc = pacoteCode(ref.pacote);
    if (!pc || pago < pc.centavos) return divergente();
    return { code: { creditos: pc.creditos, centavos: pago } };
  }

  // Pacote de mensagens extras: soma ao teto do mês da aprovação.
  if (ref.produto === "pacote") {
    if (pago < PACOTE_MINIMO) return divergente();
    return { pacote: { usd: PACOTE.usd, mes: `${aprovado.toISOString().slice(0, 7)}-01` } };
  }

  // Plano do chat. Confere o valor: um pagamento menor que o preço do plano não ativa nada.
  if (pago < preco(valorMinimoAceito(ref.plano, ref.ciclo, ref.assentos))) return divergente();
  const sub = conta.chat;
  // Business com outro número de lugares conta como outro plano: somar ao vencimento daria os lugares novos ao período inteiro.
  const mesmoPlano = sub?.plan === ref.plano && (ref.plano !== "business" || conta.assentos === ref.assentos);
  const periodo = periodoPago(sub, mesmoPlano, id, aprovado, ref.ciclo === "anual" ? 12 : 1, cartao);
  if (periodo === "manter") {
    // Plano que vale até mais longe fica; o pagamento é registrado e não muda a conta (pode ser devolvido pelo suporte).
    log.warn("plano_mantido", { user: ref.userId, pagamento: p.id, plano: sub?.plan, comprado: ref.plano });
    return {};
  }
  const m: Mudanca = {};
  if (periodo) {
    // Anual: os próximos meses de créditos entram pela rotina diária, a partir de um mês depois do início pago.
    // Se este pagamento só estendeu um anual em curso, a recarga marcada vai uma casa adiante (os créditos dados agora
    // ocupam a próxima recarga), como no Studio.
    const marcada = dataValida(sub?.proxima_recarga);
    const proxima = ref.ciclo === "anual" ? (periodo.estende && marcada ? somaMeses(marcada, 1) : somaMeses(periodo.inicio, 1)) : null;
    m.chat = {
      plan: ref.plano,
      status: "active",
      provider: "mercadopago",
      provider_customer_id: p.payer?.id ? String(p.payer.id) : null,
      current_period_end: iso(periodo.fim),
      ultimo_pagamento_id: id,
      proxima_recarga: iso(proxima),
    };
  }
  if (ref.plano === "business") m.equipe = await equipeDe(admin, ref.userId, ref.assentos);
  // Créditos do Studio inclusos no plano (1 mês). A ref "mp:<id>" impede somar duas vezes e faz o estorno devolvê-los.
  const creditos = CREDITOS_PLANO[ref.plano] * (ref.plano === "business" ? Math.max(1, ref.assentos) : 1);
  if (creditos > 0) m.credito = creditoDe(id, creditos, "plano", pago);
  return m;
}

// ---------------------------------------------------------------- Assinaturas no cartão (preapproval)

/** Cobrança recorrente: processa o pagamento gerado (créditos, vencimento) e relê a assinatura. */
async function tratarCobranca(admin: Admin, id: string) {
  const c = await buscarCobrancaAssinatura(id);
  const a = c.preapproval_id ? await buscarAssinatura(c.preapproval_id) : null;
  // Só vale o combinado da própria assinatura desta referência (criada pelo servidor no checkout).
  const ext = c.external_reference ?? a?.external_reference;
  const valor = a?.auto_recurring?.transaction_amount;
  const combinado = a && a.external_reference === ext && typeof valor === "number" && valor > 0 ? Math.round(valor * 100) : undefined;
  if (c.payment?.id) await tratarPagamento(admin, await buscarPagamento(String(c.payment.id)), ext, combinado);
  if (a) await tratarAssinatura(admin, a);
}

/**
 * Assinatura no cartão. authorized: ativa e vale até a próxima cobrança (next_payment_date; cada cobrança nova
 * empurra a data). pending: só registrada (a pessoa ainda não pôs o cartão). paused/cancelled: derruba só se for a
 * assinatura que está na conta (outro pagamento válido não é desfeito por uma assinatura velha ou abandonada).
 * Uma assinatura nova autorizada cancela a antiga no MP (pela fila), senão o cartão seria cobrado duas vezes por mês.
 */
async function tratarAssinatura(admin: Admin, a: AssinaturaMp) {
  const ref = lerReferencia(a.external_reference);
  if (!ref || (ref.produto !== "plano" && ref.produto !== "studio" && ref.produto !== "combo")) return;
  const ativa = a.status === "authorized";
  const proxima = dataValida(a.next_payment_date);

  await gravar(admin, ref.userId, null, async (conta) => {
    const m: Mudanca = { assinatura: { id: a.id, produto: ref.produto, status: a.status } };
    if (a.status === "pending") return m;
    const antigas = new Set<string>();
    const trocar = (atual: LinhaPlano) => {
      if (atual?.provider_subscription_id && atual.provider_subscription_id !== a.id) antigas.add(atual.provider_subscription_id);
    };
    const chat = (plano: PlanoPago) => {
      if (ativa) {
        trocar(conta.chat);
        m.chat = { plan: plano, status: "active", provider: "mercadopago", provider_subscription_id: a.id, current_period_end: vencimento(conta.chat?.current_period_end, proxima) };
      } else if (conta.chat?.provider_subscription_id === a.id) m.chat = { plan: "free", status: a.status };
      else log.info("assinatura_ignorada", { user: ref.userId, assinatura: a.id, status: a.status });
    };

    if (ref.produto === "plano") {
      chat(ref.plano);
      if (ativa && ref.plano === "business") m.equipe = await equipeDe(admin, ref.userId, ref.assentos);
    } else {
      // Assinatura do Studio (ou do combinado): os créditos entram a cada pagamento aprovado (acima).
      const combo = ref.produto === "combo";
      const plano = ref.produto === "combo" ? COMBO_STUDIO.studio : ref.plano;
      if (ativa) {
        trocar(conta.studio);
        m.studio = { plano, combo, ciclo: "mensal", status: "active", provider_subscription_id: a.id, current_period_end: vencimento(conta.studio?.current_period_end, proxima) };
      } else if (conta.studio?.provider_subscription_id === a.id) m.studio = { plano: String(conta.studio.plano), status: a.status };
      if (combo) chat(COMBO_STUDIO.chat);
    }
    if (antigas.size) m.cancelar = [...antigas];
    return m;
  });
  log.info("assinatura_atualizada", { user: ref.userId, produto: ref.produto, status: a.status });
}

/**
 * Vencimento de uma assinatura autorizada: a próxima cobrança. Se já havia um vencimento mais longe (ex.: Pix anual), fica o maior.
 * Sem a data no MP: fica o vencimento que já havia; sem nenhum, vazio, e a assinatura vale enquanto estiver autorizada
 * (assinaturaVale, lib/plans.ts).
 */
function vencimento(atual: string | null | undefined, proxima: Date | null): string | null {
  const a = dataValida(atual);
  if (!proxima) return a ? a.toISOString() : null; // sem a data no MP, o vencimento que já existia fica
  return a && a > proxima ? a.toISOString() : proxima.toISOString();
}

/**
 * Período comprado por um pagamento único (Pix/cartão à vista) de `meses` meses, sem perder o que já foi pago
 * (mesma ideia do vencimento() do cartão: nunca encurta):
 *  - mesmo plano ainda valendo na aprovação: soma a partir do vencimento atual (renovar antes do fim não perde dias).
 *    Cobrança de assinatura no cartão (ou linha com assinatura no cartão ativa) não soma: o vencimento é a próxima
 *    cobrança, e somar daria um mês a mais a cada cobrança; fica o maior entre o atual e aprovação + meses;
 *  - outro plano: começa na aprovação; se o atual vale até mais longe, devolve "manter" e a linha fica como está
 *    (sem proporcional: estender o plano novo até o fim do atual daria meses de um plano mais caro de graça).
 * Devolve null quando este pagamento já está na linha (aviso repetido depois de uma falha no meio: não soma duas vezes).
 */
function periodoPago(
  atual: LinhaPlano,
  mesmoPlano: boolean,
  id: string,
  aprovado: Date,
  meses: number,
  cartao: boolean,
): { inicio: Date; fim: Date; estende: boolean } | "manter" | null {
  if (atual?.ultimo_pagamento_id === id) return null;
  const fimAtual = atual?.status === "active" ? dataValida(atual.current_period_end) : null;
  const vigente = fimAtual && fimAtual > aprovado ? fimAtual : null;
  const fim = somaMeses(aprovado, meses);
  if (vigente && mesmoPlano) {
    if (cartao || atual?.provider_subscription_id) return { inicio: aprovado, fim: vigente > fim ? vigente : fim, estende: false };
    return { inicio: vigente, fim: somaMeses(vigente, meses), estende: true };
  }
  if (vigente && vigente > fim) return "manter";
  return { inicio: aprovado, fim, estende: false };
}

function dataValida(v: string | null | undefined): Date | null {
  if (!v) return null;
  const d = new Date(v);
  return Number.isNaN(d.getTime()) ? null : d;
}

function somaMeses(d: Date, meses: number): Date {
  const r = new Date(d);
  r.setMonth(r.getMonth() + meses);
  return r;
}

// ---------------------------------------------------------------- Equipe e indicação

/** Business: lugares comprados e o e-mail do gestor, que entra como membro ativo. */
async function equipeDe(admin: Admin, dono: string, assentos: number): Promise<Mudanca["equipe"]> {
  const { data, error } = await admin.auth.admin.getUserById(dono);
  if (error) throw error;
  return { assentos, email: (data.user?.email ?? "").toLowerCase() };
}

/**
 * Comissão do afiliado que trouxe esta pessoa, pelo modelo que ele escolheu (lib/afiliados.ts: calcularComissao).
 * CPA só no primeiro pagamento que gera comissão; revshare nos primeiros meses a contar desse primeiro pagamento.
 */
async function comissaoAfiliado(admin: Admin, ref: Extract<Referencia, { produto: "plano" }>, p: PagamentoMp): Promise<Mudanca["comissao"]> {
  const { data: ind } = ok(await admin.from("afiliado_indicacoes").select("afiliado").eq("indicado", ref.userId).maybeSingle());
  if (!ind) return undefined;
  const { data: af } = ok(
    await admin.from("afiliados").select("modelo,hibrido_aprovado,cpa_centavos,revshare_pct").eq("user_id", ind.afiliado).eq("status", "ativo").maybeSingle(),
  );
  if (!af) return undefined;
  const plano = planoDaComissao(ref.plano, ref.assentos);
  const { data: linha, error: eRegra } = await admin.from("afiliado_regras").select("cpa_centavos,revshare_pct,revshare_meses,hibrido_cpa_fracao,hibrido_pct").eq("plano", plano).maybeSingle();
  if (eRegra) log.warn("afiliado_regras_indisponiveis", { err: eRegra });
  const regra: Regra = linha ? { ...linha, revshare_pct: Number(linha.revshare_pct), hibrido_cpa_fracao: Number(linha.hibrido_cpa_fracao), hibrido_pct: Number(linha.hibrido_pct) } : REGRAS_PADRAO[plano];

  const aprovado = dataValida(p.date_approved) ?? new Date();
  const { data: primeira } = ok(
    await admin.from("afiliado_comissoes").select("created_at").eq("indicado", ref.userId).gt("centavos", 0).neq("status", "cancelada").order("created_at").limit(1).maybeSingle(),
  );
  const inicio = dataValida(primeira?.created_at);
  const dentroDoPrazo = !inicio || aprovado < somaMeses(inicio, regra.revshare_meses);
  if (!inicio || dentroDoPrazo) {
    if (await mesmaPessoa(admin, ref.userId, ind.afiliado, p)) {
      log.security("comissao_recusada", { indicado: ref.userId, motivo: "autoindicacao" });
      return undefined;
    }
  }
  const pago = Math.round(p.transaction_amount * 100);
  const modelo: Modelo = MODELOS.includes(af.modelo as Modelo) ? (af.modelo as Modelo) : "revshare";
  const c = calcularComissao({
    modelo, hibridoAprovado: af.hibrido_aprovado, regra, pago, assentos: ref.assentos, primeiro: !inicio, dentroDoPrazo,
    cpaProprio: af.cpa_centavos, pctProprio: af.revshare_pct === null ? null : Number(af.revshare_pct),
  });
  if (!c) return undefined;
  return { afiliado: ind.afiliado, pago, centavos: c.centavos, tipo: c.tipo, libera_em: new Date(aprovado.getTime() + CARENCIA_DIAS * 86_400_000).toISOString() };
}

/** A conta nova e quem indicou são a mesma pessoa? Compara contas, e-mails e o pagador no Mercado Pago. */
async function mesmaPessoa(admin: Admin, indicado: string, quemIndicou: string, p: PagamentoMp): Promise<boolean> {
  if (indicado === quemIndicou) return true;
  const [ra, rb] = await Promise.all([admin.auth.admin.getUserById(indicado), admin.auth.admin.getUserById(quemIndicou)]);
  if (ra.error || rb.error) throw ra.error ?? rb.error;
  const emailQuem = normalizarEmail(rb.data.user?.email);
  const cpfPagador = (p.payer?.identification?.number ?? "").replace(/\D/g, "");
  if (cpfPagador.length === 11) {
    const { data: af } = ok(await admin.from("afiliados").select("pix_tipo,pix_chave").eq("user_id", quemIndicou).maybeSingle());
    if (af?.pix_tipo === "cpf" && af.pix_chave === cpfPagador) return true;
  }
  if (emailQuem && (emailQuem === normalizarEmail(ra.data.user?.email) || emailQuem === normalizarEmail(p.payer?.email))) return true;
  const pagador = p.payer?.id ? String(p.payer.id) : null;
  if (pagador) {
    const { data: sub } = ok(await admin.from("subscriptions").select("provider_customer_id").eq("user_id", quemIndicou).maybeSingle());
    if (sub?.provider_customer_id === pagador) return true;
    const { count } = ok(await admin.from("pagamentos_mp").select("payment_id", { count: "exact", head: true }).eq("user_id", quemIndicou).eq("payer_id", pagador));
    if (count) return true;
  }
  return false;
}

/** E-mail comparável: minúsculas, sem "+apelido" e, no Gmail, sem pontos (todos chegam na mesma caixa). */
function normalizarEmail(e: string | null | undefined): string | null {
  const [local, dominio] = (e ?? "").trim().toLowerCase().split("@");
  if (!local || !dominio) return null;
  const base = local.split("+")[0];
  if (dominio === "gmail.com" || dominio === "googlemail.com") return `${base.replace(/\./g, "")}@gmail.com`;
  return `${base}@${dominio}`;
}
