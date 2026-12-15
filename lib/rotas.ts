import { CODIGOS, type Lang } from "./idiomas";

/**
 * Mapa de páginas do site em todos os idiomas (lib/idiomas.ts). Português fica na raiz com caminhos em português;
 * os outros idiomas usam o código na frente e os caminhos em inglês ("/es/pricing", "/ja/for/lawyers").
 * O seletor de idioma e o hreflang usam este mapa para apontar sempre para a página equivalente.
 */
export type Pagina = "home" | "precos" | "como" | "comparar" | "studio" | "code" | "empresas" | "afiliados";
export type SegmentoId = "advogados" | "marketing" | "programadores" | "estudantes" | "empresas";

export const SEGMENTOS: SegmentoId[] = ["advogados", "marketing", "programadores", "estudantes", "empresas"];

const PAGINAS: Record<Pagina, { pt: string; outros: string }> = {
  home: { pt: "/", outros: "" },
  precos: { pt: "/precos", outros: "/pricing" },
  como: { pt: "/como-funciona", outros: "/how-it-works" },
  comparar: { pt: "/comparar", outros: "/compare" },
  studio: { pt: "/studio", outros: "/studio" },
  code: { pt: "/code", outros: "/code" },
  empresas: { pt: "/empresas", outros: "/business" },
  afiliados: { pt: "/afiliados", outros: "/affiliates" },
};

/** Endereço do segmento em cada idioma (o "slug" fica no idioma da página, melhor para busca). */
const SLUGS: Record<SegmentoId, { pt: string; en: string }> = {
  advogados: { pt: "advogados", en: "lawyers" },
  marketing: { pt: "marketing", en: "marketing" },
  programadores: { pt: "programadores", en: "developers" },
  estudantes: { pt: "estudantes", en: "students" },
  empresas: { pt: "empresas", en: "business" },
};
/** Slug do segmento no idioma: português tem os seus; todos os outros usam os em inglês. */
export const slugSegmento = (s: SegmentoId, lang: Lang) => (lang === "pt" ? SLUGS[s].pt : SLUGS[s].en);
const baseSegmento = (lang: Lang) => (lang === "pt" ? "/para" : `/${lang}/for`);

/** Uma página do site: fixa (home, preços…) ou landing de segmento. */
export type Onde = { pagina: Pagina } | { segmento: SegmentoId };

export function caminho(onde: Onde, lang: Lang): string {
  if ("pagina" in onde) return lang === "pt" ? PAGINAS[onde.pagina].pt : `/${lang}${PAGINAS[onde.pagina].outros}`;
  return `${baseSegmento(lang)}/${slugSegmento(onde.segmento, lang)}`;
}

export function segmentoPorSlug(slug: string, lang: Lang): SegmentoId | undefined {
  return SEGMENTOS.find((s) => slugSegmento(s, lang) === slug);
}

/** A mesma página em todos os idiomas (seletor de idioma e hreflang). */
export function emTodos(onde: Onde): Record<Lang, string> {
  return Object.fromEntries(CODIGOS.map((c) => [c, caminho(onde, c)])) as Record<Lang, string>;
}

/** Todas as páginas públicas (para o mapa do site e o llms.txt). */
export const TODAS: Onde[] = [
  { pagina: "home" },
  { pagina: "como" },
  { pagina: "precos" },
  { pagina: "comparar" },
  { pagina: "studio" },
  { pagina: "code" },
  { pagina: "empresas" },
  { pagina: "afiliados" },
  ...SEGMENTOS.map((segmento) => ({ segmento })),
];
