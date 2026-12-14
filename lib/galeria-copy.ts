import type { Lang } from "./idiomas";
import { traduzir } from "./i18n";

/** Textos da seção "Por dentro da Aura" (components/landing/Galeria.tsx). As artes com texto em inglês (2327 e 2328) ficam fora do português. */
export type Passo = { arte: string; titulo: string; texto: string };

const PASSOS: { pt: Passo[]; en: Passo[] } = {
  pt: [
    { arte: "post-2322", titulo: "Entende a sua tarefa", texto: "Lê o pedido e percebe o que ele exige: texto, código, contas, pesquisa ou um documento longo." },
    { arte: "post-2323", titulo: "Analisa as IAs disponíveis", texto: "GPT, Claude, Gemini, Grok, Llama e Mistral. Cada uma é melhor em um tipo de trabalho." },
    { arte: "post-2324", titulo: "Escolhe a mais adequada", texto: "A que tem mais chance de acertar aquele pedido, pelo menor custo." },
    { arte: "post-2325", titulo: "Devolve a resposta para você", texto: "Dentro da Aura, com o Raio-X: qual IA respondeu, por que foi escolhida e quanto tempo levou." },
    { arte: "post-2326", titulo: "Você só pergunta", texto: "Não precisa saber qual IA usar. E, se quiser, escolhe uma na mão a qualquer momento." },
  ],
  en: [
    { arte: "post-2322", titulo: "Understands your task", texto: "Reads the request and works out what it needs: writing, code, math, research or a long document." },
    { arte: "post-2323", titulo: "Reviews the available AIs", texto: "GPT, Claude, Gemini, Grok, Llama and Mistral. Each one is best at a different kind of work." },
    { arte: "post-2327", titulo: "Picks the best fit", texto: "The one most likely to get that request right, at the lowest cost." },
    { arte: "post-2325", titulo: "Brings the answer back to you", texto: "Inside Aura, with X-ray: which AI answered, why it was chosen and how long it took." },
    { arte: "post-2326", titulo: "You just ask", texto: "No need to know which AI to use. And you can still pick one yourself whenever you want." },
  ],
};

const TEXTO = {
  pt: {
    rotulo: "Por dentro da Aura",
    titulo: "O que acontece entre a sua pergunta e a resposta",
    sub: "Em poucos segundos, a Aura faz por você o trabalho de escolher a IA certa.",
    passo: "Passo",
    antesRotulo: "Sem a Aura",
    antesTitulo: "Uma IA para cada tarefa. E você no meio.",
    antesTexto: "Uma assinatura para cada uma, várias abas abertas e, no fim, a dúvida de qual resposta usar.",
    antesArtes: ["post-2342", "post-2343", "post-2344"],
    antesAlt: ["GPT para uma tarefa", "Claude para outra", "Gemini para outra"],
    depoisRotulo: "Com a Aura",
    depoisTitulo: "Uma IA. Múltiplas mentes.",
    depoisTexto: "Uma conversa e uma assinatura em reais. A Aura escolhe a mente certa e, quando você quiser, compara as respostas lado a lado.",
    depoisArte: "post-2347",
    depoisAlt: "Uma IA. Múltiplas mentes: GPT, Claude, Gemini, Grok, Llama e Mistral ligados à Aura",
    cta: "Pergunte uma vez",
  },
  en: {
    rotulo: "Inside Aura",
    titulo: "What happens between your question and the answer",
    sub: "In a few seconds, Aura does the work of picking the right AI for you.",
    passo: "Step",
    antesRotulo: "Without Aura",
    antesTitulo: "One AI per task. And you stuck in the middle.",
    antesTexto: "A subscription for each one, a pile of open tabs and, in the end, the doubt about which answer to trust.",
    antesArtes: ["post-2342", "post-2343", "post-2344"],
    antesAlt: ["GPT for one task", "Claude for another", "Gemini for another"],
    depoisRotulo: "With Aura",
    depoisTitulo: "One AI. Multiple minds.",
    depoisTexto: "One conversation, one subscription. Aura picks the right mind and, whenever you want, compares the answers side by side.",
    depoisArte: "post-2328",
    depoisAlt: "The right mind for the right task",
    cta: "Ask once",
  },
};

export type TextoGaleria = (typeof TEXTO)["pt"] & { passos: Passo[] };
export const GALERIA: Record<Lang, TextoGaleria> = traduzir("galeria", {
  pt: { ...TEXTO.pt, passos: PASSOS.pt },
  en: { ...TEXTO.en, passos: PASSOS.en },
});
