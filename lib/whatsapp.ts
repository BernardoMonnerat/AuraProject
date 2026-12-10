/**
 * Aura no WhatsApp (API oficial da Meta, WhatsApp Cloud API). Só servidor.
 * Variáveis: WHATSAPP_TOKEN, WHATSAPP_PHONE_NUMBER_ID, WHATSAPP_APP_SECRET, WHATSAPP_VERIFY_TOKEN,
 * NEXT_PUBLIC_WHATSAPP_NUMERO (número da Aura só com dígitos, ex.: 5521999998888).
 */
import "server-only";
import { createHmac, timingSafeEqual } from "node:crypto";

const GRAPH = "https://graph.facebook.com/v21.0";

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
    const r = await fetch(`${GRAPH}/${process.env.WHATSAPP_PHONE_NUMBER_ID}/messages`, {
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
