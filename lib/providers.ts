import type { Provider } from "./models";

/**
 * The "minds" behind Aura, as shown in the UI.
 *
 * Marks are neutral monograms by default. To show an official logo, download the SVG from the
 * provider's own brand page, save it as /public/providers/<id>.svg and set `officialLogo: true`.
 * Nothing else changes. Names are used descriptively only (see DISCLAIMER in lib/models.ts).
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
    monogram: "OA",
    tone: "text-slate-100 ring-slate-300/40 bg-slate-300/10",
    strength: "Broad general intelligence and reasoning",
    officialLogo: false,
  },
  anthropic: {
    id: "anthropic",
    label: "Anthropic",
    family: "Claude",
    monogram: "AN",
    tone: "text-violet-100 ring-violet-300/40 bg-violet-300/10",
    strength: "Careful reasoning, coding and natural writing",
    officialLogo: false,
  },
  google: {
    id: "google",
    label: "Google",
    family: "Gemini",
    monogram: "GO",
    tone: "text-sky-100 ring-sky-300/40 bg-sky-300/10",
    strength: "Very long context and multimodal input",
    officialLogo: false,
  },
  xai: {
    id: "xai",
    label: "xAI",
    family: "Grok",
    monogram: "XA",
    tone: "text-slate-200 ring-slate-400/40 bg-slate-400/10",
    strength: "Fast, conversational, opinionated",
    officialLogo: false,
  },
  meta: {
    id: "meta",
    label: "Meta",
    family: "Llama",
    monogram: "ME",
    tone: "text-blue-100 ring-blue-300/40 bg-blue-300/10",
    strength: "Open-weights, good value for everyday tasks",
    officialLogo: false,
  },
  mistral: {
    id: "mistral",
    label: "Mistral AI",
    family: "Mistral",
    monogram: "MI",
    tone: "text-fuchsia-100 ring-fuchsia-300/40 bg-fuchsia-300/10",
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
export const CONSTELLATION: Provider[] = ["openai", "anthropic", "google", "xai", "meta", "mistral"];

export function providerInfo(id: string): ProviderInfo {
  return PROVIDERS[id as Provider] ?? PROVIDERS.openrouter;
}
