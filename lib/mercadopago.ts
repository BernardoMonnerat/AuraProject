/**
 * Cliente mínimo do Mercado Pago (só servidor). Sem MERCADOPAGO_ACCESS_TOKEN, o checkout roda em
 * modo de demonstração. Documentação: https://www.mercadopago.com.br/developers/pt/reference
 */
import "server-only";
import { createHmac, timingSafeEqual } from "node:crypto";
import type { Ciclo, PlanoPago } from "./precos";
import { isPlanoStudio, type PlanoStudioId } from "./studio";

const API = "https://api.mercadopago.com";

export function tokenMp(): string | null {
  const t = (process.env.MERCADOPAGO_ACCESS_TOKEN ?? "").trim();
  return t || null;
}

async function mp<T>(path: string, init: RequestInit & { idempotencia?: string } = {}): Promise<T> {
  const token = tokenMp();
  if (!token) throw new Error("mercadopago_nao_configurado");
  const headers: Record<string, string> = { Authorization: `Bearer ${token}`, "Content-Type": "application/json" };
  if (init.idempotencia) headers["X-Idempotency-Key"] = init.idempotencia;
  const r = await fetch(`${API}${path}`, { ...init, headers, cache: "no-store", signal: AbortSignal.timeout(15_000) });
  if (!r.ok) throw new Error(`mercadopago_${r.status}`);
  return (await r.json()) as T;
}

/**
 * Referência que viaja com o pagamento e volta no aviso: quem pagou, o quê, ciclo e lugares.
 * Formatos: "user|pro|mensal|1", "user|business|anual|5", "user|pacote|unico|1" (o antigo, sem lugares, ainda vale),
 * Studio: "user|studio-start|mensal|1" ou "user|studio-start|anual|1" (plano do Studio), "user|studio-pacote|unico|1" (créditos avulsos)
 * e "user|combo|mensal|1" (Aura Pro + Studio Criador).
 */
export type Referencia =
  | { userId: string; produto: "plano"; plano: PlanoPago; ciclo: Ciclo; assentos: number }
  | { userId: string; produto: "pacote" }
  | { userId: string; produto: "studio"; plano: PlanoStudioId; ciclo: Ciclo }
  | { userId: string; produto: "studio-pacote" }
  | { userId: string; produto: "combo" };

export function referencia(userId: string, plano: PlanoPago | "pacote" | PlanoStudioId | "studio-pacote" | "combo", ciclo: Ciclo | "unico", assentos = 1): string {
  return `${userId}|${plano}|${ciclo}|${assentos}`;
}
export function lerReferencia(ref: unknown): Referencia | null {
  if (typeof ref !== "string") return null;
  const [userId, plano, ciclo, lugares] = ref.split("|");
  if (!/^[0-9a-f-]{36}$/i.test(userId ?? "")) return null;
  if (plano === "pacote" && ciclo === "unico") return { userId, produto: "pacote" };
  if (plano === "studio-pacote" && ciclo === "unico") return { userId, produto: "studio-pacote" };
  if (isPlanoStudio(plano) && (ciclo === "mensal" || ciclo === "anual")) return { userId, produto: "studio", plano, ciclo };
  if (plano === "combo" && ciclo === "mensal") return { userId, produto: "combo" };
  if (plano !== "pro" && plano !== "business") return null;
  if (ciclo !== "mensal" && ciclo !== "anual") return null;
  const assentos = plano === "business" ? Math.min(Math.max(1, Number.parseInt(lugares ?? "1", 10) || 1), 500) : 1;
  return { userId, produto: "plano", plano, ciclo, assentos };
}

type PagamentoMp = {
  id: number;
  status: string;
  transaction_amount: number;
  external_reference?: string;
  payer?: { id?: string | number };
  point_of_interaction?: { transaction_data?: { qr_code?: string; qr_code_base64?: string } };
};

export async function criarPix(p: { valorCentavos: number; descricao: string; email: string; nome: string; ref: string; avisoUrl: string; chave: string }) {
  const expira = new Date(Date.now() + 30 * 60_000).toISOString();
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
      date_of_expiration: expira,
    }),
  });
}

/** Assinatura no cartão com renovação automática (preapproval). Devolve o link do ambiente seguro do MP. */
export async function criarAssinaturaCartao(p: { valorCentavos: number; meses: number; motivo: string; email: string; ref: string; voltaUrl: string }) {
  return mp<{ id: string; init_point: string }>("/preapproval", {
    method: "POST",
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
export function buscarAssinatura(id: string) {
  return mp<{ id: string; status: string; external_reference?: string; auto_recurring?: { transaction_amount?: number } }>(`/preapproval/${encodeURIComponent(id)}`);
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
