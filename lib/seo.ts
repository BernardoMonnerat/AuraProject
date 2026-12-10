import type { Metadata } from "next";
import { COPY, type Lang } from "./landing-copy";
import { caminho, type Onde } from "./rotas";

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

export const CAMINHO: Record<Lang, string> = { pt: "/", en: "/en" };
const LOCALE: Record<Lang, string> = { pt: "pt_BR", en: "en_US" };

/** Título, descrição, canônico, hreflang, Open Graph e Twitter de cada idioma. */
export function metadataDe(lang: Lang): Metadata {
  const m = COPY[lang].meta;
  return {
    title: { absolute: m.title },
    description: m.description,
    keywords: m.keywords,
    alternates: {
      canonical: CAMINHO[lang],
      languages: { "pt-BR": "/", en: "/en", "x-default": "/" },
    },
    openGraph: {
      type: "website",
      siteName: "Aura",
      title: m.title,
      description: m.description,
      url: CAMINHO[lang],
      locale: LOCALE[lang],
      alternateLocale: LOCALE[lang === "pt" ? "en" : "pt"],
    },
    twitter: { card: "summary_large_image", title: m.title, description: m.description },
    robots: { index: true, follow: true, "max-image-preview": "large", "max-snippet": -1, "max-video-preview": -1 },
  };
}

/** Título, descrição, canônico e hreflang de qualquer página do mapa (lib/rotas.ts). */
export function metadataPagina(onde: Onde, lang: Lang, m: { title: string; description: string; keywords?: string[] }): Metadata {
  const pt = caminho(onde, "pt");
  const en = caminho(onde, "en");
  const aqui = lang === "pt" ? pt : en;
  return {
    title: { absolute: m.title },
    description: m.description,
    keywords: m.keywords,
    alternates: { canonical: aqui, languages: { "pt-BR": pt, en, "x-default": pt } },
    openGraph: {
      type: "website",
      siteName: "Aura",
      title: m.title,
      description: m.description,
      url: aqui,
      locale: LOCALE[lang],
      alternateLocale: LOCALE[lang === "pt" ? "en" : "pt"],
    },
    twitter: { card: "summary_large_image", title: m.title, description: m.description },
    robots: { index: true, follow: true, "max-image-preview": "large", "max-snippet": -1, "max-video-preview": -1 },
  };
}
