import type { Metadata } from "next";
import { COPY, type Lang } from "./landing-copy";
import { caminho, type Onde } from "./rotas";
import { idioma } from "./idiomas";
import { idiomaPronto, idiomasProntos } from "./i18n";

/** Endereço público do site. Defina NEXT_PUBLIC_SITE_URL na Vercel (ex.: https://aura.app.br). */
export function siteUrl(): string {
  const raw =
    process.env.NEXT_PUBLIC_SITE_URL ||
    (process.env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}` : "http://localhost:3000");
  try {
    return new URL(/^https?:\/\//i.test(raw) ? raw : `https://${raw}`).origin;
  } catch {
    return "http://localhost:3000";
  }
}

const ROBOS = { index: true, follow: true, "max-image-preview": "large", "max-snippet": -1, "max-video-preview": -1 } as const;

/** hreflang de uma página: só os idiomas já traduzidos, mais o x-default (português). */
function alternativas(onde: Onde) {
  const languages: Record<string, string> = {};
  for (const c of idiomasProntos()) languages[idioma(c).tag] = caminho(onde, c);
  languages["x-default"] = caminho(onde, "pt");
  return languages;
}

/** Título, descrição, canônico, hreflang, Open Graph e Twitter de cada idioma. */
export function metadataDe(lang: Lang): Metadata {
  return metadataPagina({ pagina: "home" }, lang, COPY[lang].meta);
}

/** Título, descrição, canônico e hreflang de qualquer página do mapa (lib/rotas.ts). */
export function metadataPagina(onde: Onde, lang: Lang, m: { title: string; description: string; keywords?: readonly string[] }): Metadata {
  const aqui = caminho(onde, lang);
  return {
    title: { absolute: m.title },
    description: m.description,
    keywords: m.keywords ? [...m.keywords] : undefined,
    alternates: { canonical: aqui, languages: alternativas(onde) },
    openGraph: {
      type: "website",
      siteName: "Aura",
      title: m.title,
      description: m.description,
      url: aqui,
      locale: idioma(lang).og,
      alternateLocale: idiomasProntos().filter((c) => c !== lang).map((c) => idioma(c).og),
    },
    twitter: { card: "summary_large_image", title: m.title, description: m.description },
    // Idioma ainda sem tradução mostra o inglês: fica fora dos buscadores até ser traduzido.
    robots: idiomaPronto(lang) ? ROBOS : { index: false, follow: true },
  };
}
