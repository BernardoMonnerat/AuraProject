import type { MetadataRoute } from "next";
import { siteUrl } from "@/lib/seo";

export default function sitemap(): MetadataRoute.Sitemap {
  const b = siteUrl();
  const atualizado = new Date("2026-12-10");
  const idiomas = { languages: { "pt-BR": `${b}/`, en: `${b}/en` } };
  return [
    { url: `${b}/`, lastModified: atualizado, changeFrequency: "weekly", priority: 1, alternates: idiomas },
    { url: `${b}/en`, lastModified: atualizado, changeFrequency: "weekly", priority: 0.9, alternates: idiomas },
    { url: `${b}/termos`, lastModified: atualizado, changeFrequency: "yearly", priority: 0.2 },
    { url: `${b}/privacidade`, lastModified: atualizado, changeFrequency: "yearly", priority: 0.2 },
  ];
}
