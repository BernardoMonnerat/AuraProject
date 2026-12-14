import type { Provider } from "./models";

/**
 * The "minds" behind Aura, as shown in the UI.
 *
 * Marks are neutral monograms by default. The AI symbols live in /public/providers/<id>.svg (see the
 * README.txt there) and show on the landing marquee via `<ProviderMark logo />`; set `officialLogo: true`
 * to use them everywhere. Names are used descriptively only (see DISCLAIMER in lib/models.ts).
 */
export interface ProviderInfo {
  id: Provider;
  label: string;
  /** Model family people know it by. */
  family: string;
  /** Neutral two-letter monogram used when no official logo is present. */
  monogram: string;
  /** Tailwind classes for the monogram disc (text + ring). Muted, never brand colors. */
  tone: string;
  /** What this family is generally strong at, in plain words. Editorial, not a benchmark. */
  strength: string;
  officialLogo: boolean;
}

export const PROVIDERS: Record<Provider, ProviderInfo> = {
  openai: {
    id: "openai",
    label: "OpenAI",
    family: "GPT",
    monogram: "GP",
    tone: "text-blue-700 dark:text-blue-100 ring-blue-500/40 bg-blue-500/10",
    strength: "Broad general intelligence and reasoning",
    officialLogo: false,
  },
  anthropic: {
    id: "anthropic",
    label: "Anthropic",
    family: "Claude",
    monogram: "CL",
    tone: "text-sky-700 dark:text-sky-100 ring-sky-500/40 bg-sky-500/10",
    strength: "Careful reasoning, coding and natural writing",
    officialLogo: false,
  },
  google: {
    id: "google",
    label: "Google",
    family: "Gemini",
    monogram: "GE",
    tone: "text-cyan-700 dark:text-cyan-100 ring-cyan-500/40 bg-cyan-500/10",
    strength: "Very long context and multimodal input",
    officialLogo: false,
  },
  xai: {
    id: "xai",
    label: "xAI",
    family: "Grok",
    monogram: "GR",
    tone: "text-slate-700 dark:text-slate-100 ring-slate-400/40 bg-slate-400/10",
    strength: "Fast, conversational, opinionated",
    officialLogo: false,
  },
  meta: {
    id: "meta",
    label: "Meta",
    family: "Llama",
    monogram: "LL",
    tone: "text-blue-800 dark:text-blue-200 ring-blue-400/40 bg-blue-400/10",
    strength: "Open-weights, good value for everyday tasks",
    officialLogo: false,
  },
  mistral: {
    id: "mistral",
    label: "Mistral AI",
    family: "Mistral",
    monogram: "MI",
    tone: "text-sky-800 dark:text-sky-200 ring-sky-400/40 bg-sky-400/10",
    strength: "Efficient, strong in European languages",
    officialLogo: false,
  },
  openrouter: {
    id: "openrouter",
    label: "Multi-provider",
    family: "Auto",
    monogram: "AU",
    tone: "text-text ring-primary/40 bg-primary/10",
    strength: "Provider-side automatic routing",
    officialLogo: false,
  },
};

/** Order used in the landing constellation and the model menu. */
/** Só as famílias de ponta aparecem no site (Llama e Mistral saíram em 2.0.0). */
export const CONSTELLATION: Provider[] = ["openai", "anthropic", "google", "xai"];

export function providerInfo(id: string): ProviderInfo {
  return PROVIDERS[id as Provider] ?? PROVIDERS.openrouter;
}
