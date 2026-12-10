import type { MetadataRoute } from "next";
import { siteUrl } from "@/lib/seo";
import { TODAS, caminho } from "@/lib/rotas";

/** Mapa do site: todas as páginas nos dois idiomas, cada uma apontando para a sua tradução. */
export default function sitemap(): MetadataRoute.Sitemap {
  const b = siteUrl();
  const atualizado = new Date("2026-12-10");
  const url = (c: string) => `${b}${c === "/" ? "/" : c}`;
  const paginas = TODAS.flatMap((onde) => {
    const idiomas = { languages: { "pt-BR": url(caminho(onde, "pt")), en: url(caminho(onde, "en")) } };
    const home = "pagina" in onde && onde.pagina === "home";
    return (["pt", "en"] as const).map((lang) => ({
      url: url(caminho(onde, lang)),
      lastModified: atualizado,
      changeFrequency: "weekly" as const,
      priority: home ? (lang === "pt" ? 1 : 0.9) : lang === "pt" ? 0.8 : 0.7,
      alternates: idiomas,
    }));
  });
  return [
    ...paginas,
    { url: `${b}/termos`, lastModified: atualizado, changeFrequency: "yearly", priority: 0.2 },
    { url: `${b}/privacidade`, lastModified: atualizado, changeFrequency: "yearly", priority: 0.2 },
  ];
}
