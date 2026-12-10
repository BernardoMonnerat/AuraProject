export type PlanId = "free" | "pro" | "business";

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
}

/** Early Access: premium models are unlocked on Free while we learn what people use. Flip to false to gate them. */
export const EARLY_ACCESS = false; // true deu prejuízo na conta (scripts/precificacao.mjs): o grátis só usa os modelos econômicos

export const PLANS: Record<PlanId, PlanLimits> = {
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
  },
  pro: {
    label: "Pro",
    dailyRequests: 300,
    perMinute: 30,
    maxConcurrent: 6,
    dailyCostUsd: 1,
    monthlyPremiumUsd: 8,
    monthlyMaxUsd: 9.5,
    maxOutputTokens: 8192,
    maxContextChars: 96_000,
    maxCompareModels: 3,
    premiumModels: true,
  },
  business: {
    label: "Business",
    dailyRequests: 600,
    perMinute: 60,
    maxConcurrent: 10,
    dailyCostUsd: 2,
    monthlyPremiumUsd: 12,
    monthlyMaxUsd: 14.5,
    maxOutputTokens: 8192,
    maxContextChars: 120_000,
    maxCompareModels: 3,
    premiumModels: true,
  },
};

export function planFor(id: string | null | undefined): PlanLimits {
  return PLANS[(id as PlanId) ?? "free"] ?? PLANS.free;
}
