/**
 * Preços na moeda de cada idioma (2.20.0). O real continua sendo a base (lib/precos.ts e lib/studio.ts); as outras
 * moedas saem daqui, com a mesma regra para tudo:
 *
 *   preço em real ÷ REAL_POR_DOLAR × ACRESCIMO_EXTERIOR × FATOR da moeda, arredondado do jeito de cada país.
 *
 * - Quem compra de fora paga mais que o brasileiro (ACRESCIMO_EXTERIOR = 25% acima), como fazem os serviços de fora
 *   com preço regional. O Pro sai por US$ 23,99: um pouco acima do ChatGPT Plus ou do Claude Pro sozinhos (US$ 20),
 *   e a Aura traz todos eles, mais imagens, vídeos e sites.
 * - FATOR não é só o câmbio: é o câmbio ajustado ao preço do mercado de cada país (euro e riyal com imposto incluído,
 *   iene e peso abaixo do câmbio porque lá as IAs custam menos que nos EUA).
 * - Planos anuais: o preço mensal convertido × meses (o total bate com o que aparece "por mês").
 * - O servidor cobra exatamente estes valores (app/api/checkout) e confere o valor pago por eles (lib/pagamentos.ts).
 * Para mudar o preço de fora, mude só este arquivo.
 */
import type { Lang } from "./idiomas";
import { IDIOMAS } from "./idiomas";

export const MOEDAS = ["BRL", "USD", "EUR", "MXN", "JPY", "CNY", "SAR"] as const;
export type Moeda = (typeof MOEDAS)[number];

/**
 * Moeda de cada idioma do site. Espanhol em peso mexicano (o maior país que fala espanhol). Russo em dólar:
 * cartões emitidos na Rússia não pagam nos meios de pagamento internacionais, então não faz sentido cobrar em rublo.
 */
export const MOEDA_DO_IDIOMA: Record<Lang, Moeda> = {
  pt: "BRL",
  en: "USD",
  es: "MXN",
  fr: "EUR",
  de: "EUR",
  it: "EUR",
  ru: "USD",
  ar: "SAR",
  zh: "CNY",
  ja: "JPY",
};

/** Câmbio de referência (26/12/2026, economia.awesomeapi.com.br): US$ 1 = R$ 5,65. */
export const REAL_POR_DOLAR = 5.65;
/** Quanto quem compra de fora paga a mais que o brasileiro. */
export const ACRESCIMO_EXTERIOR = 1.25;
/** US$ 1 do preço de fora vale isto em cada moeda (câmbio do dia ajustado ao mercado local; ver o topo do arquivo). */
const FATOR: Record<Exclude<Moeda, "BRL">, number> = {
  USD: 1,
  EUR: 1.05, // câmbio 0,93 + IVA embutido, abaixo do ChatGPT Plus (€ 22,99) somado às outras IAs
  MXN: 18.9, // câmbio 19,85, um pouco abaixo para o mercado mexicano
  JPY: 145, // câmbio 162; no Japão o ChatGPT Plus custa ¥ 3.000, abaixo do dólar
  CNY: 6.7, // câmbio 6,71
  SAR: 3.75, // câmbio 3,88 (paridade oficial 3,75), IVA de 15% embutido no arredondamento
};

/** US$ 1 em cada moeda, já ajustado ao mercado (sem o acréscimo de fora). */
export const fatorDe = (m: Exclude<Moeda, "BRL">) => FATOR[m];

/** Casas decimais de cada moeda (o iene não tem centavos, nem na cobrança). */
export const CASAS: Record<Moeda, number> = { BRL: 2, USD: 2, EUR: 2, MXN: 2, JPY: 0, CNY: 2, SAR: 2 };

/** Casas que aparecem na tela: peso mexicano e yuan têm centavos, mas os preços são redondos (¥159, não ¥159.00). */
export const CASAS_VISIVEIS: Record<Moeda, number> = { ...CASAS, MXN: 0, CNY: 0 };

export const moedaDe = (lang: string): Moeda => MOEDA_DO_IDIOMA[lang as Lang] ?? "USD";
export const isMoeda = (v: unknown): v is Moeda => typeof v === "string" && (MOEDAS as readonly string[]).includes(v);

/** Preço "de vitrine" em cada país: 23,99 · 459 · ¥3.500. */
function arredondar(v: number, moeda: Exclude<Moeda, "BRL">): number {
  if (moeda === "JPY") return Math.max(100, Math.round(v / 100) * 100);
  if (moeda === "MXN" || moeda === "CNY") return Math.max(9, Math.round(v / 10) * 10 - 1);
  return Math.max(0.99, Math.round(v) - 0.01);
}

/** Preço em real (centavos) → preço na moeda, na menor unidade dela (centavos; ienes no iene). Em real não muda nada. */
export function converter(centavosBrl: number, moeda: Moeda): number {
  if (moeda === "BRL" || centavosBrl <= 0) return Math.max(0, centavosBrl);
  const maior = arredondar((centavosBrl / 100 / REAL_POR_DOLAR) * ACRESCIMO_EXTERIOR * FATOR[moeda], moeda);
  return Math.round(maior * 10 ** CASAS[moeda]);
}

/** Valor na menor unidade da moeda, escrito do jeito do idioma ("$23.99", "23,99 €", "¥3,500"). */
export function formatarMoeda(minimo: number, moeda: Moeda, lang: string = "pt", casas?: number): string {
  const tag = lang === "pt" ? "pt-BR" : (IDIOMAS.find((i) => i.codigo === lang)?.tag ?? "en-US");
  // Valor redondo sem ",00" em qualquer moeda ($91, ¥159, 513 SAR); com centavos, as casas da moeda ($23.99).
  const c = casas ?? (minimo % 10 ** CASAS[moeda] === 0 ? 0 : CASAS[moeda]);
  return new Intl.NumberFormat(tag, { style: "currency", currency: moeda, minimumFractionDigits: Math.min(c, CASAS[moeda] || c), maximumFractionDigits: c }).format(minimo / 10 ** CASAS[moeda]);
}

/** Preço de um produto (centavos de real) já na moeda do idioma e escrito. Em português, igual a reais(). */
export function dinheiro(centavosBrl: number, lang: string = "pt"): string {
  const m = moedaDe(lang);
  return formatarMoeda(converter(centavosBrl, m), m, lang);
}

/**
 * Preços aproximados das IAs vendidas separado, por mês, em cada moeda (para a comparação "assinando cada uma
 * separado"). Real: lib/landing-copy.ts. Dólar: preços oficiais nos EUA. Euro e iene: preços locais publicados.
 * As demais: dólar convertido pelo câmbio do dia, com o imposto local. Tudo aproximado, como diz a nota da tabela.
 */
const CONCORRENTES_USD: Record<string, number> = { gpt: 20, claude: 20, gemini: 19.99, grok: 30, bolt: 25 };
const CONCORRENTES: Partial<Record<Moeda, Record<string, number>>> = {
  EUR: { gpt: 22.99, claude: 22, gemini: 21.99, grok: 33, bolt: 27 },
  JPY: { gpt: 3000, claude: 3600, gemini: 2900, grok: 4900, bolt: 4000 },
  MXN: { gpt: 460, claude: 460, gemini: 460, grok: 690, bolt: 575 },
  CNY: { gpt: 134, claude: 134, gemini: 134, grok: 201, bolt: 168 },
  SAR: { gpt: 89, claude: 89, gemini: 89, grok: 134, bolt: 112 },
};
/** Preço mensal aproximado de uma IA concorrente na moeda (valor "cheio", não na menor unidade). null = use o real. */
export function precoConcorrente(id: string, moeda: Moeda): number | null {
  if (moeda === "BRL") return null;
  return (moeda === "USD" ? CONCORRENTES_USD : CONCORRENTES[moeda])?.[id] ?? null;
}

/** Valor já na menor unidade da moeda do idioma, escrito (para totais calculados na moeda, como o anual). */
export const mostrar = (minimo: number, lang: string = "pt", casas?: number) => formatarMoeda(minimo, moedaDe(lang), lang, casas);
/** Divide pela menor unidade: 2399 → 23,99 (para animações de número que pedem o valor cheio). */
export const valorCheio = (minimo: number, moeda: Moeda) => minimo / 10 ** CASAS[moeda];
/** Fora do real só há cartão (Stripe): o Pix é só no Brasil. */
export const temPix = (lang: string) => moedaDe(lang) === "BRL";
