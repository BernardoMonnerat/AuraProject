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
  { codigo: "nl", nome: "Nederlands", tag: "nl", og: "nl_NL", paises: ["NL", "SR"] },
  { codigo: "pl", nome: "Polski", tag: "pl", og: "pl_PL", paises: ["PL"] },
  { codigo: "cs", nome: "Čeština", tag: "cs", og: "cs_CZ", paises: ["CZ"] },
  { codigo: "sk", nome: "Slovenčina", tag: "sk", og: "sk_SK", paises: ["SK"] },
  { codigo: "hu", nome: "Magyar", tag: "hu", og: "hu_HU", paises: ["HU"] },
  { codigo: "ro", nome: "Română", tag: "ro", og: "ro_RO", paises: ["RO", "MD"] },
  { codigo: "bg", nome: "Български", tag: "bg", og: "bg_BG", paises: ["BG"] },
  { codigo: "hr", nome: "Hrvatski", tag: "hr", og: "hr_HR", paises: ["HR", "BA"] },
  { codigo: "sr", nome: "Srpski", tag: "sr-Latn", og: "sr_RS", paises: ["RS", "ME"] },
  { codigo: "sl", nome: "Slovenščina", tag: "sl", og: "sl_SI", paises: ["SI"] },
  { codigo: "el", nome: "Ελληνικά", tag: "el", og: "el_GR", paises: ["GR", "CY"] },
  { codigo: "sv", nome: "Svenska", tag: "sv", og: "sv_SE", paises: ["SE"] },
  { codigo: "nb", nome: "Norsk", tag: "nb", og: "nb_NO", paises: ["NO"] },
  { codigo: "da", nome: "Dansk", tag: "da", og: "da_DK", paises: ["DK", "GL"] },
  { codigo: "fi", nome: "Suomi", tag: "fi", og: "fi_FI", paises: ["FI"] },
  { codigo: "et", nome: "Eesti", tag: "et", og: "et_EE", paises: ["EE"] },
  { codigo: "lv", nome: "Latviešu", tag: "lv", og: "lv_LV", paises: ["LV"] },
  { codigo: "lt", nome: "Lietuvių", tag: "lt", og: "lt_LT", paises: ["LT"] },
  { codigo: "uk", nome: "Українська", tag: "uk", og: "uk_UA", paises: ["UA"] },
  { codigo: "ru", nome: "Русский", tag: "ru", og: "ru_RU", paises: ["RU", "BY", "KZ", "KG"] },
  { codigo: "tr", nome: "Türkçe", tag: "tr", og: "tr_TR", paises: ["TR"] },
  { codigo: "ar", nome: "العربية", tag: "ar", og: "ar_AR", dir: "rtl", paises: ["SA", "AE", "EG", "QA", "KW", "BH", "OM", "JO", "LB", "IQ", "LY", "SD", "YE", "SY", "PS"] },
  { codigo: "he", nome: "עברית", tag: "he", og: "he_IL", dir: "rtl", paises: ["IL"] },
  { codigo: "fa", nome: "فارسی", tag: "fa", og: "fa_IR", dir: "rtl", paises: ["IR", "AF"] },
  { codigo: "ur", nome: "اردو", tag: "ur", og: "ur_PK", dir: "rtl", paises: ["PK"] },
  { codigo: "hi", nome: "हिन्दी", tag: "hi", og: "hi_IN", paises: ["IN"] },
  { codigo: "bn", nome: "বাংলা", tag: "bn", og: "bn_BD", paises: ["BD"] },
  { codigo: "ta", nome: "தமிழ்", tag: "ta", og: "ta_IN", paises: ["LK"] },
  { codigo: "ne", nome: "नेपाली", tag: "ne", og: "ne_NP", paises: ["NP"] },
  { codigo: "id", nome: "Bahasa Indonesia", tag: "id", og: "id_ID", paises: ["ID"] },
  { codigo: "ms", nome: "Bahasa Melayu", tag: "ms", og: "ms_MY", paises: ["MY", "BN"] },
  { codigo: "fil", nome: "Filipino", tag: "fil", og: "fil_PH", paises: ["PH"] },
  { codigo: "vi", nome: "Tiếng Việt", tag: "vi", og: "vi_VN", paises: ["VN"] },
  { codigo: "th", nome: "ไทย", tag: "th", og: "th_TH", paises: ["TH"] },
  { codigo: "zh", nome: "简体中文", tag: "zh-Hans", og: "zh_CN", paises: ["CN"] },
  { codigo: "zh-hant", nome: "繁體中文", tag: "zh-Hant", og: "zh_TW", paises: ["TW", "HK", "MO"] },
  { codigo: "ja", nome: "日本語", tag: "ja", og: "ja_JP", paises: ["JP"] },
  { codigo: "ko", nome: "한국어", tag: "ko", og: "ko_KR", paises: ["KR"] },
  { codigo: "sw", nome: "Kiswahili", tag: "sw", og: "sw_KE", paises: ["TZ", "UG"] },
  { codigo: "am", nome: "አማርኛ", tag: "am", og: "am_ET", paises: ["ET"] },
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
