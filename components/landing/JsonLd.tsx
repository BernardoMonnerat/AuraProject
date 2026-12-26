import { COPY, type Lang } from "@/lib/landing-copy";
import { CASAS, converter, moedaDe, valorCheio } from "@/lib/moedas";
import { PRECOS } from "@/lib/precos";
import { siteUrl } from "@/lib/seo";
import { caminho } from "@/lib/rotas";
import { idioma } from "@/lib/idiomas";

/**
 * Dados estruturados (schema.org) para Google, Bing e buscadores de IA:
 * Organização, Site, Aplicativo (com preços em reais) e Perguntas frequentes.
 * Tudo vem do mesmo texto que aparece na página, para nunca divergir.
 */
export default function JsonLd({ lang }: { lang: Lang }) {
  const t = COPY[lang];
  const base = siteUrl();
  const casa = caminho({ pagina: "home" }, lang);
  const url = `${base}${casa === "/" ? "" : casa}`;
  const inLanguage = idioma(lang).tag;
  // Preço na moeda do idioma (lib/moedas.ts); o anual é o mensal do anual × 12, como cobrado.
  const moeda = moedaDe(lang);
  const preco = (c: number, meses = 1) => (valorCheio(converter(c, moeda), moeda) * meses).toFixed(CASAS[moeda]);

  const grafo = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "Organization",
        "@id": `${base}/#organizacao`,
        name: "Aura",
        url: base,
        logo: `${base}/marca/aura-a-512.png`,
        description: t.footer.tagline,
      },
      {
        "@type": "WebSite",
        "@id": `${base}/#site`,
        name: "Aura",
        url: base,
        inLanguage: ["pt-BR", "en"],
        publisher: { "@id": `${base}/#organizacao` },
      },
      {
        "@type": "WebPage",
        "@id": `${url}#pagina`,
        url,
        name: t.meta.title,
        description: t.meta.description,
        inLanguage,
        isPartOf: { "@id": `${base}/#site` },
        about: { "@id": `${base}/#app` },
        dateModified: "2026-12-10",
      },
      {
        "@type": "SoftwareApplication",
        "@id": `${base}/#app`,
        name: "Aura",
        applicationCategory: "ProductivityApplication",
        operatingSystem: "Web, Android, iOS (navegador)",
        description: t.what.answer,
        url,
        inLanguage: ["pt-BR", "en"],
        featureList: t.diff.cards.map((c) => `${c.title}: ${c.body}`),
        offers: [
          { "@type": "Offer", name: t.pricing.tiers[0].name, price: "0", priceCurrency: moeda, url: `${url}#planos` },
          { "@type": "Offer", name: `${t.pricing.tiers[1].name} (${t.pricing.monthly})`, price: preco(PRECOS.pro.mensal), priceCurrency: moeda, url: `${url}#planos` },
          { "@type": "Offer", name: `${t.pricing.tiers[1].name} (${t.pricing.yearly})`, price: preco(PRECOS.pro.anualPorMes, 12), priceCurrency: moeda, url: `${url}#planos` },
          { "@type": "Offer", name: `${t.pricing.tiers[2].name} (${t.pricing.monthly})`, price: preco(PRECOS.business.mensal), priceCurrency: moeda, url: `${url}#planos` },
        ],
        publisher: { "@id": `${base}/#organizacao` },
      },
      {
        "@type": "FAQPage",
        "@id": `${url}#duvidas`,
        inLanguage,
        mainEntity: t.faq.items.map((f) => ({
          "@type": "Question",
          name: f.q,
          acceptedAnswer: { "@type": "Answer", text: f.a },
        })),
      },
    ],
  };

  // "<" escapado: o JSON nunca consegue fechar a tag <script> por engano.
  const json = JSON.stringify(grafo).replace(/</g, "\\u003c");
  return <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: json }} />;
}
