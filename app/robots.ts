import type { MetadataRoute } from "next";
import { siteUrl } from "@/lib/seo";

/**
 * Libera o site público para buscadores e para os robôs de IA (GEO: para a Aura aparecer nas
 * respostas do ChatGPT, Claude, Perplexity, Gemini e afins). A área logada e a API ficam fechadas.
 */
const ROBOS_DE_IA = [
  "GPTBot",
  "OAI-SearchBot",
  "ChatGPT-User",
  "ClaudeBot",
  "Claude-SearchBot",
  "Claude-User",
  "PerplexityBot",
  "Perplexity-User",
  "Google-Extended",
  "Applebot-Extended",
  "Bingbot",
  "CCBot",
];

export default function robots(): MetadataRoute.Robots {
  const fechado = ["/app", "/api/", "/auth/", "/franquia/"];
  return {
    rules: [
      { userAgent: "*", allow: "/", disallow: fechado },
      { userAgent: ROBOS_DE_IA, allow: "/", disallow: fechado },
    ],
    sitemap: `${siteUrl()}/sitemap.xml`,
    host: siteUrl(),
  };
}
