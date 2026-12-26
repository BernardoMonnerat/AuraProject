/**
 * Cliente mínimo do Mercado Pago (só servidor). Sem MERCADOPAGO_ACCESS_TOKEN, o checkout roda em
 * modo de demonstração. Documentação: https://www.mercadopago.com.br/developers/pt/reference
 */
import "server-only";
import { createHmac, timingSafeEqual } from "node:crypto";
import { pacoteCode, type Ciclo, type PacoteCodeId, type PlanoPago } from "./precos";
import { isPlanoStudio, type PlanoStudioId } from "./studio";
import { enderecoServico } from "./simulacao";
import { cancelarAssinaturaStripe, ehAssinaturaStripe } from "./stripe";

// Na simulação local (lib/simulacao.ts), AURA_SIM_MERCADOPAGO_URL troca a base pela imitação.
const API = () => enderecoServico("AURA_SIM_MERCADOPAGO_URL", "https://api.mercadopago.com");

export function tokenMp(): string | null {
  const t = (process.env.MERCADOPAGO_ACCESS_TOKEN ?? "").trim();
  return t || null;
}

async function mp<T>(path: string, init: RequestInit & { idempotencia?: string } = {}): Promise<T> {
  const token = tokenMp();
  if (!token) throw new Error("mercadopago_nao_configurado");
  const headers: Record<string, string> = { Authorization: `Bearer ${token}`, "Content-Type": "application/json" };
  if (init.idempotencia) headers["X-Idempotency-Key"] = init.idempotencia;
  const r = await fetch(`${API()}${path}`, { ...init, headers, cache: "no-store", signal: AbortSignal.timeout(15_000) });
  if (!r.ok) throw new Error(`mercadopago_${r.status}`);
  return (await r.json()) as T;
}

/**
 * Referência que viaja com o pagamento e volta no aviso: quem pagou, o quê, ciclo e lugares.
 * Formatos: "user|pro|mensal|1", "user|business|anual|5", "user|pacote|unico|1" (o antigo, sem lugares, ainda vale),
 * Studio: "user|studio-start|mensal|1" ou "user|studio-start|anual|1" (plano do Studio), "user|studio-pacote|unico|1" (créditos avulsos)
 * e "user|combo|mensal|1" (Aura Pro + Studio Criador; fora de venda desde a 1.11.0).
 */
export type Referencia =
  | { userId: string; produto: "plano"; plano: PlanoPago; ciclo: Ciclo; assentos: number }
  | { userId: string; produto: "pacote" }
  | { userId: string; produto: "studio"; plano: PlanoStudioId; ciclo: Ciclo }
  | { userId: string; produto: "studio-pacote" }
  | { userId: string; produto: "combo" }
  | { userId: string; produto: "code-pacote"; pacote: PacoteCodeId };

export function referencia(userId: string, plano: PlanoPago | "pacote" | PlanoStudioId | "studio-pacote" | "combo" | PacoteCodeId, ciclo: Ciclo | "unico", assentos = 1): string {
  return `${userId}|${plano}|${ciclo}|${assentos}`;
}
export function lerReferencia(ref: unknown): Referencia | null {
  if (typeof ref !== "string") return null;
  const [userId, plano, ciclo, lugares] = ref.split("|");
  if (!/^[0-9a-f-]{36}$/i.test(userId ?? "")) return null;
  if (plano === "pacote" && ciclo === "unico") return { userId, produto: "pacote" };
  if (plano === "studio-pacote" && ciclo === "unico") return { userId, produto: "studio-pacote" };
  const pc = pacoteCode(plano);
  if (pc && ciclo === "unico") return { userId, produto: "code-pacote", pacote: pc.id };
  if (isPlanoStudio(plano) && (ciclo === "mensal" || ciclo === "anual")) return { userId, produto: "studio", plano, ciclo };
  if (plano === "combo" && ciclo === "mensal") return { userId, produto: "combo" };
  if (plano !== "pro" && plano !== "business") return null;
  if (ciclo !== "mensal" && ciclo !== "anual") return null;
  const assentos = plano === "business" ? Math.min(Math.max(1, Number.parseInt(lugares ?? "1", 10) || 1), 500) : 1;
  return { userId, produto: "plano", plano, ciclo, assentos };
}

export type PagamentoMp = {
  /** Número no Mercado Pago; "pi_..." na Stripe (lib/stripe.ts). */
  id: number | string;
  /** approved, pending, rejected, cancelled, refunded (estornado), charged_back (contestado no cartão), in_mediation... */
  status: string;
  transaction_amount: number;
  external_reference?: string;
  /** Quando foi aprovado: o vencimento do plano conta daqui (não da hora em que o aviso chegou). */
  date_approved?: string | null;
  payer?: { id?: string | number | null; email?: string | null; identification?: { type?: string | null; number?: string | null } | null };
  /** "recurring_payment" nas cobranças de uma assinatura no cartão (preapproval); o vencimento delas segue a próxima cobrança. */
  operation_type?: string;
  point_of_interaction?: { transaction_data?: { qr_code?: string; qr_code_base64?: string } };
  /** Moeda do valor. Sem ela, real (Mercado Pago). Outra moeda: pagamento internacional (lib/stripe.ts). */
  currency_id?: string;
  provedor?: "mercadopago" | "stripe";
  /** Assinatura da Stripe ("sub_...") que gerou a cobrança: renovação e cancelamento passam por ela. */
  assinatura_externa?: string | null;
};

/** O Pix vale de 30 a 35 minutos: hora redonda de 5 em 5, para o mesmo pedido repetido ter exatamente o mesmo conteúdo. */
export const vencimentoPix = () => new Date(Math.ceil(Date.now() / 300_000) * 300_000 + 30 * 60_000);

export async function criarPix(p: { valorCentavos: number; descricao: string; email: string; nome: string; ref: string; avisoUrl: string; chave: string; vence: Date }) {
  return mp<PagamentoMp>("/v1/payments", {
    method: "POST",
    idempotencia: p.chave,
    body: JSON.stringify({
      transaction_amount: p.valorCentavos / 100,
      description: p.descricao,
      payment_method_id: "pix",
      payer: { email: p.email, first_name: p.nome.split(" ")[0] },
      external_reference: p.ref,
      notification_url: p.avisoUrl,
      date_of_expiration: p.vence.toISOString(),
    }),
  });
}

/** Assinatura no cartão com renovação automática (preapproval). Devolve o link do ambiente seguro do MP. */
export async function criarAssinaturaCartao(p: { valorCentavos: number; meses: number; motivo: string; email: string; ref: string; voltaUrl: string; chave: string }) {
  return mp<{ id: string; init_point: string }>("/preapproval", {
    method: "POST",
    idempotencia: p.chave,
    body: JSON.stringify({
      reason: p.motivo,
      external_reference: p.ref,
      payer_email: p.email,
      back_url: p.voltaUrl,
      status: "pending",
      auto_recurring: { frequency: p.meses, frequency_type: "months", transaction_amount: p.valorCentavos / 100, currency_id: "BRL" },
    }),
  });
}

/** Pagamento avulso no cartão (Checkout Pro do MP): devolve o link do ambiente seguro. Usado no pacote extra. */
export async function criarPreferenciaCartao(p: { valorCentavos: number; titulo: string; email: string; ref: string; voltaUrl: string; avisoUrl: string }) {
  return mp<{ id: string; init_point: string }>("/checkout/preferences", {
    method: "POST",
    body: JSON.stringify({
      items: [{ title: p.titulo, quantity: 1, unit_price: p.valorCentavos / 100, currency_id: "BRL" }],
      payer: { email: p.email },
      external_reference: p.ref,
      notification_url: p.avisoUrl,
      back_urls: { success: p.voltaUrl, pending: p.voltaUrl, failure: p.voltaUrl },
      auto_return: "approved",
      payment_methods: { excluded_payment_types: [{ id: "ticket" }] },
    }),
  });
}

export function buscarPagamento(id: string) {
  return mp<PagamentoMp>(`/v1/payments/${encodeURIComponent(id)}`);
}
/** Assinatura no cartão (preapproval). status: pending (sem cartão ainda), authorized, paused ou cancelled (definitivo). */
export type AssinaturaMp = {
  id: string;
  status: string;
  external_reference?: string;
  /** Data da próxima cobrança: enquanto autorizada, a assinatura vale até aqui (mais a tolerância de lib/plans.ts). */
  next_payment_date?: string | null;
  auto_recurring?: { transaction_amount?: number };
};
export function buscarAssinatura(id: string) {
  return mp<AssinaturaMp>(`/preapproval/${encodeURIComponent(id)}`);
}

/** Cobrança de uma assinatura (aviso "subscription_authorized_payment"): aponta a assinatura e o pagamento gerado. */
export function buscarCobrancaAssinatura(id: string) {
  return mp<{ id: number | string; preapproval_id?: string; status?: string; external_reference?: string; payment?: { id?: number | string; status?: string } }>(
    `/authorized_payments/${encodeURIComponent(id)}`,
  );
}

/**
 * Cancela uma assinatura no cartão (PUT /preapproval/{id} com status "cancelled"; não tem volta).
 * Já cancelada ou inexistente no MP: não faz nada. Qualquer outra falha lança erro (quem chama decide o que fazer).
 */
export async function cancelarAssinatura(id: string): Promise<void> {
  if (ehAssinaturaStripe(id)) return cancelarAssinaturaStripe(id);
  let atual: AssinaturaMp;
  try {
    atual = await buscarAssinatura(id);
  } catch (err) {
    if ((err as Error)?.message === "mercadopago_404") return;
    throw err;
  }
  if (atual.status === "cancelled") return;
  await mp<AssinaturaMp>(`/preapproval/${encodeURIComponent(id)}`, { method: "PUT", body: JSON.stringify({ status: "cancelled" }) });
}

/**
 * Confere a assinatura do aviso (x-signature) com MERCADOPAGO_WEBHOOK_SECRET.
 * Mesmo com a assinatura válida, o aviso só serve de gatilho: o status é sempre relido na API do MP.
 */
export function avisoAutentico(req: Request, dataId: string): boolean {
  const segredo = (process.env.MERCADOPAGO_WEBHOOK_SECRET ?? "").trim();
  if (!segredo) return false;
  const sig = req.headers.get("x-signature") ?? "";
  const reqId = req.headers.get("x-request-id") ?? "";
  const partes = Object.fromEntries(sig.split(",").map((p) => p.trim().split("=") as [string, string]));
  if (!partes.ts || !partes.v1) return false;
  const manifesto = `id:${dataId.toLowerCase()};request-id:${reqId};ts:${partes.ts};`;
  const esperado = createHmac("sha256", segredo).update(manifesto).digest("hex");
  const a = Buffer.from(esperado);
  const b = Buffer.from(partes.v1);
  return a.length === b.length && timingSafeEqual(a, b);
}
