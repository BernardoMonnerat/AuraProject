/**
 * Texto das landing pages por tipo de cliente (/para/<segmento> e /en/for/<segment>).
 * Escolhidos pelo potencial de compra: usam IA todo dia, já pagam por uma ou mais assinaturas
 * e ganham com a escolha automática da IA, o Comparar e o alerta de divergência.
 * Regra: só prometer o que o app faz hoje. Números de uso vêm de lib/plans.ts (scripts/precificacao.mjs).
 */
import type { Lang } from "./idiomas";
import { traduzir } from "./i18n";
import type { SegmentoId } from "./rotas";

export interface Segmento {
  menu: string;
  menuDesc: string;
  meta: { title: string; description: string; keywords: string[] };
  hero: { badge: string; titulo: [string, string]; sub: string; plano: "pro" | "business" };
  dores: { titulo: string; itens: { titulo: string; texto: string }[] };
  casos: { titulo: string; sub: string; itens: { pedido: string; ia: string; motivo: string; resultado: string }[] };
  provas: { valor: string; rotulo: string }[];
  cuidado?: string;
  faq: { q: string; a: string }[];
  final: { titulo: string; texto: string };
}

const pt: Record<SegmentoId, Segmento> = {
  advogados: {
    menu: "Advogados",
    menuDesc: "Contratos, peças e processos longos",
    meta: {
      title: "IA para advogados: contratos, peças e processos com a IA certa | Aura",
      description:
        "A Aura junta GPT, Claude e Gemini em uma assinatura para advogados. Revise contratos, resuma processos longos e compare respostas de IAs diferentes antes de decidir. Pix, em reais.",
      keywords: ["IA para advogados", "inteligência artificial jurídica", "revisar contrato com IA", "resumir processo com IA", "ChatGPT para advogados"],
    },
    hero: {
      badge: "Para advocacia",
      titulo: ["Três IAs revisando", "o mesmo contrato."],
      sub: "Na advocacia, uma resposta errada custa caro. A Aura escolhe a melhor IA para cada tarefa jurídica, compara a opinião de até três delas e avisa quando discordam, para você saber onde olhar com mais cuidado.",
      plano: "pro",
    },
    dores: {
      titulo: "O que trava o uso de IA no escritório",
      itens: [
        { titulo: "Qual IA confiar?", texto: "Cada uma acerta numa coisa. Você não tem tempo de testar todas a cada pedido." },
        { titulo: "Documentos enormes", texto: "Processos e contratos longos estouram o limite de muitas IAs ou saem resumidos pela metade." },
        { titulo: "Várias assinaturas em dólar", texto: "ChatGPT, Claude, Gemini: cada um com cartão internacional, IOF e fatura separada." },
      ],
    },
    casos: {
      titulo: "Como a Aura trabalha num dia de escritório",
      sub: "Exemplos de pedidos e da IA que a Aura escolheria para cada um.",
      itens: [
        { pedido: "Revise este contrato de prestação de serviços e aponte cláusulas desfavoráveis ao meu cliente.", ia: "Claude", motivo: "Leitura longa e cuidadosa", resultado: "Lista das cláusulas de risco com o trecho citado e o porquê." },
        { pedido: "Resuma este processo de 180 páginas: partes, pedidos, decisões e prazos.", ia: "Gemini", motivo: "Documento muito longo", resultado: "Linha do tempo do processo em uma página." },
        { pedido: "Organize os argumentos desta contestação do mais forte ao mais fraco.", ia: "GPT", motivo: "Raciocínio e estrutura", resultado: "Roteiro da peça, pronto para você escrever." },
      ],
    },
    provas: [
      { valor: "3", rotulo: "IAs comparadas lado a lado no mesmo pedido" },
      { valor: "1", rotulo: "assinatura em reais, no Pix ou cartão" },
      { valor: "7 dias", rotulo: "para pedir o dinheiro de volta" },
    ],
    cuidado:
      "A Aura ajuda a ler, organizar e escrever, mas não substitui o advogado. Confira sempre leis, súmulas e jurisprudência citadas: IAs podem errar, e é por isso que a Aura mostra quando elas discordam.",
    faq: [
      { q: "Posso usar a Aura para escrever peças?", a: "Sim, para rascunhar, revisar e organizar argumentos. A revisão final e a responsabilidade são sempre do advogado. Confira toda citação de lei ou jurisprudência." },
      { q: "A Aura lê PDFs de processos?", a: "Você pode colar o texto do documento na conversa. Para textos muito longos, a Aura escolhe uma IA com memória grande, como o Gemini." },
      { q: "Quanto custa?", a: "O plano Pro custa R$ 109,90 por mês (R$ 99,90 no anual) e inclui cerca de 400 mensagens por mês no Aura Auto. Dá para começar grátis." },
      { q: "Meus documentos ficam guardados?", a: "As conversas ficam na sua conta, e você pode apagar quando quiser. Evite colar dados pessoais sensíveis de clientes que não sejam necessários para o pedido." },
    ],
    final: { titulo: "Teste no próximo contrato que chegar.", texto: "Comece grátis. Assine quando sentir a diferença." },
  },

  marketing: {
    menu: "Marketing e agências",
    menuDesc: "Textos, roteiros e campanhas",
    meta: {
      title: "IA para marketing e agências: textos, roteiros e campanhas | Aura",
      description:
        "Gere três versões de cada texto com IAs diferentes e fique com a melhor. A Aura junta GPT, Claude, Gemini, Grok, Llama e Mistral em uma assinatura para quem trabalha com marketing. Pix, em reais.",
      keywords: ["IA para marketing", "IA para social media", "IA para agência", "gerar legenda com IA", "roteiro de reels com IA"],
    },
    hero: {
      badge: "Para marketing, social media e agências",
      titulo: ["Três redatores.", "Um clique."],
      sub: "Peça uma legenda, um roteiro ou um anúncio e receba versões de IAs diferentes lado a lado. Fique com a melhor ou peça para a Aura juntar o melhor de cada uma.",
      plano: "pro",
    },
    dores: {
      titulo: "Por que a IA de sempre cansa",
      itens: [
        { titulo: "Texto com cara de IA", texto: "Usar sempre o mesmo modelo deixa tudo parecido. O público percebe." },
        { titulo: "Uma ideia só", texto: "Você pede, recebe uma resposta, e precisa pedir de novo para ter opções." },
        { titulo: "Ferramenta para cada coisa", texto: "Uma IA para texto, outra para análise, outra para pesquisa. E uma fatura para cada." },
      ],
    },
    casos: {
      titulo: "Do briefing ao post",
      sub: "Exemplos de pedidos e da IA que a Aura escolheria para cada um.",
      itens: [
        { pedido: "Escreva 3 legendas para o lançamento de um café especial, tom descontraído.", ia: "Claude", motivo: "Escrita criativa e natural", resultado: "Três legendas com chamadas diferentes para testar." },
        { pedido: "Roteiro de Reels de 30 segundos com gancho nos 2 primeiros segundos.", ia: "GPT", motivo: "Estrutura e ritmo", resultado: "Roteiro cena a cena com texto na tela." },
        { pedido: "Analise estes resultados de campanha e diga onde cortar verba.", ia: "Gemini", motivo: "Muitos dados de uma vez", resultado: "Os 3 cortes com maior impacto, explicados." },
      ],
    },
    provas: [
      { valor: "6", rotulo: "famílias de IA para variar o estilo" },
      { valor: "3", rotulo: "versões lado a lado no modo Comparar" },
      { valor: "R$ 109,90", rotulo: "por mês, menos que uma assinatura gringa" },
    ],
    faq: [
      { q: "Serve para agência com várias pessoas?", a: "Sim. No plano Business cada pessoa tem o próprio acesso e mais uso que o Pro." },
      { q: "A Aura gera imagens e vídeos?", a: "Sim. No Studio, com os créditos que vêm todo mês no plano, você cria imagens e vídeos curtos para as redes. No chat, a Aura cuida dos textos: ideias, legendas, roteiros, anúncios, análises e e-mails." },
      { q: "Como evito texto com cara de IA?", a: "Use o modo Comparar: três IAs diferentes escrevem o mesmo pedido, e você escolhe ou mistura o melhor de cada uma." },
      { q: "Quanto custa?", a: "O plano Pro custa R$ 109,90 por mês (R$ 99,90 no anual). O Business custa R$ 169,90 por pessoa. Dá para começar grátis." },
    ],
    final: { titulo: "Seu próximo post merece mais de uma opinião.", texto: "Comece grátis. Sem cartão." },
  },

  programadores: {
    menu: "Programadores",
    menuDesc: "Código, revisão e arquitetura",
    meta: {
      title: "IA para programadores: Claude, GPT e Gemini em um só lugar | Aura",
      description:
        "A Aura escolhe a melhor IA para cada tarefa de código: Claude para escrever, Gemini para arquivos grandes, modelos rápidos para dúvidas simples. Compare soluções lado a lado. Pix, em reais.",
      keywords: ["IA para programar", "Claude para código", "comparar IAs de código", "IA para programadores", "revisão de código com IA"],
    },
    hero: {
      badge: "Para quem programa",
      titulo: ["O melhor modelo", "para cada commit."],
      sub: "Claude para escrever código, Gemini para ler arquivos enormes, GPT para pensar a arquitetura, um modelo rápido para a dúvida boba. A Aura escolhe, mostra qual escolheu e por quê.",
      plano: "pro",
    },
    dores: {
      titulo: "O dia a dia com uma IA só",
      itens: [
        { titulo: "Cada modelo brilha numa coisa", texto: "O melhor em código nem sempre é o melhor para explicar ou para ler um arquivo de 3 mil linhas." },
        { titulo: "Trocar de aba o dia todo", texto: "Copiar a pergunta de um chat para outro para conferir a resposta." },
        { titulo: "Assinaturas somando", texto: "Duas ou três IAs pagas em dólar para ter a melhor em cada tarefa." },
      ],
    },
    casos: {
      titulo: "Uma tarde de código",
      sub: "Exemplos de pedidos e da IA que a Aura escolheria para cada um.",
      itens: [
        { pedido: "Refatore este componente React para separar a lógica de dados da tela.", ia: "Claude", motivo: "Forte em código", resultado: "Hook novo, componente limpo e o porquê de cada mudança." },
        { pedido: "Leia este arquivo de log de 4 mil linhas e encontre a causa do erro.", ia: "Gemini", motivo: "Contexto muito longo", resultado: "A linha do problema e a sequência que levou a ele." },
        { pedido: "Qual a diferença entre useMemo e useCallback?", ia: "Grok 4.7", motivo: "Pergunta rápida, custo baixo", resultado: "Resposta curta em segundos." },
      ],
    },
    provas: [
      { valor: "Raio-X", rotulo: "mostra a IA, o motivo, o tempo e o custo de cada resposta" },
      { valor: "3", rotulo: "soluções comparadas lado a lado" },
      { valor: "1", rotulo: "assinatura no lugar de várias" },
    ],
    faq: [
      { q: "Posso escolher o modelo na mão?", a: "Sim. O Aura Auto escolhe por você, mas você pode fixar um modelo específico quando quiser." },
      { q: "Tem integração com o editor de código?", a: "Ainda não. Hoje a Aura funciona no navegador e no WhatsApp, com conversa, envio de arquivos (inclusive código e logs), comparação e síntese." },
      { q: "Quantas mensagens tenho?", a: "No Pro, cerca de 400 por mês no Aura Auto e 1.300 no total, contando as IAs rápidas. Arquivos grandes e escolher sempre as IAs top gastam mais. No Business, cerca de 650 e 2.000." },
      { q: "Quanto custa?", a: "O plano Pro custa R$ 109,90 por mês (R$ 99,90 no anual). Dá para começar grátis." },
    ],
    final: { titulo: "Pare de copiar a mesma pergunta em três abas.", texto: "Comece grátis. Sem cartão." },
  },

  estudantes: {
    menu: "Estudantes e concurseiros",
    menuDesc: "Resumos, redação e plano de estudos",
    meta: {
      title: "IA para estudantes e concurseiros: resumos, redação e estudos | Aura",
      description:
        "Resumos, explicações, correção de redação e plano de estudos com as melhores IAs do mundo em uma assinatura paga com Pix. A Aura escolhe a IA certa para cada matéria.",
      keywords: ["IA para estudar", "IA para concurso", "corrigir redação com IA", "resumo com IA", "ChatGPT para estudantes"],
    },
    hero: {
      badge: "Para estudantes e concurseiros",
      titulo: ["Um professor particular", "de cada matéria."],
      sub: "A Aura escolhe a melhor IA para explicar, resumir ou corrigir, e mostra quando duas IAs dão respostas diferentes, para você não decorar nada errado. Tudo no Pix, em reais.",
      plano: "pro",
    },
    dores: {
      titulo: "Estudar com IA tem pegadinha",
      itens: [
        { titulo: "Resposta errada com confiança", texto: "IA às vezes erra com a maior segurança. E você leva isso para a prova." },
        { titulo: "Cartão internacional", texto: "As melhores IAs cobram em dólar. Nem todo estudante tem cartão para isso." },
        { titulo: "Caro para o bolso", texto: "Uma assinatura de IA custa mais de R$ 100 por mês." },
      ],
    },
    casos: {
      titulo: "Uma semana de estudos",
      sub: "Exemplos de pedidos e da IA que a Aura escolheria para cada um.",
      itens: [
        { pedido: "Corrija minha redação no modelo do ENEM e dê a nota por competência.", ia: "Claude", motivo: "Leitura cuidadosa de texto", resultado: "Nota por competência e o que mudar em cada parágrafo." },
        { pedido: "Explique juros compostos como se eu nunca tivesse visto, com exemplo.", ia: "GPT", motivo: "Explicação passo a passo", resultado: "Explicação simples com conta resolvida." },
        { pedido: "Monte um plano de 8 semanas para o edital deste concurso.", ia: "Gemini", motivo: "Edital longo", resultado: "Cronograma semanal por matéria e peso." },
      ],
    },
    provas: [
      { valor: "R$ 3,33", rotulo: "por dia no plano Pro anual" },
      { valor: "Pix", rotulo: "sem cartão internacional, sem IOF" },
      { valor: "Grátis", rotulo: "para começar, sem cartão" },
    ],
    faq: [
      { q: "Preciso de cartão de crédito?", a: "Não. Você pode assinar com Pix, e o plano grátis nem pede forma de pagamento." },
      { q: "Serve para concurso e vestibular?", a: "Sim: resumos, explicações, questões comentadas, correção de redação e plano de estudos." },
      { q: "E se a IA errar?", a: "Pode acontecer com qualquer IA. Na Aura você compara a resposta de até três IAs e vê quando elas discordam, o sinal para conferir no material." },
      { q: "Quanto custa?", a: "Grátis para começar. O Pro custa R$ 109,90 por mês, ou R$ 99,90 por mês no anual (R$ 3,33 por dia)." },
    ],
    final: { titulo: "Estude com as melhores IAs do mundo. Pague no Pix.", texto: "Comece grátis hoje." },
  },

  empresas: {
    menu: "Empresas e equipes",
    menuDesc: "Uma assinatura para o time todo",
    meta: {
      title: "IA para empresas: as melhores IAs para toda a equipe | Aura Business",
      description:
        "Dê para a sua equipe GPT, Claude, Gemini, Grok, Llama e Mistral em uma assinatura por pessoa, em reais, no Pix ou cartão. A Aura escolhe a melhor IA para cada tarefa e mostra o custo de cada resposta.",
      keywords: ["IA para empresas", "IA para equipe", "assinatura de IA empresarial", "ChatGPT para empresas", "IA corporativa em reais"],
    },
    hero: {
      badge: "Aura Business",
      titulo: ["Toda a sua equipe", "com as melhores IAs."],
      sub: "Em vez de cada pessoa assinar uma IA diferente no cartão próprio, a empresa assina a Aura: todas as IAs, a melhor escolhida para cada tarefa, em reais e com custo transparente em cada resposta.",
      plano: "business",
    },
    dores: {
      titulo: "IA na empresa costuma virar bagunça",
      itens: [
        { titulo: "Cada um com uma IA", texto: "Um usa ChatGPT, outro Gemini, outro a versão grátis. Ninguém sabe o que funciona melhor." },
        { titulo: "Reembolso em dólar", texto: "Assinaturas no cartão pessoal, IOF e nota que não fecha." },
        { titulo: "Custo invisível", texto: "Ninguém sabe quanto cada resposta custa nem qual IA foi usada." },
      ],
    },
    casos: {
      titulo: "Um dia na empresa",
      sub: "Exemplos de pedidos e da IA que a Aura escolheria para cada um.",
      itens: [
        { pedido: "Responda este cliente insatisfeito com empatia e uma solução clara.", ia: "Claude", motivo: "Tom e escrita", resultado: "Resposta pronta para enviar." },
        { pedido: "Compare estas três propostas de fornecedores e recomende uma.", ia: "GPT", motivo: "Análise e decisão", resultado: "Tabela comparativa e recomendação justificada." },
        { pedido: "Resuma o relatório anual de 90 páginas em 10 pontos para a diretoria.", ia: "Gemini", motivo: "Documento longo", resultado: "Resumo executivo em uma página." },
      ],
    },
    provas: [
      { valor: "2×", rotulo: "o uso do Pro, por pessoa" },
      { valor: "R$", rotulo: "preço em reais, no Pix ou cartão" },
      { valor: "Raio-X", rotulo: "IA e custo visíveis em cada resposta" },
    ],
    faq: [
      { q: "Como funciona a cobrança por pessoa?", a: "Cada pessoa da equipe tem o próprio acesso no plano Business, por R$ 169,90 por mês (R$ 149,90 no anual), com mais uso que o Pro (cerca de 650 mensagens no Aura Auto por mês). O gestor escolhe quantos lugares quer, convida a equipe por link e acompanha o uso de cada pessoa no painel." },
      { q: "O uso de uma pessoa afeta a outra?", a: "Não. Cada pessoa tem a própria cota mensal." },
      { q: "Equipes grandes têm condição especial?", a: "Para mais de 10 pessoas, fale com a gente pelo e-mail do rodapé." },
      { q: "Que tarefas a equipe pode fazer?", a: "Atendimento, e-mails, propostas, análise de documentos e planilhas enviados (PDF, Word, Excel), resumos, código e pesquisa. A Aura escolhe a IA certa para cada uma." },
    ],
    final: { titulo: "Uma assinatura. Todas as IAs. A equipe inteira.", texto: "Assine o Business ou teste grátis primeiro." },
  },
};

const en: Record<SegmentoId, Segmento> = {
  advogados: {
    menu: "Lawyers",
    menuDesc: "Contracts, briefs and long case files",
    meta: {
      title: "AI for lawyers: contracts, briefs and case files with the right model | Aura",
      description:
        "Aura brings GPT, Claude and Gemini together in one subscription for lawyers. Review contracts, summarize long case files and compare answers from different AIs before you decide.",
      keywords: ["AI for lawyers", "legal AI", "contract review AI", "summarize case file AI", "ChatGPT for lawyers"],
    },
    hero: {
      badge: "For legal work",
      titulo: ["Three AIs reviewing", "the same contract."],
      sub: "In legal work, a wrong answer is expensive. Aura picks the best AI for each legal task, compares up to three of them and tells you when they disagree, so you know where to look twice.",
      plano: "pro",
    },
    dores: {
      titulo: "What holds AI back at the firm",
      itens: [
        { titulo: "Which AI to trust?", texto: "Each one is good at something different. You don't have time to test them all for every request." },
        { titulo: "Huge documents", texto: "Long case files and contracts exceed many models' limits or come back half summarized." },
        { titulo: "Several subscriptions", texto: "ChatGPT, Claude, Gemini: each with its own card and its own bill." },
      ],
    },
    casos: {
      titulo: "How Aura works through a day at the firm",
      sub: "Example requests and the AI Aura would pick for each.",
      itens: [
        { pedido: "Review this services agreement and flag clauses that hurt my client.", ia: "Claude", motivo: "Long, careful reading", resultado: "Risky clauses, quoted, with the reason." },
        { pedido: "Summarize this 180-page case file: parties, claims, rulings and deadlines.", ia: "Gemini", motivo: "Very long document", resultado: "A one-page case timeline." },
        { pedido: "Rank the arguments in this defense from strongest to weakest.", ia: "GPT", motivo: "Reasoning and structure", resultado: "An outline ready for you to write." },
      ],
    },
    provas: [
      { valor: "3", rotulo: "AIs compared side by side on the same request" },
      { valor: "1", rotulo: "subscription, paid by Pix or card" },
      { valor: "7 days", rotulo: "money-back guarantee" },
    ],
    cuidado:
      "Aura helps you read, organize and write, but it doesn't replace a lawyer. Always check cited statutes and case law: AIs make mistakes, which is why Aura shows you when they disagree.",
    faq: [
      { q: "Can I use Aura to draft briefs?", a: "Yes, to draft, review and organize arguments. Final review and responsibility always stay with the lawyer. Check every citation." },
      { q: "Can Aura read case files?", a: "Paste the document text into the chat. For very long texts Aura picks a model with a large memory, such as Gemini." },
      { q: "How much is it?", a: "Pro is R$ 109.90 a month (R$ 99.90 billed yearly) with about 400 Aura Auto messages a month. You can start free." },
      { q: "Are my documents stored?", a: "Conversations stay in your account and you can delete them anytime. Avoid pasting sensitive client data the request doesn't need." },
    ],
    final: { titulo: "Try it on the next contract that lands on your desk.", texto: "Start free. Upgrade when you feel the difference." },
  },
  marketing: {
    menu: "Marketing and agencies",
    menuDesc: "Copy, scripts and campaigns",
    meta: {
      title: "AI for marketing and agencies: copy, scripts and campaigns | Aura",
      description:
        "Get three versions of every piece of copy from different AIs and keep the best. Aura brings GPT, Claude, Gemini, Grok, Llama and Mistral together in one subscription for marketers.",
      keywords: ["AI for marketing", "AI for social media", "AI for agencies", "AI caption generator", "AI video script"],
    },
    hero: {
      badge: "For marketing, social media and agencies",
      titulo: ["Three copywriters.", "One click."],
      sub: "Ask for a caption, a script or an ad and get versions from different AIs side by side. Keep the best, or ask Aura to merge the best parts of each.",
      plano: "pro",
    },
    dores: {
      titulo: "Why the same old AI gets tiring",
      itens: [
        { titulo: "Copy that sounds like AI", texto: "Always using the same model makes everything sound alike. People notice." },
        { titulo: "Only one idea", texto: "You ask, get one answer, and have to ask again to get options." },
        { titulo: "A tool for everything", texto: "One AI for writing, another for analysis, another for research. And a bill for each." },
      ],
    },
    casos: {
      titulo: "From brief to post",
      sub: "Example requests and the AI Aura would pick for each.",
      itens: [
        { pedido: "Write 3 captions for a specialty coffee launch, casual tone.", ia: "Claude", motivo: "Natural, creative writing", resultado: "Three captions with different hooks to test." },
        { pedido: "30-second Reels script with a hook in the first 2 seconds.", ia: "GPT", motivo: "Structure and pacing", resultado: "Scene-by-scene script with on-screen text." },
        { pedido: "Analyze these campaign results and tell me where to cut budget.", ia: "Gemini", motivo: "Lots of data at once", resultado: "The 3 highest-impact cuts, explained." },
      ],
    },
    provas: [
      { valor: "6", rotulo: "AI families to vary the style" },
      { valor: "3", rotulo: "versions side by side in Compare mode" },
      { valor: "R$ 109.90", rotulo: "a month, less than one foreign subscription" },
    ],
    faq: [
      { q: "Does it work for agencies?", a: "Yes. On Business each person gets their own access and more usage than Pro." },
      { q: "Does Aura create images and videos?", a: "Yes. In the Studio, with the credits that come with your plan every month, you create images and short videos for social media. In the chat, Aura handles the copy: ideas, captions, scripts, ads, analysis and emails." },
      { q: "How do I avoid AI-sounding copy?", a: "Use Compare: three different AIs write the same request and you pick or mix the best of each." },
      { q: "How much is it?", a: "Pro is R$ 109.90 a month (R$ 99.90 billed yearly). Business is R$ 169.90 per person. You can start free." },
    ],
    final: { titulo: "Your next post deserves more than one opinion.", texto: "Start free. No card." },
  },
  programadores: {
    menu: "Developers",
    menuDesc: "Code, reviews and architecture",
    meta: {
      title: "AI for developers: Claude, GPT and Gemini in one place | Aura",
      description:
        "Aura picks the best AI for each coding task: Claude to write code, Gemini for huge files, fast models for quick questions. Compare solutions side by side.",
      keywords: ["AI for coding", "Claude for code", "compare coding AIs", "AI for developers", "AI code review"],
    },
    hero: {
      badge: "For developers",
      titulo: ["The best model", "for every commit."],
      sub: "Claude to write code, Gemini to read huge files, GPT to think through architecture, a fast model for the quick question. Aura picks, and shows which one and why.",
      plano: "pro",
    },
    dores: {
      titulo: "Life with a single AI",
      itens: [
        { titulo: "Each model shines at one thing", texto: "The best at code isn't always the best at explaining or reading a 3,000-line file." },
        { titulo: "Tab switching all day", texto: "Copying the same question into another chat to double-check." },
        { titulo: "Subscriptions add up", texto: "Two or three paid AIs to have the best one for each task." },
      ],
    },
    casos: {
      titulo: "An afternoon of code",
      sub: "Example requests and the AI Aura would pick for each.",
      itens: [
        { pedido: "Refactor this React component to separate data logic from the UI.", ia: "Claude", motivo: "Strong at code", resultado: "A new hook, a clean component and the why of each change." },
        { pedido: "Read this 4,000-line log and find the cause of the error.", ia: "Gemini", motivo: "Very long context", resultado: "The failing line and what led to it." },
        { pedido: "What's the difference between useMemo and useCallback?", ia: "Grok 4.7", motivo: "Quick question, low cost", resultado: "A short answer in seconds." },
      ],
    },
    provas: [
      { valor: "X-ray", rotulo: "shows the model, reason, time and cost of every answer" },
      { valor: "3", rotulo: "solutions compared side by side" },
      { valor: "1", rotulo: "subscription instead of several" },
    ],
    faq: [
      { q: "Can I pick the model myself?", a: "Yes. Aura Auto picks for you, but you can pin a specific model whenever you want." },
      { q: "Is there an editor integration?", a: "Not yet. Today Aura runs in the browser and on WhatsApp, with chat, file uploads (code and logs included), comparison and synthesis." },
      { q: "How many messages do I get?", a: "On Pro, about 400 Aura Auto messages a month and 1,300 in total, counting the fast AIs. Large files and always picking the top AIs use more. Business gives about 650 and 2,000." },
      { q: "How much is it?", a: "Pro is R$ 109.90 a month (R$ 99.90 billed yearly). You can start free." },
    ],
    final: { titulo: "Stop pasting the same question into three tabs.", texto: "Start free. No card." },
  },
  estudantes: {
    menu: "Students",
    menuDesc: "Summaries, essays and study plans",
    meta: {
      title: "AI for students: summaries, essays and study plans | Aura",
      description:
        "Summaries, explanations, essay feedback and study plans with the world's best AIs in one subscription you can pay with Pix. Aura picks the right AI for each subject.",
      keywords: ["AI for studying", "AI essay feedback", "AI summaries", "AI study plan", "ChatGPT for students"],
    },
    hero: {
      badge: "For students",
      titulo: ["A private tutor", "for every subject."],
      sub: "Aura picks the best AI to explain, summarize or correct, and shows when two AIs give different answers, so you don't memorize something wrong. Paid with Pix, in reais.",
      plano: "pro",
    },
    dores: {
      titulo: "Studying with AI has a catch",
      itens: [
        { titulo: "Confidently wrong", texto: "AI sometimes gets things wrong with total confidence. And you take it to the exam." },
        { titulo: "International card", texto: "The best AIs charge in dollars. Not every student has a card for that." },
        { titulo: "Expensive", texto: "A single AI subscription costs over R$ 100 a month." },
      ],
    },
    casos: {
      titulo: "A week of studying",
      sub: "Example requests and the AI Aura would pick for each.",
      itens: [
        { pedido: "Grade my essay using the ENEM rubric, with a score per skill.", ia: "Claude", motivo: "Careful reading", resultado: "A score per skill and what to change in each paragraph." },
        { pedido: "Explain compound interest like I've never seen it, with an example.", ia: "GPT", motivo: "Step-by-step explanation", resultado: "A simple explanation with a worked example." },
        { pedido: "Build an 8-week plan for this exam syllabus.", ia: "Gemini", motivo: "Long syllabus", resultado: "Weekly schedule by subject and weight." },
      ],
    },
    provas: [
      { valor: "R$ 3.33", rotulo: "a day on yearly Pro" },
      { valor: "Pix", rotulo: "no international card, no fees" },
      { valor: "Free", rotulo: "to start, no card" },
    ],
    faq: [
      { q: "Do I need a credit card?", a: "No. You can pay with Pix, and the free plan doesn't ask for a payment method." },
      { q: "Does it work for entrance and civil service exams?", a: "Yes: summaries, explanations, worked questions, essay feedback and study plans." },
      { q: "What if the AI is wrong?", a: "It can happen with any AI. On Aura you compare up to three AIs and see when they disagree, the signal to check your material." },
      { q: "How much is it?", a: "Free to start. Pro is R$ 109.90 a month, or R$ 99.90 a month billed yearly (R$ 3.33 a day)." },
    ],
    final: { titulo: "Study with the world's best AIs. Pay with Pix.", texto: "Start free today." },
  },
  empresas: {
    menu: "Companies and teams",
    menuDesc: "One subscription for the whole team",
    meta: {
      title: "AI for business: the best AIs for your whole team | Aura Business",
      description:
        "Give your team GPT, Claude, Gemini, Grok, Llama and Mistral in one per-person subscription, in reais, paid by Pix or card. Aura picks the best AI for each task and shows the cost of every answer.",
      keywords: ["AI for business", "AI for teams", "business AI subscription", "ChatGPT for business", "team AI Brazil"],
    },
    hero: {
      badge: "Aura Business",
      titulo: ["Your whole team", "with the best AIs."],
      sub: "Instead of each person paying for a different AI on their own card, the company subscribes to Aura: every AI, the best one picked for each task, in reais, with transparent cost on every answer.",
      plano: "business",
    },
    dores: {
      titulo: "AI at work tends to get messy",
      itens: [
        { titulo: "Everyone on a different AI", texto: "One uses ChatGPT, another Gemini, another a free tier. No one knows what works best." },
        { titulo: "Reimbursements in dollars", texto: "Subscriptions on personal cards, fees and receipts that don't add up." },
        { titulo: "Invisible cost", texto: "No one knows what each answer costs or which AI was used." },
      ],
    },
    casos: {
      titulo: "A day at the company",
      sub: "Example requests and the AI Aura would pick for each.",
      itens: [
        { pedido: "Reply to this unhappy customer with empathy and a clear fix.", ia: "Claude", motivo: "Tone and writing", resultado: "A reply ready to send." },
        { pedido: "Compare these three vendor proposals and recommend one.", ia: "GPT", motivo: "Analysis and decision", resultado: "Comparison table and a justified pick." },
        { pedido: "Summarize the 90-page annual report in 10 points for the board.", ia: "Gemini", motivo: "Long document", resultado: "One-page executive summary." },
      ],
    },
    provas: [
      { valor: "2×", rotulo: "the Pro usage, per person" },
      { valor: "R$", rotulo: "priced in reais, Pix or card" },
      { valor: "X-ray", rotulo: "model and cost visible on every answer" },
    ],
    faq: [
      { q: "How does per-person billing work?", a: "Each team member gets their own Business access for R$ 169.90 a month (R$ 149.90 billed yearly), with more usage than Pro (about 650 Aura Auto messages a month). The manager picks how many seats, invites the team by link and follows each person's usage on the dashboard." },
      { q: "Does one person's usage affect another's?", a: "No. Each person has their own monthly allowance." },
      { q: "Are there terms for large teams?", a: "For more than 10 people, contact us at the email in the footer." },
      { q: "What can the team do with it?", a: "Customer replies, emails, proposals, document and pasted spreadsheet analysis, summaries, code and research. Aura picks the right AI for each." },
    ],
    final: { titulo: "One subscription. Every AI. The whole team.", texto: "Get Business, or try it free first." },
  },
};

export const SEGMENTO_COPY: Record<Lang, Record<SegmentoId, Segmento>> = traduzir("segmentos", { pt, en });
