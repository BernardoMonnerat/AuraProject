import "server-only";
import type { Lang } from "../idiomas";
import { aplicar, formatar, type Frases } from "./frases-base";
import F_es from "./frases/es.json";
import F_fr from "./frases/fr.json";
import F_de from "./frases/de.json";
import F_it from "./frases/it.json";
import F_ru from "./frases/ru.json";
import F_ar from "./frases/ar.json";
import F_zh from "./frases/zh.json";
import F_ja from "./frases/ja.json";

type Arquivo = { cliente: Frases; servidor: Frases };
const ARQ: Record<string, Arquivo> = { es: F_es, fr: F_fr, de: F_de, it: F_it, ru: F_ru, ar: F_ar, zh: F_zh, ja: F_ja };
const VAZIO: Frases = {};
const TUDO: Record<string, Frases> = Object.fromEntries(Object.entries(ARQ).map(([c, a]) => [c, { ...a.servidor, ...a.cliente }]));

/** Todas as frases do idioma (servidor). pt e en não têm dicionário. */
export const frasesDe = (lang: Lang): Frases => TUDO[lang] ?? VAZIO;
/** Só as frases usadas nos componentes do navegador: vão junto com a página. */
export const frasesCliente = (lang: Lang): Frases => ARQ[lang]?.cliente ?? VAZIO;
/** Traduz um texto (ou objeto de textos) em inglês para o idioma. */
export const tr = <T,>(lang: Lang, x: T): T => aplicar(frasesDe(lang), x);
/** Frase com lacunas {0}, {1}… */
export const trf = (lang: Lang, chave: string, ...v: (string | number)[]) => formatar(frasesDe(lang), chave, ...v);
