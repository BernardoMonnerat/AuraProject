import { getModel, modelForTier, nivelDaIa, type AuraModel, type Nivel } from "./models";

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
  /** Modo economia (aviso da Aura quando a cota está acabando): no Auto, cada mensagem desce um degrau de IA. */
  economia?: boolean;
}

export interface RouteDecision {
  category: TaskCategory;
  model: AuraModel;
  reason: string;
  confidence: number;
  needsWeb: boolean;
  mode: RouteMode;
  /** Dificuldade da mensagem: decide se responde uma IA leve, média ou top. */
  nivel: Nivel;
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

/**
 * Qual IA responde: a empresa vem do tipo da tarefa e o tamanho da IA vem da dificuldade.
 * Pergunta boba não gasta IA cara; a top fica para o que é difícil de verdade.
 */
const IA_POR_NIVEL: Record<TaskCategory, Record<Nivel, string>> = {
  simple: { leve: "gpt-mini", medio: "gpt-medio", top: "gpt" },
  reasoning: { leve: "gpt-mini", medio: "gpt-medio", top: "gpt" },
  research: { leve: "gpt-mini", medio: "gpt-medio", top: "gpt" },
  coding: { leve: "claude-haiku", medio: "claude-medio", top: "claude-sonnet" },
  creative: { leve: "claude-haiku", medio: "claude-medio", top: "claude-sonnet" },
  long_context: { leve: "gemini-flash", medio: "gemini-medio", top: "gemini-pro" },
  synthesis: { leve: "claude-medio", medio: "claude-medio", top: "claude-medio" },
};
/**
 * Modo economia: a Aura continua escolhendo a IA de cada mensagem, um degrau abaixo. O difícil de verdade vai para a
 * intermediária (que resolve quase tudo por ~1/4 do preço da top) e o do dia a dia, para a leve.
 */
export const economizar = (n: Nivel): Nivel => (n === "top" ? "medio" : "leve");

export const iaPara = (categoria: TaskCategory, nivel: Nivel): AuraModel => getModel(IA_POR_NIVEL[categoria][nivel]) ?? modelForTier("fast");

/** Sinais de tarefa difícil: erro custa caro, muitas partes, ou a pessoa pede profundidade. */
const DIFICIL: RegExp[] = [
  /\b(contrato|cláusula|clausula|parecer|jurídic[oa]|juridic[oa]|petição|peticao|contract|clause|legal (brief|opinion)|lawsuit)\b/i,
  /\b(arquitetura|refator\w*|segurança do sistema|concorrência|algoritmo|otimiz\w*|architecture|refactor\w*|race condition|concurrency|algorithm|optimi[sz]e)\b/i,
  /\b(demonstre|prove|provar|teorema|derivada|integral|equação diferencial|theorem|proof|derive|differential equation)\b/i,
  /\b(a fundo|aprofundad[oa]|detalhad[oa]|complet[oa]|complex[oa]|passo a passo|in[- ]depth|thorough|comprehensive|complete|complex)\b/i,
  /\b(plano de (negócio|negocio|marketing)|planejamento|estratégia|estrategia|viabilidade|valuation|projeção|projeções|business plan|strategy|feasibility|forecast|financial model)\b/i,
  /\b(compar\w+|avali\w+|analis\w+|analy[sz]e|evaluate|trade-?offs?|prós e contras|pros and cons)\b/i,
];
/** Pedidos rápidos mesmo quando têm palavra de "raciocínio" (por que, traduza, resuma em uma frase...). */
const RAPIDO = /^(o que é|o que significa|quem (é|foi)|quando|onde|qual (é|a|o)|quais são|quanto (é|custa)|traduz\w*|corrij\w*|corrig\w*|resum\w*|sinônimo|me d[êe]|what('s| is| does)|who|when|where|which|translate|fix|correct|summari[sz]e|define)(?![\p{L}\p{N}])/iu;

/** Quão difícil é a mensagem, só pelas regras (sem gastar IA). No chat, o intérprete confirma ou corrige este nível. */
export function nivelDaTarefa(prompt: string, categoria: TaskCategory): Nivel {
  const t = prompt.trim();
  const dificeis = count(DIFICIL, t);
  const codigoLongo = /```/.test(t) && t.length > 1_500;
  if (dificeis >= 2 || codigoLongo || t.length > 3_000) return "top";
  if (dificeis === 1) return t.length > 400 ? "top" : "medio";
  if (categoria === "simple") return "leve";
  if (categoria === "long_context") return t.length < 120 ? "leve" : "medio";
  if (t.length < 90 && RAPIDO.test(t)) return "leve";
  if (categoria === "reasoning" && t.length < 60) return "leve";
  return "medio";
}

const REASON_BY_CATEGORY: Record<TaskCategory, string> = {
  simple: "Short, direct request. Routed to a light model.",
  reasoning: "Multi-step reasoning detected. Routed to a reasoning-strong model.",
  coding: "Code detected. Routed to a coding-strong model.",
  research: "Looks like it needs current information. Routed to a broad-knowledge model.",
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
      model: iaPara("synthesis", "medio"),
      reason: REASON_BY_CATEGORY.synthesis,
      confidence: 1,
      needsWeb: false,
      mode: "auto",
      nivel: "medio",
    };
  }

  const c = classifyTask(prompt, conversation);

  if (requestedMode === "fast") {
    return { category: c.category, model: modelForTier("fast"), reason: "Fast mode: optimized for speed.", confidence: 1, needsWeb: c.needsWeb, mode: "fast", nivel: "leve" };
  }
  if (requestedMode === "think") {
    return { category: c.category, model: modelForTier("reasoning"), reason: "Think mode: optimized for complex reasoning.", confidence: 1, needsWeb: c.needsWeb, mode: "think", nivel: "top" };
  }
  if (requestedMode !== "auto") {
    const manual = getModel(requestedMode);
    if (manual) {
      return { category: c.category, model: manual, reason: "Model chosen manually.", confidence: 1, needsWeb: c.needsWeb, mode: "manual", nivel: nivelDaIa(manual) };
    }
  }

  const nivel = input.economia ? economizar(nivelDaTarefa(prompt, c.category)) : nivelDaTarefa(prompt, c.category);
  return {
    category: c.category,
    nivel,
    model: iaPara(c.category, nivel),
    reason: REASON_BY_CATEGORY[c.category],
    confidence: c.confidence,
    needsWeb: c.needsWeb,
    mode: "auto",
  };
}
