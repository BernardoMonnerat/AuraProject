/** Contract between /api/chat and the browser: newline-delimited JSON events. */

export interface ModelInfo {
  id: string;
  label: string;
  openRouterId: string;
  provider: string;
  providerLabel: string;
}

export interface MetaEvent {
  type: "meta";
  requestId: string;
  chatId: string | null;
  category: string;
  reason: string;
  mode: "auto" | "fast" | "think" | "manual";
  /** Dificuldade da mensagem no Aura Auto. */
  nivel?: "leve" | "medio" | "top";
  model: ModelInfo;
  needsWeb: boolean;
  fallback: boolean;
  /** true quando esta resposta usa busca na internet. */
  web?: boolean;
  /** Equipe de IAs: o que a Aura entendeu do pedido. */
  equipe?: { entendi: string; grande: boolean };
}
/** Equipe de IAs: uma etapa começou (ex.: outra IA está revisando). */
export interface EtapaEvent {
  type: "etapa";
  etapa: "revisando" | "conector";
  /** Revisor (etapa "revisando") ou serviço consultado (etapa "conector"). */
  revisor: string;
}
/** Ação num serviço conectado que espera a confirmação da pessoa (botão no chat). */
export interface AcaoEvent {
  type: "acao";
  acao: { token: string; servico: string; ferramenta: string; descricao: string; argumentos: Record<string, unknown> };
}
/** O revisor pediu ajustes: a resposta na tela é apagada e a versão final chega em seguida. */
export interface ReescreverEvent {
  type: "reescrever";
  revisor: string;
  ajustes: string[];
}
/** Troca o texto inteiro da resposta (quando a reescrita falha, volta o rascunho). */
export interface TextoEvent {
  type: "texto";
  text: string;
}
/** Resumo do trabalho da equipe, no fim. */
export interface EquipeEvent {
  type: "equipe";
  entendi: string;
  revisor?: string;
  nota?: number;
  ajustes?: string[];
}
/** Fontes da busca na internet (chega durante ou no fim da resposta). */
export interface FontesEvent {
  type: "fontes";
  fontes: { url: string; titulo: string }[];
}
export interface DeltaEvent {
  type: "delta";
  text: string;
}
export interface DoneEvent {
  type: "done";
  messageId: string | null;
  latencyMs: number;
  usage?: { promptTokens?: number; completionTokens?: number; cost?: number };
}
export interface ErrorEvent {
  type: "error";
  code: string;
  message: string;
  suggestion: string;
  retryable: boolean;
}
export type StreamEvent = MetaEvent | DeltaEvent | DoneEvent | ErrorEvent | FontesEvent | EtapaEvent | ReescreverEvent | TextoEvent | EquipeEvent | AcaoEvent;

export interface ErrorInfo {
  title: string;
  suggestion: string;
  retryable: boolean;
  /**
   * The fix is on Aura's side (server key, provider credits, configuration).
   * In production the user only sees `title` + `suggestion`; details go to the server log.
   */
  operator?: boolean;
}

const UNAVAILABLE = "We couldn't finish this answer right now";
const TRY_LATER = "Please try again in a few minutes.";

export const ERROR_INFO: Record<string, ErrorInfo> = {
  model_unavailable: { title: "This model is temporarily unavailable", suggestion: "Let Aura choose another mind, or pick one yourself.", retryable: true },
  rate_limit: { title: "This model is busy right now", suggestion: "Wait a few seconds, or let Aura choose another mind.", retryable: true },
  slow_down: { title: "You've hit a temporary limit", suggestion: "Try again in a minute.", retryable: true },
  daily_limit: { title: "You've reached today's limit", suggestion: "Your Free plan resets tomorrow. Pro is coming soon.", retryable: false },
  context_length: { title: "This conversation got too long for the model", suggestion: "Start a new chat, or pick a long-context mind.", retryable: false },
  blocked: { title: "This request couldn't be processed", suggestion: "Rephrase your message, or try another mind.", retryable: false },
  provider_error: { title: "Something went wrong with this model", suggestion: "Retry, or try another mind.", retryable: true },
  timeout: { title: "This is taking longer than expected", suggestion: "Retry, or try a faster mind.", retryable: true },
  empty: { title: "The model returned an empty answer", suggestion: "Retry, or try another mind.", retryable: true },
  stopped: { title: "Stopped", suggestion: "", retryable: true },
  unauthorized: { title: "Your session expired", suggestion: "Sign in again to continue.", retryable: false },
  forbidden: { title: "This request was blocked", suggestion: "Reload Aura and try again.", retryable: false },
  monthly_limit: { title: "You reached this month's fair-use limit", suggestion: "It renews on the 1st. Need more? Business has a higher limit.", retryable: false },
  premium_quota: { title: "Premium allowance used for this month", suggestion: "Aura Auto keeps answering with the included minds. The allowance renews on the 1st.", retryable: false },
  plan_required: { title: "This mind is available on Pro", suggestion: "Aura Auto and the included minds are free.", retryable: false },
  guest_limit: { title: "Free questions without an account are over for today", suggestion: "Create a free account to keep going. It takes 10 seconds.", retryable: false },
  invalid: { title: "That request didn't look right", suggestion: "Reload Aura and try again.", retryable: false },
  credits: { title: UNAVAILABLE, suggestion: TRY_LATER, retryable: false, operator: true },
  auth: { title: UNAVAILABLE, suggestion: TRY_LATER, retryable: false, operator: true },
  not_configured: { title: UNAVAILABLE, suggestion: TRY_LATER, retryable: false, operator: true },
  service_unavailable: { title: UNAVAILABLE, suggestion: TRY_LATER, retryable: true, operator: true },
  failed: { title: "Something went wrong", suggestion: "Retry.", retryable: true },
};

export function describeError(code: string, fallbackMessage?: string) {
  const info = ERROR_INFO[code] ?? ERROR_INFO.failed;
  const message = fallbackMessage && fallbackMessage.trim() ? fallbackMessage : info.title;
  return { code, title: info.title, message, suggestion: info.suggestion, retryable: info.retryable };
}

/** Reads the NDJSON stream from /api/chat and calls onEvent for each event. */
export async function readEvents(res: Response, onEvent: (e: StreamEvent) => void): Promise<void> {
  if (!res.body) throw new Error("No response body");
  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let buf = "";
  const handle = (line: string) => {
    if (!line.trim()) return;
    try {
      onEvent(JSON.parse(line) as StreamEvent);
    } catch {
      /* ignore malformed line */
    }
  };
  try {
    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      buf += decoder.decode(value, { stream: true });
      let i: number;
      while ((i = buf.indexOf("\n")) >= 0) {
        handle(buf.slice(0, i));
        buf = buf.slice(i + 1);
      }
    }
    handle(buf);
  } finally {
    try {
      reader.releaseLock();
    } catch {
      /* already released */
    }
  }
}
