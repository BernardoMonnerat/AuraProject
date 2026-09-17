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
  /** Cap on completion tokens per request. */
  maxOutputTokens: number;
  /** Cap on conversation history sent to the model, in characters (~4 chars per token). */
  maxContextChars: number;
  maxCompareModels: number;
  premiumModels: boolean;
}

/** Early Access: premium models are unlocked on Free while we learn what people use. Flip to false to gate them. */
export const EARLY_ACCESS = true;

export const PLANS: Record<PlanId, PlanLimits> = {
  free: {
    label: "Free",
    dailyRequests: 40,
    perMinute: 8,
    maxConcurrent: 4,
    dailyCostUsd: 0.75,
    maxOutputTokens: 4096,
    maxContextChars: 48_000,
    maxCompareModels: 3,
    premiumModels: EARLY_ACCESS,
  },
  pro: {
    label: "Pro",
    dailyRequests: 1000,
    perMinute: 30,
    maxConcurrent: 6,
    dailyCostUsd: 10,
    maxOutputTokens: 8192,
    maxContextChars: 96_000,
    maxCompareModels: 3,
    premiumModels: true,
  },
  business: {
    label: "Business",
    dailyRequests: 5000,
    perMinute: 60,
    maxConcurrent: 10,
    dailyCostUsd: 50,
    maxOutputTokens: 8192,
    maxContextChars: 120_000,
    maxCompareModels: 3,
    premiumModels: true,
  },
};

export function planFor(id: string | null | undefined): PlanLimits {
  return PLANS[(id as PlanId) ?? "free"] ?? PLANS.free;
}
