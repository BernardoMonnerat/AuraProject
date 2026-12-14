import type { Lang } from "@/lib/landing-copy";
import { idioma } from "@/lib/idiomas";
import { siteUrl } from "@/lib/seo";

/**
 * Dados estruturados de uma página interna: página, trilha (migalhas) e, se houver, perguntas frequentes.
 * Liga-se à organização e ao site declarados na página inicial (@id), como pede o schema.org.
 */
export default function JsonLdPagina({
  lang,
  caminho,
  nome,
  descricao,
  migalhas,
  faq,
  tipo = "WebPage",
}: {
  lang: Lang;
  caminho: string;
  nome: string;
  descricao: string;
  migalhas: { nome: string; caminho: string }[];
  faq?: { q: string; a: string }[];
  tipo?: string;
}) {
  const base = siteUrl();
  const url = `${base}${caminho}`;
  const grafo = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": tipo,
        "@id": `${url}#pagina`,
        url,
        name: nome,
        description: descricao,
        inLanguage: idioma(lang).tag,
        isPartOf: { "@id": `${base}/#site` },
        about: { "@id": `${base}/#app` },
        breadcrumb: { "@id": `${url}#migalhas` },
        dateModified: "2026-12-10",
      },
      {
        "@type": "BreadcrumbList",
        "@id": `${url}#migalhas`,
        itemListElement: migalhas.map((m, i) => ({ "@type": "ListItem", position: i + 1, name: m.nome, item: `${base}${m.caminho === "/" ? "" : m.caminho}` })),
      },
      ...(faq?.length
        ? [
            {
              "@type": "FAQPage",
              "@id": `${url}#faq`,
              mainEntity: faq.map((f) => ({ "@type": "Question", name: f.q, acceptedAnswer: { "@type": "Answer", text: f.a } })),
            },
          ]
        : []),
    ],
  };
  return <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(grafo).replace(/</g, "\\u003c") }} />;
}
