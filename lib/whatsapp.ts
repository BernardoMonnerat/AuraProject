/**
 * Aura no WhatsApp (API oficial da Meta, WhatsApp Cloud API). Só servidor.
 * Variáveis: WHATSAPP_TOKEN, WHATSAPP_PHONE_NUMBER_ID, WHATSAPP_APP_SECRET, WHATSAPP_VERIFY_TOKEN,
 * NEXT_PUBLIC_WHATSAPP_NUMERO (número da Aura só com dígitos, ex.: 5521999998888).
 */
import "server-only";
import { createHmac, randomInt, timingSafeEqual } from "node:crypto";
import { enderecoServico } from "./simulacao";

// Na simulação local (lib/simulacao.ts), AURA_SIM_WHATSAPP_URL troca a base pela imitação.
const GRAPH = () => enderecoServico("AURA_SIM_WHATSAPP_URL", "https://graph.facebook.com/v21.0");

export const whatsappConfigurado = () =>
  Boolean(process.env.WHATSAPP_TOKEN && process.env.WHATSAPP_PHONE_NUMBER_ID && process.env.WHATSAPP_APP_SECRET && process.env.WHATSAPP_VERIFY_TOKEN);

export const numeroAura = () => (process.env.NEXT_PUBLIC_WHATSAPP_NUMERO ?? "").replace(/\D/g, "");

/** Confere que o aviso veio mesmo da Meta (cabeçalho X-Hub-Signature-256 = HMAC do corpo com o segredo do app). */
export function assinaturaValida(corpo: string, cabecalho: string | null): boolean {
  const segredo = process.env.WHATSAPP_APP_SECRET ?? "";
  if (!segredo || !cabecalho?.startsWith("sha256=")) return false;
  const esperado = Buffer.from("sha256=" + createHmac("sha256", segredo).update(corpo).digest("hex"));
  const veio = Buffer.from(cabecalho);
  return esperado.length === veio.length && timingSafeEqual(esperado, veio);
}

/**
 * Código para ligar o número à conta ("AURA XXXXXXXX"): 8 caracteres de um alfabeto sem os parecidos (sem 0/O/1/I),
 * cerca de 1 trilhão de combinações. Vale 15 minutos. Tentativas erradas são contadas no banco (app/api/whatsapp).
 */
export const CODIGO_ALFABETO = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
export const CODIGO_TAMANHO = 8;
export const CODIGO_VALIDADE_MS = 15 * 60_000;

/** Sempre com pelo menos um número e uma letra: assim "AURA obrigado" nunca é confundido com um código. */
export function gerarCodigoVinculo(): string {
  for (;;) {
    let c = "";
    for (let i = 0; i < CODIGO_TAMANHO; i++) c += CODIGO_ALFABETO[randomInt(CODIGO_ALFABETO.length)];
    if (/\d/.test(c) && /[A-Z]/.test(c)) return c;
  }
}

/** Normaliza o que a pessoa digitou (minúsculas, hífen ou espaço no meio). Devolve null se não tem o formato do código. */
export function lerCodigoVinculo(texto: string): string | null {
  const c = texto.toUpperCase().replace(/[\s-]/g, "");
  if (c.length !== CODIGO_TAMANHO) return null;
  for (const ch of c) if (!CODIGO_ALFABETO.includes(ch)) return null;
  return c;
}

/** Chave das tentativas erradas por número: HMAC do número com o segredo do app (o número não fica gravado). */
export function chaveTentativa(numero: string): string {
  return createHmac("sha256", process.env.WHATSAPP_APP_SECRET ?? "").update(`wa-tentativa:${numero}`).digest("hex").slice(0, 40);
}

/** Envia texto. O WhatsApp aceita até 4096 caracteres por mensagem: textos maiores vão em partes. */
export async function enviarTexto(para: string, texto: string) {
  const partes: string[] = [];
  let resto = texto.trim();
  while (resto.length > 0 && partes.length < 4) {
    let corte = resto.length > 3800 ? resto.lastIndexOf("\n", 3800) : resto.length;
    if (corte < 1000) corte = Math.min(3800, resto.length);
    partes.push(resto.slice(0, corte));
    resto = resto.slice(corte).trim();
  }
  for (const body of partes) {
    const r = await fetch(`${GRAPH()}/${process.env.WHATSAPP_PHONE_NUMBER_ID}/messages`, {
      method: "POST",
      headers: { Authorization: `Bearer ${process.env.WHATSAPP_TOKEN}`, "Content-Type": "application/json" },
      body: JSON.stringify({ messaging_product: "whatsapp", to: para, type: "text", text: { body, preview_url: false } }),
      signal: AbortSignal.timeout(15_000),
    });
    if (!r.ok) throw new Error(`whatsapp_envio_${r.status}`);
  }
}

/** Markdown da IA → formatação do WhatsApp (*negrito*, _itálico_, sem títulos #). */
export function paraWhatsapp(md: string): string {
  return md
    .replace(/^#{1,6}\s+(.+)$/gm, "*$1*")
    .replace(/\*\*(.+?)\*\*/g, "*$1*")
    .replace(/__(.+?)__/g, "_$1_")
    .replace(/\[([^\]]+)\]\((https?:\/\/[^)]+)\)/g, "$1 ($2)")
    .replace(/^\s*[-*]\s+/gm, "• ");
}
