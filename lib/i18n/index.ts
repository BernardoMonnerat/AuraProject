import "server-only";
import { CODIGOS, type Lang } from "../idiomas";
import { precosVivos } from "../natal";
import { textosNaMoeda } from "../moedas-textos";
import L_es from "./es.json";
import L_fr from "./fr.json";
import L_de from "./de.json";
import L_it from "./it.json";
import L_ru from "./ru.json";
import L_ar from "./ar.json";
import L_zh from "./zh.json";
import L_ja from "./ja.json";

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
  "ru": L_ru,
  "ar": L_ar,
  "zh": L_zh,
  "ja": L_ja,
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
    const t = c === "pt" ? textos.pt : c === "en" ? textos.en : mesclar(textos.en, (DICIONARIOS[c] as Record<string, Qualquer> | undefined)?.[bloco]);
    out[c] = t;
  }
  // Primeiro os preços do momento (Natal ou normais), depois a moeda do idioma (lib/moedas-textos.ts).
  return precosVivos(out, (c, v) => textosNaMoeda(bloco, c as Lang, v));
}

/**
 * Idioma com tradução de verdade (JSON não vazio). Os outros mostram o inglês: ficam fora do hreflang, do mapa do site
 * e dos buscadores (noindex), para não aparecer conteúdo repetido.
 */
export const idiomaPronto = (c: Lang) => c === "pt" || c === "en" || Object.keys(DICIONARIOS[c] ?? {}).length > 0;
export const idiomasProntos = () => CODIGOS.filter(idiomaPronto);
