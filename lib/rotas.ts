import type { Lang } from "./landing-copy";

/**
 * Mapa de páginas do site nos dois idiomas. Cada página tem um endereço em português e outro em inglês;
 * o botão de idioma e o hreflang usam este mapa para apontar sempre para a página equivalente.
 */
export type Pagina = "home" | "precos" | "como" | "comparar" | "studio";
export type SegmentoId = "advogados" | "marketing" | "programadores" | "estudantes" | "empresas";

export const SEGMENTOS: SegmentoId[] = ["advogados", "marketing", "programadores", "estudantes", "empresas"];

const PAGINAS: Record<Pagina, Record<Lang, string>> = {
  home: { pt: "/", en: "/en" },
  precos: { pt: "/precos", en: "/en/pricing" },
  como: { pt: "/como-funciona", en: "/en/how-it-works" },
  comparar: { pt: "/comparar", en: "/en/compare" },
  studio: { pt: "/studio", en: "/en/studio" },
};

/** Endereço do segmento em cada idioma (o "slug" fica no idioma da página, melhor para busca). */
export const SLUG_SEGMENTO: Record<SegmentoId, Record<Lang, string>> = {
  advogados: { pt: "advogados", en: "lawyers" },
  marketing: { pt: "marketing", en: "marketing" },
  programadores: { pt: "programadores", en: "developers" },
  estudantes: { pt: "estudantes", en: "students" },
  empresas: { pt: "empresas", en: "business" },
};
const BASE_SEGMENTO: Record<Lang, string> = { pt: "/para", en: "/en/for" };

/** Uma página do site: fixa (home, preços…) ou landing de segmento. */
export type Onde = { pagina: Pagina } | { segmento: SegmentoId };

export function caminho(onde: Onde, lang: Lang): string {
  if ("pagina" in onde) return PAGINAS[onde.pagina][lang];
  return `${BASE_SEGMENTO[lang]}/${SLUG_SEGMENTO[onde.segmento][lang]}`;
}

export function segmentoPorSlug(slug: string, lang: Lang): SegmentoId | undefined {
  return SEGMENTOS.find((s) => SLUG_SEGMENTO[s][lang] === slug);
}

export const outroIdioma = (lang: Lang): Lang => (lang === "pt" ? "en" : "pt");

/** Todas as páginas públicas (para o mapa do site e o llms.txt). */
export const TODAS: Onde[] = [
  { pagina: "home" },
  { pagina: "como" },
  { pagina: "precos" },
  { pagina: "comparar" },
  { pagina: "studio" },
  ...SEGMENTOS.map((segmento) => ({ segmento })),
];
