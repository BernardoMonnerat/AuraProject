/**
 * Cliente mínimo da fila do fal.ai (só servidor). Documentação: https://fal.ai/docs/model-apis/model-endpoints/queue
 * Sem FAL_KEY, o Studio roda em modo de demonstração (nada é gerado nem cobrado).
 */
import "server-only";
import { createHmac, timingSafeEqual } from "node:crypto";
import type { Formato, ModeloStudio } from "./studio";
import { enderecoServico, origemSimulada } from "./simulacao";

// Na simulação local (lib/simulacao.ts), AURA_SIM_FAL_QUEUE_URL e AURA_SIM_FAL_RUN_URL trocam as bases pela imitação.
const FILA = () => enderecoServico("AURA_SIM_FAL_QUEUE_URL", "https://queue.fal.run");
const DIRETO = () => enderecoServico("AURA_SIM_FAL_RUN_URL", "https://fal.run");

export function chaveFal(): string | null {
  const k = (process.env.FAL_KEY ?? "").trim();
  return k || null;
}

async function fal<T>(url: string, init: RequestInit = {}): Promise<T> {
  const k = chaveFal();
  if (!k) throw new Error("fal_nao_configurado");
  const r = await fetch(url, {
    ...init,
    headers: { Authorization: `Key ${k}`, "Content-Type": "application/json", ...(init.headers ?? {}) },
    cache: "no-store",
    signal: AbortSignal.timeout(20_000),
  });
  const texto = await r.text();
  if (!r.ok) throw new Error(`fal_${r.status}:${texto.slice(0, 300)}`);
  return (texto ? JSON.parse(texto) : {}) as T;
}

/** Chamada direta (sem fila) para tarefas rápidas, como a transcrição da legenda do editor. */
export async function rodarFal<T>(endpoint: string, entrada: Record<string, unknown>, segundos = 55): Promise<T> {
  const k = chaveFal();
  if (!k) throw new Error("fal_nao_configurado");
  const r = await fetch(`${DIRETO()}/${endpoint}`, {
    method: "POST",
    headers: { Authorization: `Key ${k}`, "Content-Type": "application/json" },
    body: JSON.stringify(entrada),
    cache: "no-store",
    signal: AbortSignal.timeout(segundos * 1000),
  });
  const texto = await r.text();
  if (!r.ok) throw new Error(`fal_${r.status}:${texto.slice(0, 300)}`);
  return JSON.parse(texto) as T;
}

/** Monta a entrada de cada modelo (os nomes dos campos mudam de um modelo para outro). */
export function entradaFal(m: ModeloStudio, p: { prompt: string; duracao: number; formato: Formato; som: boolean; imagem?: string | null }) {
  const img = p.imagem ?? null;
  switch (m.id) {
    case "hailuo":
      return { prompt: p.prompt, duration: String(p.duracao), prompt_optimizer: true, ...(img ? { image_url: img, resolution: "768P" } : {}) };
    case "seedance-fast":
    case "seedance-pro":
      return { prompt: p.prompt, duration: String(p.duracao), resolution: "720p", generate_audio: p.som, ...(img ? { image_url: img } : { aspect_ratio: p.formato }) };
    case "kling":
      return { prompt: p.prompt, duration: String(p.duracao), generate_audio: p.som, ...(img ? { start_image_url: img } : { aspect_ratio: p.formato }) };
    case "veo":
      return { prompt: p.prompt, duration: `${p.duracao}s`, resolution: "720p", generate_audio: p.som, aspect_ratio: img ? "auto" : p.formato === "1:1" ? "16:9" : p.formato, ...(img ? { image_url: img } : {}) };
  }
}

export type EnvioFal = { request_id: string; status_url: string; response_url: string };

/** Põe o pedido na fila. `aviso` = endereço que o fal chama quando terminar (opcional). */
export function enviarFal(endpoint: string, entrada: unknown, aviso?: string) {
  const q = aviso ? `?fal_webhook=${encodeURIComponent(aviso)}` : "";
  return fal<EnvioFal>(`${FILA()}/${endpoint}${q}`, { method: "POST", body: JSON.stringify(entrada) });
}

/**
 * As URLs de status e resultado vêm do envio; só aceitamos as do próprio fal (nada de seguir endereço de fora).
 * Na simulação local, também as da fila falsa (mesma origem de AURA_SIM_FAL_QUEUE_URL, em http).
 */
function urlFal(u: string) {
  const x = new URL(u);
  const real = x.protocol === "https:" && x.hostname === "queue.fal.run";
  if (!real && !origemSimulada(x, "AURA_SIM_FAL_QUEUE_URL")) throw new Error("url_fal_invalida");
  return x.toString();
}

export type StatusFal = { status: "IN_QUEUE" | "IN_PROGRESS" | "COMPLETED"; queue_position?: number; error?: string; error_type?: string };
export const statusFal = (statusUrl: string) => fal<StatusFal>(urlFal(statusUrl));
export type SaidaFal = { video?: { url?: string }; video_url?: string; audio?: { url?: string }; images?: { url?: string }[]; duration_ms?: number };
export const resultadoFal = (responseUrl: string) => fal<SaidaFal>(urlFal(responseUrl));
/**
 * O arquivo de saída, seja vídeo, áudio ou imagem (cada ferramenta devolve num campo). Só aceita https
 * (na simulação local, também os arquivos servidos pelo fal falso, na mesma origem da fila ou da chamada direta).
 */
export function urlSaida(r: SaidaFal | null | undefined): string | null {
  const u = r?.video?.url ?? r?.video_url ?? r?.audio?.url ?? r?.images?.[0]?.url;
  return u && (/^https:\/\//.test(u) || origemSimulada(u, "AURA_SIM_FAL_QUEUE_URL", "AURA_SIM_FAL_RUN_URL")) ? u : null;
}

// ---------------------------------------------------------------- Ferramentas (campos conferidos nos llms.txt do fal, 10/12/2026)

/** Junta vídeos na ordem, no formato do primeiro. */
export const entradaJuntar = (urls: string[]) => ({ video_urls: urls, resolution_aspect_ratio_video_index: 0 });
/** Último quadro do vídeo, para continuar a cena. */
export const entradaQuadro = (url: string) => ({ video_url: url, frame_type: "last" });
/** Vídeo + faixas de áudio (narração, música). */
export const entradaMixar = (videoUrl: string, duracaoMs: number, audios: string[]) => ({
  tracks: [
    { id: "video", type: "video", keyframes: [{ url: videoUrl, timestamp: 0, duration: duracaoMs }] },
    ...audios.map((url, i) => ({ id: `audio${i}`, type: "audio", keyframes: [{ url, timestamp: 0, duration: duracaoMs }] })),
  ],
});
/** Imagem parada virando um vídeo curto (tela final). */
export const entradaImagemParaVideo = (imagemUrl: string, duracaoMs: number) => ({
  tracks: [{ id: "tela", type: "image", keyframes: [{ url: imagemUrl, timestamp: 0, duration: duracaoMs }] }],
});
/** Legenda queimada no vídeo, estilo Reels (3 palavras por vez, destaque amarelo). */
export const entradaLegenda = (url: string, lang: "pt" | "en") => ({
  video_url: url, language: lang, font_name: "Montserrat", font_weight: "black", font_color: "white", highlight_color: "yellow",
  stroke_width: 3, stroke_color: "black", position: "bottom", words_per_subtitle: 3, enable_animation: true,
});
export const entradaNarracao = (texto: string, voz: string, lang: "pt" | "en") => ({
  prompt: texto, voice_setting: { voice_id: voz, speed: 1 }, language_boost: lang === "en" ? "English" : "Portuguese", output_format: "url",
});
export const entradaMusica = (estilo: string, segundos: number) => ({
  prompt: `${estilo}. Instrumental background music, no vocals, soft and steady volume, suitable under a voice-over.`,
  seconds_total: Math.max(5, Math.min(190, Math.round(segundos))),
});
export const entradaReformatar = (url: string, formato: "9:16" | "16:9" | "1:1") => ({ video_url: url, aspect_ratio: formato, resolution: "720p" });

/** Assinatura do endereço de aviso do fal: impede que alguém de fora "avise" sobre um vídeo qualquer. */
export function assinarAviso(videoId: string) {
  return createHmac("sha256", chaveFal() ?? "sem-chave").update(`studio:${videoId}`).digest("hex").slice(0, 32);
}
/** Sem FAL_KEY a assinatura seria de uma chave conhecida ("sem-chave"): nada é válido (aviso e tela final respondem 404). */
export function avisoValido(videoId: string, k: string) {
  if (!chaveFal()) return false;
  const a = Buffer.from(assinarAviso(videoId));
  const b = Buffer.from(k);
  return a.length === b.length && timingSafeEqual(a, b);
}
