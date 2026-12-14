/**
 * Idiomas do site público e os países de cada um (as bandeiras do seletor de idioma).
 *
 * - "pt" e "en" são escritos à mão em lib/*-copy.ts (português é o original, inglês é a base de todos os outros).
 * - Os demais vêm de lib/i18n/<codigo>.json (tradução revisável). O que faltar num idioma cai no inglês.
 * - Endereços: português na raiz ("/", "/precos"…); os outros com o código na frente e os caminhos em inglês
 *   ("/en/pricing", "/es/pricing", "/ja/pricing"…).
 * - A área logada (/app) e o Studio continuam em português e inglês (`base()`).
 * Para pôr um idioma novo: acrescente aqui, crie lib/i18n/<codigo>.json e registre em lib/i18n/index.ts.
 */
export type Idioma = {
  codigo: string;
  /** Nome do idioma escrito nele mesmo (aparece no seletor). */
  nome: string;
  /** Código para o atributo lang do HTML e o hreflang. */
  tag: string;
  /** Código para o Open Graph (og:locale). */
  og: string;
  dir?: "rtl";
  /** Países (ISO 3166, duas letras) cujas bandeiras levam a este idioma. O primeiro é a bandeira principal. */
  paises: string[];
};

export const IDIOMAS = [
  { codigo: "pt", nome: "Português", tag: "pt-BR", og: "pt_BR", paises: ["BR", "PT", "AO", "MZ", "CV", "GW", "ST", "TL"] },
  { codigo: "en", nome: "English", tag: "en", og: "en_US", paises: ["US", "GB", "CA", "AU", "IE", "NZ", "ZA", "NG", "GH", "KE", "SG", "JM"] },
  { codigo: "es", nome: "Español", tag: "es", og: "es_ES", paises: ["ES", "MX", "AR", "CO", "CL", "PE", "VE", "EC", "GT", "CU", "BO", "DO", "HN", "PY", "SV", "NI", "CR", "PA", "UY", "PR", "GQ"] },
  { codigo: "fr", nome: "Français", tag: "fr", og: "fr_FR", paises: ["FR", "BE", "CH", "LU", "MC", "SN", "CI", "CM", "CD", "MA", "TN", "DZ", "ML", "BF", "NE", "MG", "HT"] },
  { codigo: "de", nome: "Deutsch", tag: "de", og: "de_DE", paises: ["DE", "AT", "LI"] },
  { codigo: "it", nome: "Italiano", tag: "it", og: "it_IT", paises: ["IT", "SM", "VA"] },
  { codigo: "ru", nome: "Русский", tag: "ru", og: "ru_RU", paises: ["RU", "BY", "KZ", "KG"] },
  { codigo: "ar", nome: "العربية", tag: "ar", og: "ar_AR", dir: "rtl", paises: ["SA", "AE", "EG", "QA", "KW", "BH", "OM", "JO", "LB", "IQ", "LY", "SD", "YE", "SY", "PS"] },
  { codigo: "zh", nome: "简体中文", tag: "zh-Hans", og: "zh_CN", paises: ["CN"] },
  { codigo: "ja", nome: "日本語", tag: "ja", og: "ja_JP", paises: ["JP"] },
] as const satisfies readonly Idioma[];

export type Lang = (typeof IDIOMAS)[number]["codigo"];
/** Idiomas escritos à mão (área logada, Studio, e-mails). */
export type LangBase = "pt" | "en";

export const CODIGOS = IDIOMAS.map((i) => i.codigo) as Lang[];
/** Todos menos o português (que fica na raiz do site). */
export const CODIGOS_COM_PREFIXO = CODIGOS.filter((c) => c !== "pt");

const POR_CODIGO = new Map<string, Idioma>(IDIOMAS.map((i) => [i.codigo, i]));
export const idioma = (c: Lang): Idioma => POR_CODIGO.get(c)!;
export const ehIdioma = (c: string): c is Lang => POR_CODIGO.has(c);
/** Português continua português; qualquer outro idioma usa os textos em inglês nas partes só em pt/en. */
export const base = (c: Lang): LangBase => (c === "pt" ? "pt" : "en");
