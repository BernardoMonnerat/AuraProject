"use client";

/**
 * Globo do 21st.dev ("testimonial-globe", já usado na nossa página de feedbacks) mostrando EXEMPLOS de uso:
 * um pedido por perfil, em cidades do Brasil, com a IA que a Aura escolheria. Não são depoimentos de clientes.
 */
import { TestimonialGlobe, type GlobeTestimonial } from "@/components/ui/testimonial-globe";
import type { Lang } from "@/lib/landing-copy";
import { PAGINAS_COPY } from "@/lib/paginas-copy";
import { SEGMENTO_COPY } from "@/lib/segmentos";
import { SEGMENTOS } from "@/lib/rotas";

const CIDADES = [
  { city: "São Paulo", lat: -23.55, lng: -46.63 },
  { city: "Rio de Janeiro", lat: -22.91, lng: -43.17 },
  { city: "Belo Horizonte", lat: -19.92, lng: -43.94 },
  { city: "Recife", lat: -8.05, lng: -34.88 },
  { city: "Brasília", lat: -15.79, lng: -47.88 },
  { city: "Curitiba", lat: -25.43, lng: -49.27 },
  { city: "Salvador", lat: -12.97, lng: -38.5 },
  { city: "Porto Alegre", lat: -30.03, lng: -51.23 },
  { city: "Fortaleza", lat: -3.73, lng: -38.52 },
  { city: "Manaus", lat: -3.12, lng: -60.02 },
];

const CORES = ["#2563eb", "#2563eb", "#1e40af", "#1d4ed8", "#2563EB"];

/** Selo redondo com a sigla da IA (no lugar de foto de pessoa). */
function selo(sigla: string, i: number) {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${CORES[i % 5]}"/><stop offset="1" stop-color="#0ea5e9"/></linearGradient></defs><rect width="64" height="64" fill="url(#g)"/><text x="32" y="40" font-family="Arial,sans-serif" font-size="22" font-weight="700" fill="#fff" text-anchor="middle">${sigla}</text></svg>`;
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}
const sigla = (ia: string) => (ia.slice(0, 2).toUpperCase());
/** Logo da IA num selo branco (public/providers/selo); sigla só se a IA não tiver logo. */
const LOGO_DA_IA: [RegExp, string][] = [[/gpt|openai/i, "openai"], [/claude|anthropic/i, "anthropic"], [/gemini|google/i, "google"], [/grok|xai/i, "xai"], [/llama|meta/i, "meta"], [/mistral/i, "mistral"]];
const imagemDaIa = (ia: string, i: number) => {
  const id = LOGO_DA_IA.find(([r]) => r.test(ia))?.[1];
  return id ? `/providers/selo/${id}.svg` : selo(sigla(ia), i);
};

export default function GloboExemplos({ lang }: { lang: Lang }) {
  const t = PAGINAS_COPY[lang].globo;
  const itens: GlobeTestimonial[] = SEGMENTOS.flatMap((s, si) =>
    SEGMENTO_COPY[lang][s].casos.itens.slice(0, 2).map((c, ci) => {
      const i = si * 2 + ci;
      return {
        id: `${s}-${ci}`,
        quote: c.pedido,
        name: SEGMENTO_COPY[lang][s].menu,
        role: `${PAGINAS_COPY[lang].segmento.escolheu}: ${c.ia}`,
        company: c.motivo,
        ...CIDADES[i % CIDADES.length],
        country: "BR",
        image: imagemDaIa(c.ia, i),
        tone: ((i % 5) + 1) as 1 | 2 | 3 | 4 | 5,
      };
    }),
  );
  return (
    <div className="border-t border-line py-16 sm:py-20">
      <TestimonialGlobe
        items={itens}
        eyebrow={t.kicker}
        heading={t.titulo}
        caption={t.legenda}
        autoplay
        interval={4500}
        labels={{
          previous: t.anterior,
          next: t.proximo,
          pin: t.pino,
          itemOne: lang === "pt" ? "exemplo" : "example",
          itemMany: lang === "pt" ? "exemplos" : "examples",
          hideCountries: true,
        }}
      />
    </div>
  );
}
