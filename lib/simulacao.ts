/**
 * Simulação local (simulacao/README.md): troca os endereços dos serviços externos (OpenRouter, Mercado Pago, fal.ai,
 * WhatsApp, Resend) pelas imitações locais da pasta simulacao/, para testar a Aura de ponta a ponta sem chave real.
 * Só liga com AURA_SIMULACAO=1 E fora da Vercel (nem produção, nem prévia: a variável VERCEL não existe). Desligada, cada função
 * devolve o endereço real e as checagens de segurança (https, hosts do fal) continuam exatamente como sempre.
 */
import "server-only";

export type VariavelSimulacao =
  | "AURA_SIM_OPENROUTER_URL"
  | "AURA_SIM_MERCADOPAGO_URL"
  | "AURA_SIM_FAL_QUEUE_URL"
  | "AURA_SIM_FAL_RUN_URL"
  | "AURA_SIM_WHATSAPP_URL"
  | "AURA_SIM_RESEND_URL"
  | "AURA_SIM_BREVO_URL"
  | "AURA_SIM_STRIPE_URL";

export function simulacaoAtiva(): boolean {
  return process.env.AURA_SIMULACAO === "1" && !process.env.VERCEL;
}

/** Simulação (sempre fora da Vercel, next start local): o login usa a origem real do pedido, mesmo em http. */
export function simulacaoLocal(): boolean {
  return simulacaoAtiva();
}

/** Endereço da imitação (sem barra no fim), ou null fora da simulação / variável vazia ou inválida. */
function enderecoSimulado(variavel: VariavelSimulacao): string | null {
  if (!simulacaoAtiva()) return null;
  const v = (process.env[variavel] ?? "").trim().replace(/\/+$/, "");
  try {
    const u = new URL(v);
    return u.protocol === "http:" || u.protocol === "https:" ? v : null;
  } catch {
    return null;
  }
}

/** Base de um serviço: a da simulação quando ligada; senão, a real (passada por quem chama). */
export function enderecoServico(variavel: VariavelSimulacao, real: string): string {
  return enderecoSimulado(variavel) ?? real;
}

/** Na simulação: o endereço é da mesma origem (protocolo, host e porta) que a imitação desta variável? */
export function origemSimulada(url: string | URL, ...variaveis: VariavelSimulacao[]): boolean {
  let alvo: URL;
  try {
    alvo = new URL(url);
  } catch {
    return false;
  }
  return variaveis.some((v) => {
    const base = enderecoSimulado(v);
    return !!base && new URL(base).origin === alvo.origin;
  });
}
