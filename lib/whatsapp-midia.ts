/**
 * Arquivos no WhatsApp da Aura: baixar o que a pessoa manda (áudio, documento, foto), mandar um documento de volta
 * (o .ics da agenda) e chamar a IA com áudio ou imagem junto do texto. Só servidor.
 */
import "server-only";
import { enderecoServico, origemSimulada } from "./simulacao";
import { serverEnv } from "./env";

const GRAPH = () => enderecoServico("AURA_SIM_WHATSAPP_URL", "https://graph.facebook.com/v21.0");
const OPENROUTER = () => enderecoServico("AURA_SIM_OPENROUTER_URL", "https://openrouter.ai/api/v1");
const portador = () => ({ Authorization: `Bearer ${process.env.WHATSAPP_TOKEN}` });

/** Teto de tudo que a Aura baixa do WhatsApp (o mesmo dos anexos do app). */
export const MAX_MIDIA = 10 * 1024 * 1024;

export class MidiaErro extends Error {
  constructor(public codigo: "grande" | "falhou" | "endereco") {
    super(codigo);
  }
}

/**
 * O link de download que a Meta devolve é sempre do servidor de arquivos dela (lookaside.fbsbx.com).
 * Qualquer outro endereço é recusado: o token da Aura nunca vai para um servidor de fora.
 */
function linkDaMeta(url: string): boolean {
  try {
    const u = new URL(url);
    if (origemSimulada(u, "AURA_SIM_WHATSAPP_URL")) return true;
    return u.protocol === "https:" && (u.hostname === "lookaside.fbsbx.com" || u.hostname.endsWith(".fbsbx.com") || u.hostname.endsWith(".whatsapp.net"));
  } catch {
    return false;
  }
}

/** Baixa um arquivo recebido (id da mídia → link temporário da Meta → bytes), com teto de tamanho. */
export async function baixarMidia(id: string): Promise<{ buf: Buffer; mime: string }> {
  if (!/^\d{5,30}$/.test(id) && !origemSimulada(GRAPH(), "AURA_SIM_WHATSAPP_URL")) throw new MidiaErro("endereco");
  const r = await fetch(`${GRAPH()}/${encodeURIComponent(id)}`, { headers: portador(), signal: AbortSignal.timeout(10_000) });
  if (!r.ok) throw new MidiaErro("falhou");
  const info = (await r.json()) as { url?: string; mime_type?: string; file_size?: number };
  if (!info.url || !linkDaMeta(info.url)) throw new MidiaErro("endereco");
  if (Number(info.file_size ?? 0) > MAX_MIDIA) throw new MidiaErro("grande");
  const a = await fetch(info.url, { headers: portador(), redirect: "error", signal: AbortSignal.timeout(20_000) });
  if (!a.ok || !a.body) throw new MidiaErro("falhou");
  const pedacos: Uint8Array[] = [];
  let total = 0;
  const leitor = a.body.getReader();
  for (;;) {
    const { done, value } = await leitor.read();
    if (done) break;
    total += value.byteLength;
    if (total > MAX_MIDIA) {
      await leitor.cancel().catch(() => undefined);
      throw new MidiaErro("grande");
    }
    pedacos.push(value);
  }
  return { buf: Buffer.concat(pedacos), mime: String(info.mime_type ?? a.headers.get("content-type") ?? "application/octet-stream").split(";")[0].trim() };
}

/** Manda um documento (sobe o arquivo na Meta e envia pelo id). */
export async function enviarDocumento(para: string, nome: string, mime: string, conteudo: string | Buffer, legenda?: string) {
  const form = new FormData();
  form.append("messaging_product", "whatsapp");
  form.append("type", mime);
  form.append("file", new Blob([typeof conteudo === "string" ? conteudo : new Uint8Array(conteudo)], { type: mime }), nome);
  const up = await fetch(`${GRAPH()}/${process.env.WHATSAPP_PHONE_NUMBER_ID}/media`, { method: "POST", headers: portador(), body: form, signal: AbortSignal.timeout(15_000) });
  if (!up.ok) throw new Error(`whatsapp_upload_${up.status}`);
  const { id } = (await up.json()) as { id?: string };
  if (!id) throw new Error("whatsapp_upload_sem_id");
  const r = await fetch(`${GRAPH()}/${process.env.WHATSAPP_PHONE_NUMBER_ID}/messages`, {
    method: "POST",
    headers: { ...portador(), "Content-Type": "application/json" },
    body: JSON.stringify({ messaging_product: "whatsapp", to: para, type: "document", document: { id, filename: nome, ...(legenda ? { caption: legenda } : {}) } }),
    signal: AbortSignal.timeout(15_000),
  });
  if (!r.ok) throw new Error(`whatsapp_envio_${r.status}`);
}

/** Formato de áudio que a OpenRouter entende, a partir do tipo do arquivo (o WhatsApp manda voz em ogg/opus). */
export function formatoAudio(mime: string): string | null {
  const m = mime.toLowerCase();
  if (m.includes("ogg") || m.includes("opus")) return "ogg";
  if (m.includes("mpeg") || m.includes("mp3")) return "mp3";
  if (m.includes("mp4") || m.includes("m4a") || m.includes("aac")) return m.includes("aac") ? "aac" : "m4a";
  if (m.includes("wav")) return "wav";
  if (m.includes("amr")) return "amr";
  return null;
}

type Parte = { type: "text"; text: string } | { type: "image_url"; image_url: { url: string } } | { type: "input_audio"; input_audio: { data: string; format: string } };

/** Uma chamada à IA com áudio ou imagem junto do texto (sem streaming). Devolve texto e custo em US$. */
export async function iaComMidia(p: { modelo: string; sistema: string; partes: Parte[]; maxTokens?: number }) {
  const key = serverEnv().openRouterApiKey;
  if (!key) throw new Error("openrouter_sem_chave");
  const r = await fetch(`${OPENROUTER()}/chat/completions`, {
    method: "POST",
    headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json", "HTTP-Referer": serverEnv().siteUrl, "X-Title": "Aura" },
    body: JSON.stringify({
      model: p.modelo,
      messages: [
        { role: "system", content: p.sistema },
        { role: "user", content: p.partes },
      ],
      max_tokens: Math.min(p.maxTokens ?? 1500, 4000),
      temperature: 0.2,
      usage: { include: true },
    }),
    signal: AbortSignal.timeout(50_000),
  });
  if (!r.ok) throw new Error(`ia_midia_${r.status}`);
  const j = (await r.json()) as { choices?: { message?: { content?: string } }[]; usage?: { cost?: number; prompt_tokens?: number; completion_tokens?: number } };
  return {
    texto: String(j.choices?.[0]?.message?.content ?? "").trim(),
    custo: typeof j.usage?.cost === "number" ? j.usage.cost : 0,
    tokensEntrada: j.usage?.prompt_tokens ?? 0,
    tokensSaida: j.usage?.completion_tokens ?? 0,
  };
}
