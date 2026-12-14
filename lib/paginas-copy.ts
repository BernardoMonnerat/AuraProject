/**
 * Texto das páginas internas (Como funciona, Preços, Comparar), do menu e das seções novas da página inicial.
 * O texto da página inicial e dos planos continua em lib/landing-copy.ts; o das landing pages em lib/segmentos.ts.
 */
import type { Lang } from "./idiomas";
import { traduzir } from "./i18n";

const pt = {
  pular: "Pular para o conteúdo",
  nav: {
    produto: "Como funciona",
    paraQuem: "Para quem",
    precos: "Preços",
    comparar: "Comparar",
    studio: "Studio",
    verTodos: "Ver como cada perfil usa",
  },
  migalha: { inicio: "Início" },
  paraQuem: {
    kicker: "Para quem é",
    titulo: "Feita para quem vive de IA",
    sub: "Cada perfil usa a Aura de um jeito. Veja exemplos reais de pedidos e da IA que ela escolheria para cada um.",
    ver: "Ver página",
  },
  globo: {
    kicker: "Exemplos de uso",
    titulo: "Uma pergunta, a IA certa",
    legenda: "Exemplos ilustrativos de pedidos e da IA que a Aura escolheria, em várias cidades do Brasil.",
    anterior: "Exemplo anterior",
    proximo: "Próximo exemplo",
    pino: "Ver o exemplo de",
  },
  segmento: {
    voltar: "Para quem é",
    cta: "Começar grátis",
    assinar: { pro: "Assinar o Pro", business: "Assinar o Business" },
    escolheu: "A Aura escolheria",
    porque: "Motivo",
    resultado: "Você recebe",
    planoTitulo: "O plano certo para você",
    faqTitulo: "Perguntas de quem é como você",
    outros: "Outros perfis",
    heliceLegenda: "Seis famílias de IA trabalhando em volta do seu pedido",
  },
  chat: {
    titulo: "Pergunte qualquer coisa",
    sub: "Teste agora, sem cadastro. Veja qual IA a Aura escolhe e por quê.",
    placeholder: "Escreva sua pergunta…",
    enviar: "Enviar pergunta",
    sugestoes: [
      "Escreva uma legenda para o lançamento de um café",
      "Explique juros compostos com um exemplo",
      "Corrija esta função: const soma = (a, b) => a - b",
      "Quanto custa a Aura?",
    ],
    passos: ["Lendo seu pedido", "Escolhendo a melhor IA", "Usando"],
    raioX: "Raio-X",
    idealPro: "No plano Pro, responderia",
    respondeuAgora: "Na demonstração respondeu a versão rápida",
    fonteFaq: "Resposta da central de dúvidas",
    restante1: "1 pergunta grátis restante",
    restantesN: "{n} perguntas grátis restantes",
    limite: "Você usou as perguntas desta prévia. Continue no chat completo da Aura: sem conta você tem 15 perguntas por dia, e com a conta grátis, 30.",
    continuar: "Abrir o chat completo",
    erro: "Não consegui responder agora. Tente de novo em instantes.",
    criarConta: "Criar conta grátis",
    verPlanos: "Ver planos",
    abrir: "Conversar com a Aura",
    fechar: "Fechar conversa",
    nova: "Nova conversa",
    aviso: "A Aura pode errar. Não envie dados pessoais nesta demonstração.",
    voce: "Você",
  },
  como: {
    meta: {
      title: "Como a Aura funciona: roteamento entre IAs, Raio-X e comparação | Aura",
      description:
        "Entenda como a Aura escolhe entre GPT, Claude, Gemini, Grok, Llama e Mistral a cada mensagem, mostra o Raio-X de cada resposta, compara IAs e controla o custo.",
    },
    kicker: "Como funciona",
    titulo: "Por dentro da Aura",
    sub: "Você escreve como sempre. Por trás, a Aura decide qual IA responde, mostra o porquê e cuida para o custo não fugir do controle.",
    painel: {
      kicker: "Seu painel",
      titulo: "Tudo transparente, até o centavo",
      sub: "Exemplo do resumo de uso de um assinante Pro em um mês: quantas mensagens, quais IAs responderam e quanto ainda resta da cota.",
      aviso: "Dados de exemplo.",
      mensagens: "Mensagens no mês",
      cota: "Cota das IAs top usada",
      economia: "Economia vs. 3 assinaturas",
      porIa: "Quem respondeu",
      total: "respostas",
      tarefas: "Tipos de pedido",
      detalhe: "neste mês",
    },
  },
  precos: {
    meta: {
      title: "Preços da Aura: planos em reais com Pix, a partir de R$ 0 | Aura",
      description:
        "Planos da Aura: grátis para começar, Pro por R$ 79,90 por mês e Business por R$ 129,90 por pessoa. Todas as IAs em uma assinatura, em reais, no Pix ou cartão, com 7 dias de garantia.",
    },
    usoTitulo: "Quanto dá para usar",
    usoSub: "Cada plano tem uma cota de mensagens com as IAs top (GPT, Claude, Gemini Pro). Depois dela, a Aura continua respondendo com IAs rápidas até o limite do mês. Tudo renova no dia 1º.",
    usoColunas: ["", "Grátis", "Pro", "Business"],
    usoLinhas: [
      ["Mensagens com as IAs top", "—", "≈ 400 por mês", "≈ 650 por mês"],
      ["Mensagens no total", "30 por dia", "≈ 600 por mês", "≈ 1.000 por mês"],
      ["IAs rápidas (GPT mini, Haiku, Gemini Flash, Llama, Grok, Mistral)", "Sim", "Sim", "Sim"],
      ["Comparar até 3 IAs e síntese", "Sim", "Sim", "Sim"],
      ["Raio-X de cada resposta", "Sim", "Sim", "Sim"],
    ],
    usoNota: "Os números de mensagens são aproximados: perguntas muito longas contam mais, perguntas curtas contam menos.",
  },
  comparar: {
    meta: {
      title: "Aura vs. assinar ChatGPT, Claude e Gemini separados | Comparação",
      description:
        "Compare a Aura com assinar cada IA separadamente e com outros agregadores: preço em reais, Pix, escolha automática da IA, Raio-X e alerta de divergência.",
    },
    kicker: "Comparar",
    titulo: "Uma assinatura ou várias?",
    sub: "O que muda quando você troca várias assinaturas de IA em dólar por uma só, em reais, que escolhe a IA certa sozinha.",
  },
};

export type PaginasCopy = typeof pt;

const en: PaginasCopy = {
  pular: "Skip to content",
  nav: {
    produto: "How it works",
    paraQuem: "Who it's for",
    precos: "Pricing",
    comparar: "Compare",
    studio: "Studio",
    verTodos: "See how each profile uses it",
  },
  migalha: { inicio: "Home" },
  paraQuem: {
    kicker: "Who it's for",
    titulo: "Built for people who live on AI",
    sub: "Each profile uses Aura differently. See real example requests and the AI it would pick for each.",
    ver: "See page",
  },
  globo: {
    kicker: "Examples",
    titulo: "One question, the right AI",
    legenda: "Illustrative examples of requests and the AI Aura would pick, in cities across Brazil.",
    anterior: "Previous example",
    proximo: "Next example",
    pino: "Show the example from",
  },
  segmento: {
    voltar: "Who it's for",
    cta: "Start free",
    assinar: { pro: "Get Pro", business: "Get Business" },
    escolheu: "Aura would pick",
    porque: "Reason",
    resultado: "You get",
    planoTitulo: "The right plan for you",
    faqTitulo: "Questions from people like you",
    outros: "Other profiles",
    heliceLegenda: "Six AI families working around your request",
  },
  chat: {
    titulo: "Ask anything",
    sub: "Try it now, no sign-up. See which AI Aura picks and why.",
    placeholder: "Type your question…",
    enviar: "Send question",
    sugestoes: [
      "Write a caption for a coffee launch",
      "Explain compound interest with an example",
      "Fix this function: const sum = (a, b) => a - b",
      "How much is Aura?",
    ],
    passos: ["Reading your request", "Picking the best AI", "Using"],
    raioX: "X-ray",
    idealPro: "On Pro, it would be answered by",
    respondeuAgora: "In the demo, the fast version answered",
    fonteFaq: "Answer from our help center",
    restante1: "1 free question left",
    restantesN: "{n} free questions left",
    limite: "You've used this preview's questions. Keep going in Aura's full chat: 15 questions a day without an account, 30 with a free account.",
    continuar: "Open the full chat",
    erro: "I couldn't answer right now. Try again in a moment.",
    criarConta: "Create free account",
    verPlanos: "See plans",
    abrir: "Chat with Aura",
    fechar: "Close chat",
    nova: "New chat",
    aviso: "Aura can make mistakes. Don't share personal data in this demo.",
    voce: "You",
  },
  como: {
    meta: {
      title: "How Aura works: routing between AIs, X-ray and comparison | Aura",
      description:
        "See how Aura picks between GPT, Claude, Gemini, Grok, Llama and Mistral for every message, shows an X-ray of each answer, compares AIs and keeps cost under control.",
    },
    kicker: "How it works",
    titulo: "Inside Aura",
    sub: "You write as usual. Behind the scenes, Aura decides which AI answers, shows why, and keeps cost under control.",
    painel: {
      kicker: "Your dashboard",
      titulo: "Fully transparent, down to the cent",
      sub: "Example of a Pro subscriber's monthly usage summary: how many messages, which AIs answered and how much allowance is left.",
      aviso: "Sample data.",
      mensagens: "Messages this month",
      cota: "Top-model allowance used",
      economia: "Saved vs. 3 subscriptions",
      porIa: "Who answered",
      total: "answers",
      tarefas: "Request types",
      detalhe: "this month",
    },
  },
  precos: {
    meta: {
      title: "Aura pricing: plans in reais with Pix, from R$ 0 | Aura",
      description:
        "Aura plans: free to start, Pro at R$ 79.90 a month and Business at R$ 129.90 per person. Every AI in one subscription, in reais, by Pix or card, with a 7-day guarantee.",
    },
    usoTitulo: "How much you can use",
    usoSub: "Each plan includes an allowance of top-model messages (GPT, Claude, Gemini Pro). After it, Aura keeps answering with fast models up to the monthly limit. Everything renews on the 1st.",
    usoColunas: ["", "Free", "Pro", "Business"],
    usoLinhas: [
      ["Top-model messages", "—", "≈ 400 a month", "≈ 650 a month"],
      ["Total messages", "30 a day", "≈ 600 a month", "≈ 1,000 a month"],
      ["Fast models (GPT mini, Haiku, Gemini Flash, Llama, Grok, Mistral)", "Yes", "Yes", "Yes"],
      ["Compare up to 3 AIs and synthesis", "Yes", "Yes", "Yes"],
      ["X-ray on every answer", "Yes", "Yes", "Yes"],
    ],
    usoNota: "Message counts are approximate: very long requests count more, short ones count less.",
  },
  comparar: {
    meta: {
      title: "Aura vs. paying for ChatGPT, Claude and Gemini separately | Comparison",
      description:
        "Compare Aura with subscribing to each AI separately and with other aggregators: price in reais, Pix, automatic model choice, X-ray and disagreement alert.",
    },
    kicker: "Compare",
    titulo: "One subscription or several?",
    sub: "What changes when you swap several dollar AI subscriptions for one in reais that picks the right AI by itself.",
  },
};

export const PAGINAS_COPY: Record<Lang, PaginasCopy> = traduzir("paginas", { pt, en });
