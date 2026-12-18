/**
 * Server-only client for the multi-model layer (OpenRouter).
 * Never import this from a client component: it reads OPENROUTER_API_KEY.
 */
import "server-only";
import { serverEnv, EnvError } from "./env";
import { enderecoServico } from "./simulacao";

export interface ORMessage {
  role: "system" | "user" | "assistant";
  content: string;
  /** Fotos para a IA ver (data:image/...;base64,...), só em mensagens "user". */
  imagens?: string[];
}

/** Formato da OpenRouter: com fotos, o conteúdo vira uma lista de partes. */
const paraEnvio = (m: ORMessage) =>
  m.imagens?.length
    ? { role: m.role, content: [{ type: "text", text: m.content }, ...m.imagens.map((url) => ({ type: "image_url", image_url: { url } }))] }
    : { role: m.role, content: m.content };

export interface ORUsage {
  prompt_tokens?: number;
  completion_tokens?: number;
  total_tokens?: number;
  cost?: number;
}

export type ORStreamEvent = { type: "delta"; text: string } | { type: "fim"; motivo: string } | { type: "usage"; usage: ORUsage } | { type: "fontes"; fontes: { url: string; titulo: string }[] };

export type ORErrorCode =
  | "not_configured"
  | "auth"
  | "credits"
  | "model_unavailable"
  | "rate_limit"
  | "timeout"
  | "context_length"
  | "blocked"
  | "provider_error"
  | "empty"
  | "stopped"
  | "failed";

export class OpenRouterError extends Error {
  constructor(
    public status: number,
    message: string,
    public code: ORErrorCode,
  ) {
    super(message);
    this.name = "OpenRouterError";
  }
}

// Na simulação local (lib/simulacao.ts), AURA_SIM_OPENROUTER_URL troca a base pela imitação.
const API = () => enderecoServico("AURA_SIM_OPENROUTER_URL", "https://openrouter.ai/api/v1");
const COMPLETIONS = () => `${API()}/chat/completions`;
const MODELS_LIST = () => `${API()}/models`;

/** Time allowed until the first token arrives (network + provider queue). */
const FIRST_TOKEN_TIMEOUT_MS = 45_000;
/** Maximum silence between chunks once the answer started streaming. */
const IDLE_TIMEOUT_MS = 30_000;
/** Never read more than this from an error body. */
const MAX_ERROR_BODY = 2_000;

/** Maps an HTTP status (and, when available, the provider message) to an Aura error code. */
export function mapStatus(status: number, message = ""): ORErrorCode {
  const m = message.toLowerCase();
  if (/context length|context window|maximum context|too many tokens|token limit|exceeds the limit/.test(m)) return "context_length";
  if (status === 403 && /moderation|flagged|content policy|safety/.test(m)) return "blocked";
  if (status === 401 || status === 403) return "auth";
  if (status === 402) return "credits";
  if (status === 404 || status === 400) return "model_unavailable";
  if (status === 429) return "rate_limit";
  if (status === 408 || status === 504) return "timeout";
  if (status >= 500) return "provider_error";
  return "failed";
}

interface StreamOptions {
  model: string;
  messages: ORMessage[];
  signal?: AbortSignal;
  maxTokens?: number;
  temperature?: number;
  /** Busca na internet (plugin "web" da OpenRouter, ~US$ 0,004 por resultado). Número = quantos resultados. */
  web?: number;
}

/**
 * Streams tokens from a model. Yields deltas and (when the provider reports it) usage.
 * Throws OpenRouterError for every failure mode: bad key, no credits, unknown model,
 * rate limit, timeout (no first token / idle), invalid chunks, user stop.
 */
export async function* streamCompletion(opts: StreamOptions): AsyncGenerator<ORStreamEvent> {
  let key: string | null;
  let referer: string;
  try {
    const env = serverEnv();
    key = env.openRouterApiKey;
    referer = env.siteUrl;
  } catch (err) {
    const what = err instanceof EnvError ? err.missing.join(", ") : "environment";
    throw new OpenRouterError(500, `Server configuration incomplete (${what}).`, "not_configured");
  }
  if (!key) throw new OpenRouterError(500, "OPENROUTER_API_KEY is not configured on the server.", "not_configured");
  if (opts.signal?.aborted) throw new OpenRouterError(499, "Stopped.", "stopped");
  // Hard ceiling regardless of plan: protects the account if a caller ever passes a huge value.
  const maxTokens = Math.min(Math.max(256, Math.floor(opts.maxTokens ?? 4096)), 16_384);

  const ac = new AbortController();
  let timedOut = false;
  let timer: ReturnType<typeof setTimeout> | null = null;
  const arm = (ms: number) => {
    if (timer) clearTimeout(timer);
    timer = setTimeout(() => {
      timedOut = true;
      ac.abort();
    }, ms);
  };
  const disarm = () => {
    if (timer) clearTimeout(timer);
    timer = null;
  };
  const onParentAbort = () => ac.abort();
  opts.signal?.addEventListener("abort", onParentAbort, { once: true });

  // Turns any thrown value into an OpenRouterError with the right code.
  const fail = (err: unknown): never => {
    if (err instanceof OpenRouterError) throw err;
    if (timedOut) throw new OpenRouterError(504, "The model did not respond in time.", "timeout");
    if (opts.signal?.aborted || (err as Error)?.name === "AbortError") throw new OpenRouterError(499, "Stopped.", "stopped");
    throw new OpenRouterError(502, (err as Error)?.message || "Could not reach the provider layer.", "provider_error");
  };

  let res: Response;
  try {
    arm(FIRST_TOKEN_TIMEOUT_MS);
    res = await fetch(COMPLETIONS(), {
      method: "POST",
      headers: {
        Authorization: `Bearer ${key}`,
        "Content-Type": "application/json",
        "HTTP-Referer": referer,
        "X-Title": "Aura",
      },
      body: JSON.stringify({
        model: opts.model,
        messages: opts.messages.map(paraEnvio),
        stream: true,
        max_tokens: maxTokens,
        temperature: opts.temperature ?? 0.7,
        usage: { include: true },
        ...(opts.web ? { plugins: [{ id: "web", max_results: Math.min(Math.max(1, opts.web), 5) }] } : {}),
      }),
      signal: ac.signal,
    });
  } catch (err) {
    disarm();
    opts.signal?.removeEventListener("abort", onParentAbort);
    fail(err);
  }

  try {
    if (!res!.ok || !res!.body) {
      let message = `Provider layer returned ${res!.status}.`;
      try {
        const raw = (await res!.text()).slice(0, MAX_ERROR_BODY);
        try {
          const j = JSON.parse(raw) as { error?: { message?: string } | string; message?: string };
          const fromJson = typeof j?.error === "string" ? j.error : j?.error?.message ?? j?.message;
          if (fromJson) message = fromJson;
        } catch {
          if (raw.trim()) message = raw.trim().slice(0, 300);
        }
      } catch {
        /* keep the generic message */
      }
      throw new OpenRouterError(res!.status, message, mapStatus(res!.status, message));
    }

    const reader = res!.body.getReader();
    const decoder = new TextDecoder();
    let buffer = "";
    let started = false;

    try {
      while (true) {
        const { value, done } = await reader.read().catch(fail);
        if (done) break;
        // Keep-alive comments arrive while the provider queues the request; the first-token timer keeps running
        // until real content shows up. After that, every chunk re-arms the idle timer.
        if (started) arm(IDLE_TIMEOUT_MS);
        buffer += decoder.decode(value, { stream: true });

        let idx: number;
        while ((idx = buffer.indexOf("\n")) >= 0) {
          const line = buffer.slice(0, idx).trim();
          buffer = buffer.slice(idx + 1);
          if (!line || line.startsWith(":")) continue; // SSE comments (": OPENROUTER PROCESSING")
          if (!line.startsWith("data:")) continue;
          const payload = line.slice(5).trim();
          if (payload === "[DONE]") return;

          let json: {
            error?: { message?: string; code?: number | string };
            choices?: { delta?: { content?: string; annotations?: { type?: string; url_citation?: { url?: string; title?: string } }[] }; finish_reason?: string | null; error?: { message?: string; code?: number | string } }[];
            usage?: ORUsage;
          };
          try {
            json = JSON.parse(payload);
          } catch {
            continue; // malformed chunk: skip, don't break the whole answer
          }
          if (!json || typeof json !== "object") continue;

          const err = json.error ?? json.choices?.[0]?.error;
          if (err) {
            const status = Number(err.code) || 500;
            const message = err.message ?? "Provider error.";
            throw new OpenRouterError(status, message, mapStatus(status, message));
          }

          const delta = json.choices?.[0]?.delta?.content;
          if (typeof delta === "string" && delta.length > 0) {
            if (!started) {
              started = true;
              arm(IDLE_TIMEOUT_MS);
            }
            yield { type: "delta", text: delta };
          }
          const notas = json.choices?.[0]?.delta?.annotations;
          if (Array.isArray(notas) && notas.length) {
            const fontes = notas
              .filter((a) => a?.type === "url_citation" && typeof a.url_citation?.url === "string" && /^https?:\/\//.test(a.url_citation.url))
              .map((a) => ({ url: String(a.url_citation!.url).slice(0, 500), titulo: String(a.url_citation!.title ?? "").slice(0, 200) }));
            if (fontes.length) yield { type: "fontes", fontes };
          }
          const motivo = json.choices?.[0]?.finish_reason;
          if (typeof motivo === "string" && motivo) yield { type: "fim", motivo };
          if (json.usage && typeof json.usage === "object") yield { type: "usage", usage: json.usage };
        }
      }
    } finally {
      try {
        if (timedOut || opts.signal?.aborted) await reader.cancel().catch(() => undefined);
        reader.releaseLock();
      } catch {
        /* stream already closed */
      }
    }
  } finally {
    disarm();
    opts.signal?.removeEventListener("abort", onParentAbort);
  }
}

/**
 * Estimativa de custo (US$) quando a OpenRouter não mandou o custo real: ele só chega no último pedaço da
 * resposta, que não vem quando a pessoa para no meio ou a conexão cai. O catálogo (lib/models.catalog.json) não
 * tem preço por token, só a faixa de custo (traits.cost); por isso a tabela abaixo usa, por faixa, um preço por
 * milhão de tokens no alto da faixa (errar para mais protege o caixa). Tokens ≈ caracteres / 3,5 (português gasta
 * mais tokens por palavra que inglês). A busca na web soma ~US$ 0,004 por resultado.
 */
const PRECO_POR_MILHAO: Record<string, { entrada: number; saida: number }> = {
  low: { entrada: 1, saida: 6 },
  medium: { entrada: 3, saida: 15 },
  high: { entrada: 5, saida: 30 },
};
const CARACTERES_POR_TOKEN = 3.5;

export function tokensEstimados(caracteres: number): number {
  return Math.ceil(Math.max(0, caracteres) / CARACTERES_POR_TOKEN);
}

/** Soma dos caracteres de uma conversa (o que foi enviado à IA). */
export function caracteresDe(mensagens: ORMessage[]): number {
  return mensagens.reduce((t, m) => t + m.content.length, 0);
}

export function estimarCusto(modelo: { traits?: { cost?: string } }, caracteresEntrada: number, caracteresSaida: number, resultadosWeb = 0): number {
  const preco = PRECO_POR_MILHAO[modelo.traits?.cost ?? "medium"] ?? PRECO_POR_MILHAO.high;
  const usd = (tokensEstimados(caracteresEntrada) * preco.entrada + tokensEstimados(caracteresSaida) * preco.saida) / 1_000_000 + resultadosWeb * 0.004;
  return Math.round(usd * 1_000_000) / 1_000_000; // a coluna guarda 6 casas
}

/** Public model list — used to check that catalog ids still exist. Returns null if the check fails. */
export async function fetchAvailableModelIds(): Promise<Set<string> | null> {
  try {
    const res = await fetch(MODELS_LIST(), { next: { revalidate: 3600 }, signal: AbortSignal.timeout(8_000) });
    if (!res.ok) return null;
    const j = (await res.json()) as { data?: { id: string }[] };
    if (!Array.isArray(j?.data)) return null;
    return new Set(j.data.map((m) => m.id));
  } catch {
    return null;
  }
}


/** Ferramenta no formato da OpenRouter (chamada de função). */
export type ORFerramenta = { type: "function"; function: { name: string; description: string; parameters: Record<string, unknown> } };
export type ORChamada = { id: string; type: "function"; function: { name: string; arguments: string } };
/** Mensagem crua no formato da OpenRouter (inclui as de ferramenta). */
export type ORMensagemCrua = Record<string, unknown>;
export const mensagemCrua = (m: ORMessage): ORMensagemCrua => paraEnvio(m);

/**
 * Uma chamada sem streaming, com ferramentas: devolve o texto e as ferramentas que a IA quer usar.
 * Usada pelos conectores no chat (a IA consulta o serviço e depois responde).
 */
export async function completarComFerramentas(opts: { model: string; messages: ORMensagemCrua[]; tools?: ORFerramenta[]; maxTokens?: number; signal?: AbortSignal }) {
  let key: string | null;
  let referer: string;
  try {
    const env = serverEnv();
    key = env.openRouterApiKey;
    referer = env.siteUrl;
  } catch {
    throw new OpenRouterError(500, "Server configuration incomplete.", "not_configured");
  }
  if (!key) throw new OpenRouterError(500, "OPENROUTER_API_KEY is not configured on the server.", "not_configured");
  const ac = new AbortController();
  const timer = setTimeout(() => ac.abort(), 120_000);
  const parar = () => ac.abort();
  opts.signal?.addEventListener("abort", parar, { once: true });
  try {
    const res = await fetch(COMPLETIONS(), {
      method: "POST",
      headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json", "HTTP-Referer": referer, "X-Title": "Aura" },
      body: JSON.stringify({
        model: opts.model,
        messages: opts.messages,
        ...(opts.tools?.length ? { tools: opts.tools } : {}),
        max_tokens: Math.min(Math.max(256, opts.maxTokens ?? 4096), 16_384),
        temperature: 0.3,
        usage: { include: true },
      }),
      signal: ac.signal,
    });
    const raw = await res.text();
    let j: { choices?: { message?: { content?: string | null; tool_calls?: ORChamada[] }; finish_reason?: string }[]; usage?: ORUsage; error?: { message?: string } } = {};
    try {
      j = JSON.parse(raw);
    } catch {
      /* corpo inválido: tratado abaixo */
    }
    if (!res.ok || j.error) {
      const msg = j.error?.message ?? `Provider layer returned ${res.status}.`;
      throw new OpenRouterError(res.status || 502, msg, mapStatus(res.status || 502, msg));
    }
    const m = j.choices?.[0]?.message ?? {};
    return { texto: m.content ?? "", chamadas: m.tool_calls ?? [], usage: j.usage ?? null };
  } catch (err) {
    if (err instanceof OpenRouterError) throw err;
    if (opts.signal?.aborted) throw new OpenRouterError(499, "Stopped.", "stopped");
    throw new OpenRouterError(502, (err as Error)?.message || "Could not reach the provider layer.", "provider_error");
  } finally {
    clearTimeout(timer);
    opts.signal?.removeEventListener("abort", parar);
  }
}
