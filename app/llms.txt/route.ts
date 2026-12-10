import { COPY } from "@/lib/landing-copy";
import { PRECOS, reais } from "@/lib/precos";
import { siteUrl } from "@/lib/seo";

/**
 * /llms.txt: resumo do site em texto simples para assistentes de IA (padrão llmstxt.org).
 * Gerado do mesmo texto da página, então nunca fica desatualizado.
 */
export const dynamic = "force-static";

export function GET() {
  const t = COPY.pt;
  const e = COPY.en;
  const b = siteUrl();
  const linhas = [
    "# Aura",
    "",
    `> ${t.what.answer}`,
    "",
    "## Diferenciais",
    ...t.diff.cards.map((c) => `- ${c.title}: ${c.body}`),
    "",
    "## Planos (em reais)",
    `- Grátis: R$ 0, mensagens limitadas por dia.`,
    `- Pro: ${reais(PRECOS.pro.mensal)} por mês, ou ${reais(PRECOS.pro.anualPorMes)} por mês no plano anual.`,
    `- Business: ${reais(PRECOS.business.mensal)} por pessoa por mês.`,
    "- Pagamento com Pix ou cartão, dentro do site. Garantia de 7 dias.",
    "",
    "## Perguntas frequentes",
    ...t.faq.items.flatMap((f) => [`### ${f.q}`, f.a, ""]),
    "## Páginas",
    `- [Aura em português](${b}/): página principal`,
    `- [Aura in English](${b}/en): ${e.meta.description}`,
    `- [Termos de uso](${b}/termos)`,
    `- [Política de privacidade](${b}/privacidade)`,
    "",
  ];
  return new Response(linhas.join("\n"), {
    headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "public, max-age=3600" },
  });
}
