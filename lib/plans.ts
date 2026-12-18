export type PlanId = "visitante" | "free" | "pro" | "business";

/**
 * Every financial limit lives here and is enforced on the server from the plan stored in
 * `subscriptions` (never from anything the browser sends). Change numbers, not the checks.
 */
export interface PlanLimits {
  label: string;
  /** Successful requests per UTC day (compare = 1 per model, synthesis = 1). */
  dailyRequests: number;
  /** Requests started per rolling minute, including compare columns. */
  perMinute: number;
  /** Requests allowed to run at the same time (compare needs 3). */
  maxConcurrent: number;
  /** Provider spend per UTC day, in USD, as reported by the provider layer. */
  dailyCostUsd: number;
  /**
   * Monthly spend (USD, calendar month UTC) on premium models (GPT, Claude, Gemini Pro). Past it, Aura Auto keeps
   * answering with the included (cheaper) models until the month turns; manual premium picks are refused.
   * Sized in scripts/precificacao.mjs so every paid plan stays profitable.
   */
  monthlyPremiumUsd: number;
  /** Hard monthly spend ceiling (USD, all models). Past it, requests stop until the month turns ("fair use"). */
  monthlyMaxUsd: number;
  /** Cap on completion tokens per request. */
  maxOutputTokens: number;
  /** Cap on conversation history sent to the model, in characters (~4 chars per token). */
  maxContextChars: number;
  maxCompareModels: number;
  premiumModels: boolean;
  /** Buscas na internet por dia (0 = sem busca). Cada busca custa ~US$ 0,012 (3 resultados). */
  webPorDia: number;
  /**
   * Quem paga mês a mês tem cota maior que quem paga o ano (o anual já sai mais barato por mês). Calculado em
   * scripts/precificacao-planos.mjs para sobrar pelo menos R$ 10 por pessoa no pior caso, inclusive no Empresa.
   */
  mensal?: { monthlyPremiumUsd: number; monthlyMaxUsd: number };
}

/** Early Access: premium models are unlocked on Free while we learn what people use. Flip to false to gate them. */
export const EARLY_ACCESS = false; // true deu prejuízo na conta (scripts/precificacao.mjs): o grátis só usa os modelos econômicos

export const PLANS: Record<PlanId, PlanLimits> = {
  /**
   * Quem usa a Aura sem conta. Só as IAs econômicas, respostas mais curtas, nada fica salvo.
   * Custo máximo por visitante ≈ US$ 0,03/dia; o servidor inteiro tem um teto diário (lib/visitante.ts).
   */
  visitante: {
    label: "Visitante",
    dailyRequests: 15,
    perMinute: 5,
    maxConcurrent: 3,
    dailyCostUsd: 0.03,
    monthlyPremiumUsd: 0,
    monthlyMaxUsd: 0.3,
    maxOutputTokens: 1500,
    maxContextChars: 16_000,
    maxCompareModels: 3,
    premiumModels: false,
    webPorDia: 0,
  },
  free: {
    label: "Free",
    dailyRequests: 30,
    perMinute: 8,
    maxConcurrent: 4,
    dailyCostUsd: 0.15,
    monthlyPremiumUsd: 0,
    monthlyMaxUsd: 1,
    maxOutputTokens: 4096,
    maxContextChars: 48_000,
    maxCompareModels: 3,
    premiumModels: EARLY_ACCESS,
    webPorDia: 3,
  },
  pro: {
    label: "Pro",
    dailyRequests: 300,
    perMinute: 30,
    maxConcurrent: 6,
    dailyCostUsd: 1,
    // Dez/2026: IAs top passaram a ser GPT-6.3, Claude Fable 5.2 e Gemini 4 (~2,7× mais caras); ≈ 240 mensagens top.
    // Pior caso (anual, gasta tudo) ainda dá lucro: scripts/precificacao.mjs e precificacao-planos.mjs.
    monthlyPremiumUsd: 7.5,
    monthlyMaxUsd: 8.5,
    mensal: { monthlyPremiumUsd: 9.15, monthlyMaxUsd: 10.15 }, // ≈ 530 mensagens no Auto (dez/2026)
    maxOutputTokens: 8192,
    maxContextChars: 96_000,
    maxCompareModels: 3,
    premiumModels: true,
    webPorDia: 40,
  },
  business: {
    label: "Business",
    dailyRequests: 600,
    perMinute: 60,
    maxConcurrent: 10,
    dailyCostUsd: 2,
    // ≈ 380 mensagens top. Pior caso no anual ainda dá lucro (scripts/precificacao-planos.mjs).
    monthlyPremiumUsd: 12,
    monthlyMaxUsd: 13.5,
    mensal: { monthlyPremiumUsd: 14.2, monthlyMaxUsd: 15.7 }, // ≈ 820 mensagens no Auto; limitado pelo Empresa mensal
    maxOutputTokens: 8192,
    maxContextChars: 120_000,
    maxCompareModels: 3,
    premiumModels: true,
    webPorDia: 80,
  },
};

/** Plano de quem tem conta (nunca devolve "visitante": esse só vale para quem não entrou). */
export function planFor(id: string | null | undefined): PlanLimits {
  if (id === "pro" || id === "business") return PLANS[id];
  return PLANS.free;
}

/**
 * Dias de tolerância depois do vencimento (current_period_end) antes de a conta voltar ao grátis.
 * Pix/cartão único: cobre o atraso entre o pagamento da renovação e a chegada do aviso do Mercado Pago.
 */
export const TOLERANCIA_VENCIMENTO_DIAS = 3;

/**
 * Assinatura no cartão (preapproval): current_period_end é a data da próxima cobrança, e se ela falha o MP
 * tenta de novo por vários dias antes de pausar/cancelar. Enquanto isso a conta continua valendo.
 */
export const TOLERANCIA_CARTAO_DIAS = 10;

/**
 * Uma assinatura paga (subscriptions ou studio_assinaturas) vale agora?
 * Só com status "active" e vencimento vazio (assinatura no cartão autorizada, sem data informada pelo MP)
 * ou ainda não passado, contando a tolerância acima (a do cartão quando há provider_subscription_id).
 * Pix/cartão único sempre gravam o vencimento. Quem chama precisa selecionar provider_subscription_id.
 */
export function assinaturaVale(
  a: { status?: string | null; current_period_end?: string | null; provider_subscription_id?: string | null } | null | undefined,
  agora = new Date(),
): boolean {
  if (!a || a.status !== "active") return false;
  if (!a.current_period_end) return true;
  const fim = new Date(a.current_period_end).getTime();
  if (Number.isNaN(fim)) return false;
  const dias = a.provider_subscription_id ? TOLERANCIA_CARTAO_DIAS : TOLERANCIA_VENCIMENTO_DIAS;
  return fim + dias * 86_400_000 > agora.getTime();
}
