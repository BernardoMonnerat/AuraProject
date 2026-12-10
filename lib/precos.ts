/**
 * Preços dos planos, em centavos de real. Fonte única: site, checkout e servidor usam este arquivo.
 * Para mudar um preço, mude só aqui. O servidor nunca aceita o valor vindo do navegador.
 */
export type PlanoPago = "pro" | "business";
export type Ciclo = "mensal" | "anual";

export const PRECOS: Record<PlanoPago, { mensal: number; anualPorMes: number }> = {
  // Calculados em scripts/precificacao.mjs (custo de IA + taxas + impostos, com lucro no usuário médio).
  pro: { mensal: 7990, anualPorMes: 6990 },
  business: { mensal: 12990, anualPorMes: 10990 },
};

/** Valor total cobrado em uma vez (centavos). Anual = 12 × preço mensal do plano anual. */
export function valorCobrado(plano: PlanoPago, ciclo: Ciclo): number {
  return ciclo === "anual" ? PRECOS[plano].anualPorMes * 12 : PRECOS[plano].mensal;
}

export function reais(centavos: number, lang: "pt" | "en" = "pt"): string {
  return new Intl.NumberFormat(lang === "pt" ? "pt-BR" : "en-US", { style: "currency", currency: "BRL" }).format(centavos / 100);
}

export const GARANTIA_DIAS = 7;

export function isPlanoPago(v: unknown): v is PlanoPago {
  return v === "pro" || v === "business";
}
export function isCiclo(v: unknown): v is Ciclo {
  return v === "mensal" || v === "anual";
}
