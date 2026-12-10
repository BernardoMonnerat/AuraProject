/**
 * Cliente mínimo da fila do fal.ai (só servidor). Documentação: https://fal.ai/docs/model-apis/model-endpoints/queue
 * Sem FAL_KEY, o Studio roda em modo de demonstração (nada é gerado nem cobrado).
 */
import "server-only";
import { createHmac, timingSafeEqual } from "node:crypto";
import type { Formato, ModeloStudio } from "./studio";

const FILA = "https://queue.fal.run";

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
  return fal<EnvioFal>(`${FILA}/${endpoint}${q}`, { method: "POST", body: JSON.stringify(entrada) });
}

/** As URLs de status e resultado vêm do envio; só aceitamos as do próprio fal (nada de seguir endereço de fora). */
function urlFal(u: string) {
  const x = new URL(u);
  if (x.protocol !== "https:" || x.hostname !== "queue.fal.run") throw new Error("url_fal_invalida");
  return x.toString();
}

export type StatusFal = { status: "IN_QUEUE" | "IN_PROGRESS" | "COMPLETED"; queue_position?: number; error?: string; error_type?: string };
export const statusFal = (statusUrl: string) => fal<StatusFal>(urlFal(statusUrl));
export const resultadoFal = (responseUrl: string) => fal<{ video?: { url?: string } }>(urlFal(responseUrl));

/** Assinatura do endereço de aviso do fal: impede que alguém de fora "avise" sobre um vídeo qualquer. */
export function assinarAviso(videoId: string) {
  return createHmac("sha256", chaveFal() ?? "sem-chave").update(`studio:${videoId}`).digest("hex").slice(0, 32);
}
export function avisoValido(videoId: string, k: string) {
  const a = Buffer.from(assinarAviso(videoId));
  const b = Buffer.from(k);
  return a.length === b.length && timingSafeEqual(a, b);
}
