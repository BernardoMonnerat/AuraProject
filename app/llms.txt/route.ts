import { EMPRESAS } from "@/lib/empresas-texto";
import { COPY } from "@/lib/landing-copy";
import { PACOTE_STUDIO } from "@/lib/studio";
import { STUDIO_TEXTO } from "@/lib/studio-texto";
import { CODE_SITE } from "@/lib/code-site-texto";
import { CREDITOS_PLANO, PACOTE, PACOTES_CODE, PRECOS, reais } from "@/lib/precos";
import { siteUrl } from "@/lib/seo";
import { converter, formatarMoeda } from "@/lib/moedas";
import { COMISSAO } from "@/lib/afiliados";
import { PAGINAS_COPY } from "@/lib/paginas-copy";
import { SEGMENTO_COPY } from "@/lib/segmentos";
import { SEGMENTOS, caminho } from "@/lib/rotas";

/**
 * /llms.txt: resumo do site em texto simples para assistentes de IA (padrão llmstxt.org).
 * Gerado do mesmo texto da página, então nunca fica desatualizado.
 */
export const dynamic = "force-static";
export const revalidate = 3600;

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
    `- Pro: ${reais(PRECOS.pro.mensal)} por mês, ou ${reais(PRECOS.pro.anualPorMes)} por mês no plano anual. Cerca de 400 mensagens por mês no Aura Auto e 1.300 no total, Aura Code e ${CREDITOS_PLANO.pro} créditos do Studio por mês.`,
    `- Business: ${reais(PRECOS.business.mensal)} por pessoa por mês, ou ${reais(PRECOS.business.anualPorMes)} no anual. Mais uso que o Pro, painel da equipe, Aura Code com servidor e ${CREDITOS_PLANO.business} créditos do Studio por pessoa, por mês.`,
    "- Pagamento com Pix ou cartão, dentro do site. Garantia de 7 dias.",
    `- Fora do Brasil, o preço aparece na moeda do idioma do site e o pagamento é no cartão (Stripe). Pro por mês: ${(["USD", "EUR", "MXN", "JPY", "CNY", "SAR"] as const).map((m) => formatarMoeda(converter(PRECOS.pro.mensal, m), m, "en")).join(", ")}.`,
    `- Programa de afiliados: ${COMISSAO.pct}% de cada pagamento do plano por até ${COMISSAO.meses} meses por cliente, por Pix (${b}/afiliados).`,
    "",
    "## Aura Code (sites e sistemas pela conversa)",
    "- Tela no estilo do VS Code em que, no lugar do editor, fica a conversa com a IA: a pessoa descreve o site ou sistema e a Aura escreve os arquivos (HTML, CSS e JavaScript), com prévia ao vivo, explorador de arquivos e histórico de versões.",
    "- Sistemas com dados: agendamentos, pedidos, cadastros e tarefas ficam guardados no Aura Dados, nos servidores da Aura.",
    "- Publica com um clique num endereço próprio e baixa o projeto em .zip. Usa a mesma cota de IA do plano.",
    `- Créditos só para o Aura Code, para quem cria muitos sites: ${PACOTES_CODE.map((p) => `${p.creditos} por ${reais(p.centavos)}`).join(", ")}. Valem em qualquer plano, inclusive o grátis, e não vencem.`,
    "",
    "## Aura Studio (vídeos e imagens com IA)",
    "- Gera vídeos a partir de texto ou de uma foto com Seedance 2.0 e 2.5 (ByteDance), Kling 3.0, Veo 3.1 (Google) e Hailuo 02. A Aura escolhe o modelo pelo pedido.",
    "- Cria e edita imagens com Nano Banana Pro e Nano Banana (Google): 2 créditos por imagem no Pro (3 em 4K), 1 no Nano Banana.",
    "- Funciona por créditos; cada vídeo mostra o custo antes de gerar e os créditos voltam se o vídeo falhar.",
    `- Os créditos vêm nos planos Pro (${CREDITOS_PLANO.pro} por mês) e Business (${CREDITOS_PLANO.business} por pessoa, por mês). Pacote avulso: ${reais(PACOTE_STUDIO.centavos)} por ${PACOTE_STUDIO.creditos} créditos que não vencem.`,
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
    `- [Aura para Empresas](${b}${caminho({ pagina: "empresas" }, "pt")}): ${EMPRESAS.pt.meta.description}`,
    `- [Aura Code](${b}${caminho({ pagina: "code" }, "pt")}): ${CODE_SITE.pt.meta.description}`,
    `- [Aura in English](${b}/en): ${e.meta.description}`,
    `- [Termos de uso](${b}/termos)`,
    `- [Política de privacidade](${b}/privacidade)`,
    "",
  ];
  return new Response(linhas.join("\n"), {
    headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "public, max-age=3600" },
  });
}
