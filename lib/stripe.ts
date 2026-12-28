/**
 * Pagamento internacional pela Stripe (2.20.0, só servidor): quem compra em outra moeda (lib/moedas.ts) paga no cartão
 * pela página de pagamento da Stripe, na moeda do país. O Mercado Pago continua sendo o pagamento em real (Pix e cartão).
 *
 * - Sem STRIPE_SECRET_KEY: a compra em outra moeda roda em modo de demonstração, como o Mercado Pago sem chave.
 * - Planos mensais e anuais viram assinatura que renova sozinha; pacotes são pagamento único.
 * - O aviso (app/api/pagamentos/stripe) confere a assinatura do aviso, relê tudo na API (o aviso nunca é a fonte da
 *   verdade), converte para o mesmo formato do Mercado Pago e entrega a lib/pagamentos.ts, que confere o valor na moeda,
 *   concede o plano ou os créditos e desfaz em estorno ou contestação, como no real.
 * - Versão da API fixa (2024-06-20): é nela que a fatura traz o payment_intent e os metadados da assinatura.
 * Variáveis: STRIPE_SECRET_KEY e STRIPE_WEBHOOK_SECRET (o aviso: checkout.session.completed,
 * checkout.session.async_payment_succeeded, invoice.paid, charge.refunded, charge.dispute.created).
 */
import "server-only";
import { createHmac, timingSafeEqual } from "node:crypto";
import { CASAS, type Moeda } from "./moedas";
import { enderecoServico } from "./simulacao";
import type { PagamentoMp } from "./mercadopago";
import { log } from "./log";

const API = () => enderecoServico("AURA_SIM_STRIPE_URL", "https://api.stripe.com");
const VERSAO = "2024-06-20";

export function chaveStripe(): string | null {
  const t = (process.env.STRIPE_SECRET_KEY ?? "").trim();
  return t || null;
}

/** Corpo no formato da Stripe (application/x-www-form-urlencoded com colchetes). */
function formulario(dados: Record<string, string | number | undefined>): string {
  const u = new URLSearchParams();
  for (const [k, v] of Object.entries(dados)) if (v !== undefined) u.append(k, String(v));
  return u.toString();
}

async function st<T>(path: string, init: { metodo?: "GET" | "POST" | "DELETE"; dados?: Record<string, string | number | undefined>; idempotencia?: string } = {}): Promise<T> {
  const chave = chaveStripe();
  if (!chave) throw new Error("stripe_nao_configurado");
  const headers: Record<string, string> = { Authorization: `Bearer ${chave}`, "Stripe-Version": VERSAO };
  if (init.dados) headers["Content-Type"] = "application/x-www-form-urlencoded";
  if (init.idempotencia) headers["Idempotency-Key"] = init.idempotencia;
  const r = await fetch(`${API()}/v1${path}`, {
    method: init.metodo ?? (init.dados ? "POST" : "GET"),
    headers,
    body: init.dados ? formulario(init.dados) : undefined,
    cache: "no-store",
    signal: AbortSignal.timeout(15_000),
  });
  if (!r.ok) throw new Error(`stripe_${r.status}`);
  return (await r.json()) as T;
}

/**
 * Abre a página de pagamento da Stripe. `intervalo` = assinatura que renova sozinha (mensal ou anual); sem ele,
 * pagamento único. O valor vem pronto do servidor, na menor unidade da moeda.
 */
export async function criarSessao(p: {
  valor: number;
  moeda: Exclude<Moeda, "BRL">;
  titulo: string;
  email: string;
  ref: string;
  voltaUrl: string;
  cancelaUrl: string;
  intervalo?: "month" | "year";
  idioma?: string;
  chave: string;
}): Promise<{ id: string; url: string }> {
  const dados: Record<string, string | number | undefined> = {
    mode: p.intervalo ? "subscription" : "payment",
    customer_email: p.email,
    "line_items[0][quantity]": 1,
    "line_items[0][price_data][currency]": p.moeda.toLowerCase(),
    "line_items[0][price_data][unit_amount]": p.valor,
    "line_items[0][price_data][product_data][name]": p.titulo,
    "metadata[ref]": p.ref,
    success_url: p.voltaUrl,
    cancel_url: p.cancelaUrl,
    locale: p.idioma ?? "auto",
  };
  if (p.intervalo) {
    dados["line_items[0][price_data][recurring][interval]"] = p.intervalo;
    dados["subscription_data[metadata][ref]"] = p.ref;
  } else {
    dados["payment_intent_data[metadata][ref]"] = p.ref;
  }
  const s = await st<{ id: string; url: string | null }>("/checkout/sessions", { dados, idempotencia: p.chave });
  if (!s.url) throw new Error("stripe_sem_url");
  return { id: s.id, url: s.url };
}

// ---------------------------------------------------------------- Leitura (fonte da verdade)

type Sessao = {
  id: string;
  mode: "payment" | "subscription" | "setup";
  payment_status: "paid" | "unpaid" | "no_payment_required";
  payment_intent: string | null;
  amount_total: number | null;
  currency: string | null;
  created: number;
  metadata?: Record<string, string> | null;
  customer?: string | null;
};
type Fatura = {
  id: string;
  status: string;
  paid: boolean;
  amount_paid: number;
  currency: string;
  payment_intent: string | null;
  subscription: string | null;
  customer: string | null;
  status_transitions?: { paid_at?: number | null };
  subscription_details?: { metadata?: Record<string, string> | null } | null;
  lines?: { data?: { metadata?: Record<string, string> | null }[] };
};
type Cobranca = { id: string; payment_intent: string | null; refunded: boolean; disputed: boolean; amount: number; currency: string; customer: string | null; created: number };
type Intencao = { id: string; metadata?: Record<string, string> | null; invoice?: string | null; amount_received: number; currency: string; created: number; customer?: string | null };
export type AssinaturaStripe = { id: string; status: string; current_period_end: number; metadata?: Record<string, string> | null };

const maior = (minimo: number, moeda: string) => minimo / 10 ** (CASAS[moeda.toUpperCase() as Moeda] ?? 2);
const quando = (s: number | null | undefined) => (s ? new Date(s * 1000).toISOString() : null);

/** Pagamento no formato do Mercado Pago, com a moeda e a assinatura da Stripe (lib/pagamentos.ts entende os dois). */
export type PagamentoStripe = PagamentoMp & { currency_id: string; provedor: "stripe" };

/** Sessão de pagamento único paga (pacotes e planos sem renovação). As assinaturas entram pela fatura. */
export async function pagamentoDaSessao(id: string): Promise<PagamentoStripe | null> {
  const s = await st<Sessao>(`/checkout/sessions/${encodeURIComponent(id)}`);
  if (s.mode !== "payment" || !s.payment_intent || !s.currency) return null;
  return {
    id: s.payment_intent,
    status: s.payment_status === "paid" ? "approved" : "pending",
    transaction_amount: maior(s.amount_total ?? 0, s.currency),
    currency_id: s.currency.toUpperCase(),
    external_reference: s.metadata?.ref,
    date_approved: quando(s.created),
    payer: { id: s.customer ?? null },
    provedor: "stripe",
  };
}

/** Fatura paga de uma assinatura (a primeira e cada renovação). O id é o do pagamento, o mesmo que volta no estorno. */
export async function pagamentoDaFatura(id: string): Promise<PagamentoStripe | null> {
  const f = await st<Fatura>(`/invoices/${encodeURIComponent(id)}`);
  if (!f.paid || f.status !== "paid") return null;
  const ref = f.subscription_details?.metadata?.ref ?? f.lines?.data?.find((l) => l.metadata?.ref)?.metadata?.ref;
  return {
    id: f.payment_intent ?? f.id,
    status: "approved",
    transaction_amount: maior(f.amount_paid, f.currency),
    currency_id: f.currency.toUpperCase(),
    external_reference: ref,
    date_approved: quando(f.status_transitions?.paid_at),
    payer: { id: f.customer },
    operation_type: "recurring_payment",
    provedor: "stripe",
    assinatura_externa: f.subscription,
  };
}

/** Estorno total ou contestação no cartão: devolve o pagamento com o status que desfaz o que ele concedeu. */
export async function pagamentoDaCobranca(id: string): Promise<PagamentoStripe | null> {
  const c = await st<Cobranca>(`/charges/${encodeURIComponent(id)}`);
  if (!c.payment_intent) return null;
  const status = c.disputed ? "charged_back" : c.refunded ? "refunded" : null;
  if (!status) {
    // Estorno parcial: nada muda sozinho (o suporte decide), mas fica anotado para alguém olhar.
    log.warn("stripe_estorno_parcial", { cobranca: c.id, intencao: c.payment_intent });
    return null;
  }
  const pi = await st<Intencao>(`/payment_intents/${encodeURIComponent(c.payment_intent)}`);
  let ref = pi.metadata?.ref;
  if (!ref && pi.invoice) {
    const f = await st<Fatura>(`/invoices/${encodeURIComponent(pi.invoice)}`);
    ref = f.subscription_details?.metadata?.ref ?? f.lines?.data?.find((l) => l.metadata?.ref)?.metadata?.ref;
  }
  return {
    id: c.payment_intent,
    status,
    transaction_amount: maior(c.amount, c.currency),
    currency_id: c.currency.toUpperCase(),
    external_reference: ref,
    payer: { id: c.customer },
    provedor: "stripe",
  };
}

export const ehAssinaturaStripe = (id: string | null | undefined): id is string => typeof id === "string" && id.startsWith("sub_");

export function buscarAssinaturaStripe(id: string) {
  return st<AssinaturaStripe>(`/subscriptions/${encodeURIComponent(id)}`);
}

/** Assinatura ainda cobra (ativa, em teste ou com pagamento atrasado que a Stripe vai tentar de novo). */
export async function assinaturaStripeAtiva(id: string): Promise<boolean> {
  const a = await buscarAssinaturaStripe(id).catch(() => null);
  return !!a && ["active", "trialing", "past_due", "incomplete"].includes(a.status);
}

/** Cancela na hora: nenhuma cobrança nova. O que já foi pago vale até o fim do período (a conta guarda a data). */
export async function cancelarAssinaturaStripe(id: string): Promise<void> {
  try {
    await st(`/subscriptions/${encodeURIComponent(id)}`, { metodo: "DELETE" });
  } catch (e) {
    // Já cancelada ou inexistente: não há o que cancelar.
    if ((e as Error).message === "stripe_404") return;
    throw e;
  }
}

/**
 * Confere a assinatura do aviso (cabeçalho Stripe-Signature: "t=...,v1=..."): HMAC-SHA256 de "t.corpo" com o segredo
 * do aviso, aceito por até 5 minutos.
 */
export function avisoStripeAutentico(corpo: string, cabecalho: string | null, agora = Date.now()): boolean {
  const segredo = (process.env.STRIPE_WEBHOOK_SECRET ?? "").trim();
  if (!segredo || !cabecalho) return false;
  const partes = cabecalho.split(",").map((p) => p.split("=") as [string, string]);
  const t = Number(partes.find(([k]) => k === "t")?.[1]);
  if (!Number.isFinite(t) || Math.abs(agora / 1000 - t) > 300) return false;
  const esperado = Buffer.from(createHmac("sha256", segredo).update(`${t}.${corpo}`).digest("hex"));
  return partes.some(([k, v]) => {
    if (k !== "v1" || !v) return false;
    const b = Buffer.from(v);
    return b.length === esperado.length && timingSafeEqual(b, esperado);
  });
}
