import "server-only";
import { CODIGOS, type Lang } from "../idiomas";
import L_es from "./es.json";
import L_fr from "./fr.json";
import L_de from "./de.json";
import L_it from "./it.json";
import L_nl from "./nl.json";
import L_pl from "./pl.json";
import L_cs from "./cs.json";
import L_sk from "./sk.json";
import L_hu from "./hu.json";
import L_ro from "./ro.json";
import L_bg from "./bg.json";
import L_hr from "./hr.json";
import L_sr from "./sr.json";
import L_sl from "./sl.json";
import L_el from "./el.json";
import L_sv from "./sv.json";
import L_nb from "./nb.json";
import L_da from "./da.json";
import L_fi from "./fi.json";
import L_et from "./et.json";
import L_lv from "./lv.json";
import L_lt from "./lt.json";
import L_uk from "./uk.json";
import L_ru from "./ru.json";
import L_tr from "./tr.json";
import L_ar from "./ar.json";
import L_he from "./he.json";
import L_fa from "./fa.json";
import L_ur from "./ur.json";
import L_hi from "./hi.json";
import L_bn from "./bn.json";
import L_ta from "./ta.json";
import L_ne from "./ne.json";
import L_id from "./id.json";
import L_ms from "./ms.json";
import L_fil from "./fil.json";
import L_vi from "./vi.json";
import L_th from "./th.json";
import L_zh from "./zh.json";
import L_zh_hant from "./zh-hant.json";
import L_ja from "./ja.json";
import L_ko from "./ko.json";
import L_sw from "./sw.json";
import L_am from "./am.json";

/**
 * Traduções do site público (gerado a partir de lib/idiomas.ts; cada JSON tem os mesmos blocos dos textos em inglês:
 * landing, vitrine, paginas, segmentos, galeria). Só no servidor: assim o visitante não baixa os 46 idiomas.
 * O que faltar num JSON fica em inglês.
 */
const DICIONARIOS: Record<string, Record<string, unknown>> = {
  "es": L_es,
  "fr": L_fr,
  "de": L_de,
  "it": L_it,
  "nl": L_nl,
  "pl": L_pl,
  "cs": L_cs,
  "sk": L_sk,
  "hu": L_hu,
  "ro": L_ro,
  "bg": L_bg,
  "hr": L_hr,
  "sr": L_sr,
  "sl": L_sl,
  "el": L_el,
  "sv": L_sv,
  "nb": L_nb,
  "da": L_da,
  "fi": L_fi,
  "et": L_et,
  "lv": L_lv,
  "lt": L_lt,
  "uk": L_uk,
  "ru": L_ru,
  "tr": L_tr,
  "ar": L_ar,
  "he": L_he,
  "fa": L_fa,
  "ur": L_ur,
  "hi": L_hi,
  "bn": L_bn,
  "ta": L_ta,
  "ne": L_ne,
  "id": L_id,
  "ms": L_ms,
  "fil": L_fil,
  "vi": L_vi,
  "th": L_th,
  "zh": L_zh,
  "zh-hant": L_zh_hant,
  "ja": L_ja,
  "ko": L_ko,
  "sw": L_sw,
  "am": L_am,
};

type Qualquer = Record<string, unknown> | unknown[];

/** Junta a tradução por cima do inglês, campo a campo (listas, item a item). Funções do inglês ficam como estão. */
export function mesclar<T>(baseEn: T, extra: unknown): T {
  if (extra === undefined || extra === null) return baseEn;
  if (Array.isArray(baseEn)) {
    if (!Array.isArray(extra)) return baseEn;
    return baseEn.map((v, i) => mesclar(v, extra[i])) as T;
  }
  if (baseEn && typeof baseEn === "object") {
    if (typeof extra !== "object" || Array.isArray(extra)) return baseEn;
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(baseEn as Record<string, unknown>)) out[k] = mesclar(v, (extra as Record<string, unknown>)[k]);
    return out as T;
  }
  if (typeof baseEn === "string") return (typeof extra === "string" && extra.trim() ? extra : baseEn) as T;
  return baseEn;
}

/** Monta os textos de um bloco em todos os idiomas: pt e en escritos à mão, o resto traduzido sobre o inglês. */
export function traduzir<T>(bloco: string, textos: { pt: T; en: T }): Record<Lang, T> {
  const out = {} as Record<Lang, T>;
  for (const c of CODIGOS) {
    out[c] = c === "pt" ? textos.pt : c === "en" ? textos.en : mesclar(textos.en, (DICIONARIOS[c] as Record<string, Qualquer> | undefined)?.[bloco]);
  }
  return out;
}

/**
 * Idioma com tradução de verdade (JSON não vazio). Os outros mostram o inglês: ficam fora do hreflang, do mapa do site
 * e dos buscadores (noindex), para não aparecer conteúdo repetido.
 */
export const idiomaPronto = (c: Lang) => c === "pt" || c === "en" || Object.keys(DICIONARIOS[c] ?? {}).length > 0;
export const idiomasProntos = () => CODIGOS.filter(idiomaPronto);
