import { getModel, modelForTier, type AuraModel, type Tier } from "./models";

export type TaskCategory =
  | "simple"
  | "reasoning"
  | "coding"
  | "research"
  | "creative"
  | "long_context"
  | "synthesis";

/** "auto" | "fast" | "think" | <catalog model id> */
export type RequestedMode = string;
export type RouteMode = "auto" | "fast" | "think" | "manual";

export interface RouteInput {
  prompt: string;
  conversation?: { role: string; content: string }[];
  attachments?: { name: string; type: string; size: number }[];
  requestedMode: RequestedMode;
  kind?: "chat" | "compare" | "synthesis";
}

export interface RouteDecision {
  category: TaskCategory;
  model: AuraModel;
  reason: string;
  confidence: number;
  needsWeb: boolean;
  mode: RouteMode;
}

// Signals (English + Portuguese). Deliberately simple: rules first, learning later.
const CODE_HINTS: RegExp[] = [
  /```/,
  /\b(function|const|let|var|class|def|import|export|return|async|await|useState|SELECT|INSERT|UPDATE)\b/,
  /\b(bug|error|exception|stack ?trace|traceback|compil(e|er)|refactor|regex|sql|query|endpoint|typescript|javascript|python|java|c\+\+|rust|golang|react|next\.?js|css|html|docker|kubernetes|script|código|codigo|função|funcao|erro|programa)\b/i,
  /[{}[\]();=<>]{4,}/,
];

const REASONING_HINTS: RegExp[] = [
  /\b(analy[sz]e|analise|analisar|strategy|estratégia|estrategia|plan|plano|why|por que|porque|trade-?offs?|pros and cons|prós e contras|evaluate|avalie|prove|prova|step by step|passo a passo|calculate|calcule|estimate|estime|forecast|projeção|optimi[sz]e|otimize|architecture|arquitetura|design a|framework|compare|decid(e|ir)|should i|devo)\b/i,
];

const CREATIVE_HINTS: RegExp[] = [
  /\b(poem|poema|story|história|historia|song|lyrics|letra|slogan|tagline|names? for|nomes? para|brainstorm|creative|criativ[oa]|script|roteiro|caption|legenda|headline|ad copy|anúncio|anuncio|write me a|escreva um[a]?)\b/i,
];

const RESEARCH_HINTS: RegExp[] = [
  /\b(latest|current|currently|today|this week|news|notícias|noticias|recent|recente|atual|últimas|ultimas|price of|preço d[eo]|cotação|who is|quem é|what happened|o que aconteceu|search|pesquise|look up)\b/i,
  /\b20(2[5-9]|3\d)\b/,
];

const LONG_CONTEXT_CHARS = 20_000;

function count(patterns: RegExp[], text: string): number {
  return patterns.reduce((n, p) => n + (p.test(text) ? 1 : 0), 0);
}

export function classifyTask(
  prompt: string,
  conversation: { role: string; content: string }[] = [],
): { category: TaskCategory; confidence: number; needsWeb: boolean } {
  const text = prompt.trim();
  const convChars = conversation.reduce((n, m) => n + (m.content?.length ?? 0), 0);
  const total = text.length + convChars;

  const coding = count(CODE_HINTS, text);
  const creative = count(CREATIVE_HINTS, text);
  const research = count(RESEARCH_HINTS, text);
  const reasoning = count(REASONING_HINTS, text);
  const questions = (text.match(/\?/g) ?? []).length;
  const needsWeb = research > 0;

  if (total > LONG_CONTEXT_CHARS) return { category: "long_context", confidence: 0.9, needsWeb };
  if (coding >= 2 || /```/.test(text)) return { category: "coding", confidence: 0.85, needsWeb };
  if (creative > 0 && coding === 0) return { category: "creative", confidence: 0.7, needsWeb };
  if (reasoning > 0 || text.length > 600 || questions >= 3)
    return { category: "reasoning", confidence: reasoning > 0 ? 0.75 : 0.6, needsWeb };
  if (research > 0) return { category: "research", confidence: 0.6, needsWeb };
  if (coding === 1) return { category: "coding", confidence: 0.55, needsWeb };
  return { category: "simple", confidence: 0.65, needsWeb };
}

const TIER_BY_CATEGORY: Record<TaskCategory, Tier> = {
  simple: "fast",
  reasoning: "reasoning",
  coding: "coding",
  research: "research",
  creative: "creative",
  long_context: "long_context",
  synthesis: "judge",
};

const REASON_BY_CATEGORY: Record<TaskCategory, string> = {
  simple: "Short, direct request. Routed to a fast model.",
  reasoning: "Multi-step reasoning detected. Routed to a reasoning-strong model.",
  coding: "Code detected. Routed to a coding-strong model.",
  research: "Looks like it needs current information. Routed to a broad-knowledge model (web search is coming soon).",
  creative: "Creative writing. Routed to a model strong at natural prose.",
  long_context: "Large amount of context. Routed to a long-context model.",
  synthesis: "Synthesis uses Aura's judge model.",
};

/**
 * routeTask — decides which model answers.
 * Rules only for now (fast to ship). Replace with learned routing once usage data exists.
 */
export function routeTask(input: RouteInput): RouteDecision {
  const { prompt, conversation = [], requestedMode, kind = "chat" } = input;

  if (kind === "synthesis") {
    return {
      category: "synthesis",
      model: modelForTier("judge"),
      reason: REASON_BY_CATEGORY.synthesis,
      confidence: 1,
      needsWeb: false,
      mode: "auto",
    };
  }

  const c = classifyTask(prompt, conversation);

  if (requestedMode === "fast") {
    return { category: c.category, model: modelForTier("fast"), reason: "Fast mode: optimized for speed.", confidence: 1, needsWeb: c.needsWeb, mode: "fast" };
  }
  if (requestedMode === "think") {
    return { category: c.category, model: modelForTier("reasoning"), reason: "Think mode: optimized for complex reasoning.", confidence: 1, needsWeb: c.needsWeb, mode: "think" };
  }
  if (requestedMode !== "auto") {
    const manual = getModel(requestedMode);
    if (manual) {
      return { category: c.category, model: manual, reason: "Model chosen manually.", confidence: 1, needsWeb: c.needsWeb, mode: "manual" };
    }
  }

  return {
    category: c.category,
    model: modelForTier(TIER_BY_CATEGORY[c.category]),
    reason: REASON_BY_CATEGORY[c.category],
    confidence: c.confidence,
    needsWeb: c.needsWeb,
    mode: "auto",
  };
}
