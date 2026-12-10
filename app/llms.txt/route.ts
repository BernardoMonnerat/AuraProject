import { COPY } from "@/lib/landing-copy";
import { COMBO_STUDIO, PACOTE_STUDIO, PLANOS_STUDIO } from "@/lib/studio";
import { STUDIO_TEXTO } from "@/lib/studio-texto";
import { PACOTE, PRECOS, reais } from "@/lib/precos";
import { siteUrl } from "@/lib/seo";
import { PAGINAS_COPY } from "@/lib/paginas-copy";
import { SEGMENTO_COPY } from "@/lib/segmentos";
import { SEGMENTOS, caminho } from "@/lib/rotas";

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
    "## Recursos",
    "- Chat aberto em /app: dá para usar sem conta (15 perguntas por dia, só IAs rápidas, nada fica salvo).",
    "- Envio de arquivos: PDF, Word, Excel, CSV e texto.",
    "- Busca na internet com fontes citadas (3 por dia no Grátis, 40 no Pro, 80 no Business).",
    "- Comparar até 3 IAs, síntese e alerta de divergência (aponta onde as IAs discordam).",
    "- Modelos prontos por profissão.",
    "- Aura no WhatsApp, com os limites do plano.",
    "- Business: painel da equipe com convites e uso por pessoa.",
    `- Pacote extra avulso: ${reais(PACOTE.centavos)} por mais ${PACOTE.mensagensTop} mensagens com as IAs top no mês.`,
    "",
    "## Planos (em reais)",
    `- Grátis: R$ 0, 30 mensagens por dia com as IAs rápidas.`,
    `- Pro: ${reais(PRECOS.pro.mensal)} por mês, ou ${reais(PRECOS.pro.anualPorMes)} por mês no plano anual. Cerca de 500 mensagens por mês com as IAs top e 800 no total.`,
    `- Business: ${reais(PRECOS.business.mensal)} por pessoa por mês, ou ${reais(PRECOS.business.anualPorMes)} no anual. O dobro do uso do Pro.`,
    "- Pagamento com Pix ou cartão, dentro do site. Garantia de 7 dias.",
    "",
    "## Aura Studio (vídeos com IA)",
    "- Gera vídeos a partir de texto ou de uma foto com Seedance 2.0 e 2.5 (ByteDance), Kling 3.0, Veo 3.1 (Google) e Hailuo 02. A Aura escolhe o modelo pelo pedido.",
    "- Funciona por créditos; cada vídeo mostra o custo antes de gerar e os créditos voltam se o vídeo falhar.",
    ...PLANOS_STUDIO.map((p) => `- ${p.nome}: ${reais(p.centavos)} por mês, ${p.creditos} créditos.`),
    `- Pacote avulso: ${reais(PACOTE_STUDIO.centavos)} por ${PACOTE_STUDIO.creditos} créditos. Os planos do Studio são separados dos planos de chat.`,
    `- Plano anual: paga 10 meses e usa 12. Combinado ${COMBO_STUDIO.nome}: ${reais(COMBO_STUDIO.centavos)} por mês.`,
    ...STUDIO_TEXTO.pt.site.recursos.map(([t, d]) => `- ${t}: ${d}`),
    "",
    "## Perguntas frequentes",
    ...t.faq.items.flatMap((f) => [`### ${f.q}`, f.a, ""]),
    "## Para quem é",
    ...SEGMENTOS.map((id) => `- [${SEGMENTO_COPY.pt[id].menu}](${b}${caminho({ segmento: id }, "pt")}): ${SEGMENTO_COPY.pt[id].meta.description}`),
    "",
    "## Páginas",
    `- [Aura em português](${b}/): página principal`,
    `- [Como funciona](${b}${caminho({ pagina: "como" }, "pt")}): ${PAGINAS_COPY.pt.como.meta.description}`,
    `- [Preços](${b}${caminho({ pagina: "precos" }, "pt")}): ${PAGINAS_COPY.pt.precos.meta.description}`,
    `- [Comparar](${b}${caminho({ pagina: "comparar" }, "pt")}): ${PAGINAS_COPY.pt.comparar.meta.description}`,
    `- [Aura Studio](${b}${caminho({ pagina: "studio" }, "pt")}): ${STUDIO_TEXTO.pt.site.meta.description}`,
    `- [Aura in English](${b}/en): ${e.meta.description}`,
    `- [Termos de uso](${b}/termos)`,
    `- [Política de privacidade](${b}/privacidade)`,
    "",
  ];
  return new Response(linhas.join("\n"), {
    headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "public, max-age=3600" },
  });
}
