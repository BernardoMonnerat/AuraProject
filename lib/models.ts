import catalog from "./models.catalog.json";

export type Trait = "low" | "medium" | "high" | "long" | "very long";
export type Provider = "openai" | "anthropic" | "google" | "xai" | "meta" | "mistral" | "openrouter";

export interface AuraModel {
  id: string;
  label: string;
  family: string;
  provider: Provider;
  providerLabel: string;
  openRouterId: string;
  premium: boolean;
  traits: { speed: Trait; reasoning: Trait; coding: Trait; cost: Trait; context: Trait };
  description: string;
  /** One line on what this model is good at. Editorial, not a benchmark. */
  strength: string;
  /** IA econômica que roda por trás (Auto, grátis, depois da cota). Não aparece nas listas para quem tem as IAs top. */
  rapida?: boolean;
  /** IA intermediária: o Auto usa nas tarefas do dia a dia e guarda as top para as difíceis. */
  media?: boolean;
}

export type Tier = keyof typeof catalog.tiers;

export const MODELS: AuraModel[] = catalog.models as AuraModel[];
export const FALLBACK_AUTO_ID: string = catalog.fallbackAuto;
export const LAST_VERIFIED: string = catalog.lastVerified;

/** Used only when a routed model id is rejected by the provider layer (Auto/Fast/Think modes). */
export const FALLBACK_MODEL: AuraModel = {
  id: "fallback",
  label: "Fallback",
  family: "Auto",
  provider: "openrouter",
  providerLabel: "Multi-provider",
  openRouterId: FALLBACK_AUTO_ID,
  premium: false,
  traits: { speed: "medium", reasoning: "medium", coding: "medium", cost: "medium", context: "long" },
  description: "Provider-side automatic routing, used only when a model id is unavailable.",
  strength: "Automatic provider-side routing",
};

/** O melhor modelo de cada empresa: os mostrados no site. */
export const MODELOS_TOP: AuraModel[] = MODELS.filter((m) => !m.rapida && !m.media);

/** Nível de uma IA: leve (perguntas simples), média (dia a dia) ou top (tarefas difíceis). */
export type Nivel = "leve" | "medio" | "top";
export const nivelDaIa = (m: AuraModel): Nivel => (m.rapida ? "leve" : m.media ? "medio" : "top");

/** Seletores do app: todas as IAs, para a pessoa escolher a que quiser. As premium aparecem com cadeado para quem não pode usar. */
export function modelosVisiveis(): AuraModel[] {
  return MODELS;
}

export function getModel(id: string): AuraModel | undefined {
  return MODELS.find((m) => m.id === id);
}

export function getModelByOpenRouterId(openRouterId: string): AuraModel | undefined {
  if (openRouterId === FALLBACK_AUTO_ID) return FALLBACK_MODEL;
  return MODELS.find((m) => m.openRouterId === openRouterId);
}

export function modelForTier(tier: Tier): AuraModel {
  const id = catalog.tiers[tier];
  return getModel(id) ?? MODELS[0];
}

export const TRAIT_WORDS: Record<Trait, string> = {
  low: "Low",
  medium: "Medium",
  high: "High",
  long: "Long",
  "very long": "Very long",
};

/** Neutral tones for provider chips (not brand colors). */
export const PROVIDER_TONES: Record<Provider, string> = {
  openai: "bg-sky-300",
  anthropic: "bg-sky-300",
  google: "bg-cyan-300",
  xai: "bg-slate-300",
  meta: "bg-blue-300",
  mistral: "bg-blue-400",
  openrouter: "bg-primary",
};

export const DISCLAIMER =
  "Aura is an independent product and is not affiliated with or endorsed by the AI providers shown.";
