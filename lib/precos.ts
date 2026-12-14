import { IDIOMAS } from "./idiomas";
/**
 * Preços dos planos, em centavos de real. Fonte única: site, checkout e servidor usam este arquivo.
 * Para mudar um preço, mude só aqui. O servidor nunca aceita o valor vindo do navegador.
 */
export type PlanoPago = "pro" | "business";
export type Ciclo = "mensal" | "anual";

export const PRECOS: Record<PlanoPago, { mensal: number; anualPorMes: number }> = {
  // Calculados em scripts/precificacao-planos.mjs: chat + Aura Code (mesma cota de IA) + créditos do Studio,
  // com lucro mesmo no pior caso (assinante do anual que gasta toda a cota e todos os créditos).
  pro: { mensal: 9990, anualPorMes: 8990 },
  business: { mensal: 15990, anualPorMes: 13990 },
};

/**
 * Créditos do Studio (vídeos e imagens) que entram todo mês com o plano. No Business, por pessoa (vão para a conta
 * de quem paga a equipe). Mensal: a cada pagamento. Anual: na compra e depois mês a mês (rotina diária).
 * Valem 60 dias, como os demais créditos de plano. 1 crédito = US$ 0,10 de custo de IA.
 */
export const CREDITOS_PLANO: Record<PlanoPago, number> = { pro: 30, business: 40 };
/** Kits de marca do Studio (logo, cores e contato na tela final dos vídeos) em cada plano. */
export const MARCAS_PLANO: Record<PlanoPago, number> = { pro: 3, business: 20 };

/**
 * Pacote de mensagens extras (compra avulsa, vale no mês da compra). Só para quem já é Pro ou Business.
 * US$ 2,40 de orçamento ≈ 150 mensagens com as IAs top ou 450 com as rápidas (scripts/precificacao.mjs).
 * Lucro mínimo: R$ 29,90 − 11% de taxa/imposto − R$ 15,93 de IA no pior caso = R$ 10,68 (36%).
 */
export const PACOTE = { centavos: 2990, usd: 2.4, mensagensTop: 150, mensagensRapidas: 450 };

/**
 * Plano Empresa: o mesmo Business, com preço menor por pessoa a partir de EMPRESA_MIN_ASSENTOS lugares.
 * Mesma cota do Business; sobra no pior caso (scripts/precificacao-planos.mjs): mensal R$ 27,13, anual R$ 9,33.
 * Não dá para baixar mais sem cortar cota (R$ 119,90 no anual empataria com o custo máximo).
 */
export const PRECO_EMPRESA = { mensal: 14990, anualPorMes: 12990 };
export const EMPRESA_MIN_ASSENTOS = 10;

/** Preço por pessoa por mês (centavos) do plano e ciclo, já com o desconto Empresa quando há lugares suficientes. */
export function precoPorPessoa(plano: PlanoPago, ciclo: Ciclo, assentos = 1): number {
  const tabela = plano === "business" && assentos >= EMPRESA_MIN_ASSENTOS ? PRECO_EMPRESA : PRECOS[plano];
  return ciclo === "anual" ? tabela.anualPorMes : tabela.mensal;
}

/** Lugares no Business: mínimo 1, máximo 50 pela compra no site (mais que isso, falar com a equipe). */
export const MAX_ASSENTOS = 50;

/** Valor total cobrado em uma vez (centavos). Anual = 12 × preço mensal do plano anual. Business multiplica pelos lugares. */
export function valorCobrado(plano: PlanoPago, ciclo: Ciclo, assentos = 1): number {
  const n = plano === "business" ? Math.min(Math.max(1, Math.floor(assentos)), MAX_ASSENTOS) : 1;
  const unidade = precoPorPessoa(plano, ciclo, n) * (ciclo === "anual" ? 12 : 1);
  return unidade * n;
}

/** Valor em reais escrito do jeito de cada idioma (lib/idiomas.ts): "R$ 79,90", "R$79.90", "79,90 R$"… */
export function reais(centavos: number, lang: string = "pt"): string {
  const tag = lang === "pt" ? "pt-BR" : lang === "en" ? "en-US" : (IDIOMAS.find((i) => i.codigo === lang)?.tag ?? "en-US");
  return new Intl.NumberFormat(tag, { style: "currency", currency: "BRL" }).format(centavos / 100);
}

export const GARANTIA_DIAS = 7;

export function isPlanoPago(v: unknown): v is PlanoPago {
  return v === "pro" || v === "business";
}
export function isCiclo(v: unknown): v is Ciclo {
  return v === "mensal" || v === "anual";
}
