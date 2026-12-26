import { IDIOMAS } from "./idiomas";
import { BASE, NATAL, natalAtivo } from "./natal";
import { converter, type Moeda } from "./moedas";
/**
 * Preços dos planos, em centavos de real. Fonte única: site, checkout e servidor usam este arquivo.
 * Os valores ficam em lib/natal.ts (BASE = normal, NATAL = promoção); aqui se escolhe qual deles vale agora. O servidor nunca aceita o valor vindo do navegador.
 */
export type PlanoPago = "pro" | "business";
export type Ciclo = "mensal" | "anual";

type Tabela = { readonly mensal: number; readonly anualPorMes: number };
/** Preço que vale neste momento: o da promoção enquanto ela dura, o normal fora dela. */
const vale = (k: "pro" | "business" | "empresa"): Tabela => ({
  get mensal() { return (natalAtivo() ? NATAL : BASE)[k].mensal; },
  get anualPorMes() { return (natalAtivo() ? NATAL : BASE)[k].anualPorMes; },
});

export const PRECOS: Record<PlanoPago, Tabela> = {
  // Calculados em scripts/precificacao-planos.mjs: chat + Aura Code (mesma cota de IA) + créditos do Studio,
  // com lucro mesmo no pior caso (assinante do anual que gasta toda a cota e todos os créditos).
  pro: vale("pro"),
  business: vale("business"),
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
 * US$ 2,40 de orçamento ≈ 75 mensagens com as IAs top (GPT-6.3, Claude Fable, Gemini 4) ou 2.000 com as rápidas (scripts/precificacao.mjs).
 * Lucro mínimo: R$ 29,90 − 11% de taxa/imposto − R$ 15,93 de IA no pior caso = R$ 10,68 (36%).
 */
export const PACOTE = {
  get centavos(): number { return (natalAtivo() ? NATAL : BASE).pacote; },
  usd: 2.4, mensagensTop: 75, mensagensRapidas: 2000,
};

/**
 * Créditos do Aura Code (como no Lovable): só para o Code, para quem cria muitos sites. Valem para tudo lá dentro
 * (criar, mudar, planejar, conversar, diretor criativo, fotos e documentos). Não vencem.
 * 1 crédito = US$ 0,02 de custo de IA. Site novo com a IA top ≈ 70 créditos; mudança com a intermediária ≈ 3; conversa = 1.
 * Lucro com a pessoa gastando tudo (dólar a R$ 6,23): 39%, 37% e 36% (preço − 11% de taxas − custo de IA).
 */
export const CREDITO_CODE_USD = 0.02;
export const PACOTES_CODE = [
  { id: "code-200", creditos: 200, centavos: 4990 },
  { id: "code-500", creditos: 500, centavos: 11990 },
  { id: "code-1200", creditos: 1200, centavos: 27990 },
] as const;
export type PacoteCodeId = (typeof PACOTES_CODE)[number]["id"];
export const pacoteCode = (id: unknown) => PACOTES_CODE.find((p) => p.id === id) ?? null;

/**
 * Plano Empresa: o mesmo Business, com preço menor por pessoa a partir de EMPRESA_MIN_ASSENTOS lugares.
 * Mesma cota do Business; a sobra no pior caso está em scripts/precificacao-planos.mjs.
 * Não dá para baixar mais sem cortar cota.
 */
export const PRECO_EMPRESA = vale("empresa");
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

/** Preço normal por pessoa por mês, sem promoção: é o "de" riscado. */
export function precoNormal(plano: PlanoPago, ciclo: Ciclo, assentos = 1): number {
  const t = plano === "business" && assentos >= EMPRESA_MIN_ASSENTOS ? BASE.empresa : BASE[plano];
  return ciclo === "anual" ? t.anualPorMes : t.mensal;
}

/**
 * Menor valor que o servidor aceita como pagamento completo. Durante e depois da promoção, o preço de Natal continua
 * valendo aqui: um Pix gerado no último dia pode ser pago no dia seguinte, e a assinatura no cartão feita no Natal
 * renova pelo mesmo valor. Quem define o valor da cobrança é sempre o servidor (valorCobrado), nunca o navegador.
 */
export function valorMinimoAceito(plano: PlanoPago, ciclo: Ciclo, assentos = 1): number {
  const n = plano === "business" ? Math.min(Math.max(1, Math.floor(assentos)), MAX_ASSENTOS) : 1;
  const k = plano === "business" && n >= EMPRESA_MIN_ASSENTOS ? "empresa" : plano;
  const campo = ciclo === "anual" ? "anualPorMes" : "mensal";
  return Math.min(BASE[k][campo], NATAL[k][campo]) * (ciclo === "anual" ? 12 : 1) * n;
}
/** O mesmo para os pacotes avulsos (mensagens e Studio). */
export const PACOTE_MINIMO = Math.min(BASE.pacote, NATAL.pacote);
export const PACOTE_STUDIO_MINIMO = Math.min(BASE.pacoteStudio, NATAL.pacoteStudio);
/**
 * O mesmo valorCobrado na moeda de fora (lib/moedas.ts), na menor unidade dela: preço por pessoa convertido × meses × lugares.
 * Em real é igual a valorCobrado.
 */
export function valorNaMoeda(plano: PlanoPago, ciclo: Ciclo, assentos: number, moeda: Moeda): number {
  const n = plano === "business" ? Math.min(Math.max(1, Math.floor(assentos)), MAX_ASSENTOS) : 1;
  return converter(precoPorPessoa(plano, ciclo, n), moeda) * (ciclo === "anual" ? 12 : 1) * n;
}
/** valorMinimoAceito na moeda de fora: o menor preço por pessoa (normal ou Natal) convertido × meses × lugares. */
export function valorMinimoNaMoeda(plano: PlanoPago, ciclo: Ciclo, assentos: number, moeda: Moeda): number {
  const n = plano === "business" ? Math.min(Math.max(1, Math.floor(assentos)), MAX_ASSENTOS) : 1;
  const k = plano === "business" && n >= EMPRESA_MIN_ASSENTOS ? "empresa" : plano;
  const campo = ciclo === "anual" ? "anualPorMes" : "mensal";
  return converter(Math.min(BASE[k][campo], NATAL[k][campo]), moeda) * (ciclo === "anual" ? 12 : 1) * n;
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
