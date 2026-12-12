/**
 * Proteção contra a alta do dólar. As IAs são pagas em dólar e os planos em reais:
 * os limites de lib/plans.ts e os créditos do Studio foram calculados com o dólar abaixo (já com folga).
 * Se o dólar do dia passar dele, os limites em US$ encolhem e os vídeos gastam mais créditos na mesma
 * proporção, para o lucro de cada plano não cair. Com o dólar abaixo da conta, nada muda.
 */
import "server-only";
import { log } from "@/lib/log";

/** Dólar usado nas contas de preço (scripts/precificacao*.mjs): R$ 5,74 do dia 11/12/2026 + 10% de folga. */
export const DOLAR_DA_CONTA = Number(process.env.AURA_DOLAR_DA_CONTA ?? 6.3) || 6.3;

let guardado: { valor: number; em: number } | null = null;
const VALIDADE_MS = 6 * 60 * 60 * 1000; // busca a cotação no máximo a cada 6 horas

/** Cotação de venda do dólar hoje. Sem internet ou com erro, usa a última conhecida (ou AURA_DOLAR, se definido). */
export async function dolarHoje(): Promise<number | null> {
  const fixo = Number(process.env.AURA_DOLAR);
  if (fixo > 0) return fixo;
  if (guardado && Date.now() - guardado.em < VALIDADE_MS) return guardado.valor;
  try {
    const r = await fetch("https://economia.awesomeapi.com.br/json/last/USD-BRL", { signal: AbortSignal.timeout(2500), next: { revalidate: 21600 } });
    const v = Number((await r.json())?.USDBRL?.ask);
    if (v > 1 && v < 50) {
      guardado = { valor: v, em: Date.now() };
      return v;
    }
  } catch (err) {
    log.warn("cotacao_dolar_falhou", { err });
  }
  return guardado?.valor ?? null;
}

/** 1 enquanto o dólar está dentro da conta; acima dela, quanto ele subiu (ex.: 1,12 = 12% acima). */
export async function fatorDolar(): Promise<number> {
  const d = await dolarHoje();
  if (!d) return 1;
  const f = d / DOLAR_DA_CONTA;
  if (f > 1) log.warn("dolar_acima_da_conta", { dolar: d, conta: DOLAR_DA_CONTA });
  return Math.max(1, Math.round(f * 1000) / 1000);
}

/** Créditos de um vídeo do Studio corrigidos pelo dólar (com o dólar dentro da conta, não muda nada). */
export const creditosNoDolar = (creditos: number, fator: number) => Math.ceil(creditos * fator - 1e-9);
