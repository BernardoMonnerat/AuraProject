import type { MetadataRoute } from "next";
import { siteUrl } from "@/lib/seo";
import { TODAS, caminho } from "@/lib/rotas";
import { idioma } from "@/lib/idiomas";
import { idiomasProntos } from "@/lib/i18n";

/** Mapa do site: todas as páginas em cada idioma já traduzido, cada uma apontando para as suas traduções. */
export default function sitemap(): MetadataRoute.Sitemap {
  const b = siteUrl();
  const atualizado = new Date("2026-12-10");
  const url = (c: string) => `${b}${c === "/" ? "/" : c}`;
  const prontos = idiomasProntos();
  const paginas = TODAS.flatMap((onde) => {
    const languages: Record<string, string> = Object.fromEntries(prontos.map((c) => [idioma(c).tag, url(caminho(onde, c))]));
    const home = "pagina" in onde && onde.pagina === "home";
    return prontos.map((lang) => ({
      url: url(caminho(onde, lang)),
      lastModified: atualizado,
      changeFrequency: "weekly" as const,
      priority: home ? (lang === "pt" ? 1 : 0.9) : lang === "pt" ? 0.8 : 0.7,
      alternates: { languages },
    }));
  });
  return [
    ...paginas,
    { url: `${b}/termos`, lastModified: atualizado, changeFrequency: "yearly", priority: 0.2 },
    { url: `${b}/privacidade`, lastModified: atualizado, changeFrequency: "yearly", priority: 0.2 },
  ];
}
