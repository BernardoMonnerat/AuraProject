/**
 * Modelos prontos por profissão (tela inicial do chat). A pessoa clica, o pedido vai para a caixa
 * de mensagem e ela troca o que está entre [colchetes]. Para incluir um modelo, só acrescente aqui.
 */
export type Profissao = "advogados" | "marketing" | "programadores" | "estudantes" | "empresas";
export type ModeloPronto = { titulo: string; pedido: string };
type Lista = Record<Profissao, { nome: string; modelos: ModeloPronto[] }>;

const pt: Lista = {
  advogados: {
    nome: "Advogados",
    modelos: [
      { titulo: "Revisar contrato", pedido: "Revise o contrato anexado do ponto de vista do [contratante/contratado]. Aponte cláusulas abusivas ou arriscadas, o que falta e sugira nova redação para cada ponto, citando a cláusula." },
      { titulo: "Resumo de processo", pedido: "Resuma o documento anexado em: partes, pedidos, principais argumentos de cada lado, decisões já tomadas, prazos em aberto e próximos passos. Use linguagem simples." },
      { titulo: "Notificação extrajudicial", pedido: "Escreva uma notificação extrajudicial de [quem] para [quem] sobre [situação], pedindo [o que] em até [prazo] dias. Tom firme e respeitoso." },
      { titulo: "Explicar para o cliente", pedido: "Explique para um cliente leigo, em até 10 linhas, o que significa [termo ou decisão jurídica] e o que muda na prática para ele." },
    ],
  },
  marketing: {
    nome: "Marketing",
    modelos: [
      { titulo: "Legendas para Instagram", pedido: "Escreva 5 legendas para Instagram sobre [produto/tema] para o público [público]. Cada uma com gancho na primeira linha, até 3 hashtags e chamada para ação." },
      { titulo: "Anúncio para Meta Ads", pedido: "Crie 3 variações de anúncio para Meta Ads de [produto], com texto principal (até 125 caracteres), título (até 40) e descrição. Objetivo: [leads/vendas/mensagens]." },
      { titulo: "Calendário do mês", pedido: "Monte um calendário de conteúdo de 4 semanas para [marca], 3 posts por semana, com tema, formato (carrossel, vídeo curto, foto) e objetivo de cada post." },
      { titulo: "Analisar campanha", pedido: "Analise os números da planilha anexada (campanhas de [canal]). Diga o que está funcionando, onde cortar verba e 3 testes para a próxima semana." },
    ],
  },
  programadores: {
    nome: "Programadores",
    modelos: [
      { titulo: "Revisar código", pedido: "Revise este código em [linguagem]: aponte erros, riscos de segurança e trechos difíceis de manter. Depois mostre a versão corrigida.\n\n```\n[cole o código]\n```" },
      { titulo: "Explicar erro", pedido: "Estou recebendo este erro em [linguagem/framework]. Explique a causa provável e como corrigir, passo a passo.\n\n```\n[cole o erro e o trecho do código]\n```" },
      { titulo: "Escrever testes", pedido: "Escreva testes automatizados em [ferramenta de teste] para a função abaixo, cobrindo casos normais, limites e erros.\n\n```\n[cole a função]\n```" },
      { titulo: "Consulta SQL", pedido: "Escreva uma consulta SQL ([Postgres/MySQL]) que [o que você quer saber]. Tabelas: [descreva as tabelas e colunas]." },
    ],
  },
  estudantes: {
    nome: "Estudantes",
    modelos: [
      { titulo: "Corrigir redação ENEM", pedido: "Corrija esta redação no modelo do ENEM: dê nota de 0 a 200 em cada uma das 5 competências, explique cada nota e mostre como melhorar.\n\n[cole a redação]" },
      { titulo: "Resumo para prova", pedido: "Faça um resumo para prova sobre [matéria/tema], com os conceitos principais, um esquema em tópicos e 5 perguntas para eu testar o que aprendi." },
      { titulo: "Explicar como professor", pedido: "Me explique [conceito] como um professor paciente explicaria, com um exemplo do dia a dia e um exercício resolvido." },
      { titulo: "Plano de estudos", pedido: "Monte um plano de estudos de [número] semanas para [prova/concurso], estudando [horas] por dia, com revisões e simulados." },
    ],
  },
  empresas: {
    nome: "Empresas",
    modelos: [
      { titulo: "E-mail profissional", pedido: "Escreva um e-mail para [destinatário] sobre [assunto]. Objetivo: [o que você precisa]. Tom: [formal/cordial]. Curto e direto." },
      { titulo: "Ata de reunião", pedido: "Transforme estas anotações em uma ata de reunião com: participantes, decisões, tarefas (responsável e prazo) e pendências.\n\n[cole as anotações]" },
      { titulo: "Analisar planilha", pedido: "Analise a planilha anexada: resuma os números principais, mostre tendências, aponte o que chama atenção e sugira 3 ações." },
      { titulo: "Política interna", pedido: "Escreva uma política interna simples sobre [tema, ex.: uso de IA, home office] para uma empresa de [tamanho] pessoas do setor de [setor]." },
    ],
  },
};

const en: Lista = {
  advogados: {
    nome: "Lawyers",
    modelos: [
      { titulo: "Review a contract", pedido: "Review the attached contract from the [buyer/seller] side. Point out abusive or risky clauses, what is missing, and suggest new wording for each point, citing the clause." },
      { titulo: "Case summary", pedido: "Summarize the attached document: parties, claims, main arguments on each side, decisions so far, open deadlines and next steps. Use plain language." },
      { titulo: "Formal notice", pedido: "Write a formal notice from [who] to [who] about [situation], requesting [what] within [days] days. Firm and respectful tone." },
      { titulo: "Explain to a client", pedido: "Explain to a layperson client, in up to 10 lines, what [legal term or decision] means and what changes for them in practice." },
    ],
  },
  marketing: {
    nome: "Marketing",
    modelos: [
      { titulo: "Instagram captions", pedido: "Write 5 Instagram captions about [product/topic] for [audience]. Each with a hook in the first line, up to 3 hashtags and a call to action." },
      { titulo: "Meta Ads copy", pedido: "Create 3 Meta Ads variations for [product], with primary text (up to 125 characters), headline (up to 40) and description. Goal: [leads/sales/messages]." },
      { titulo: "Monthly calendar", pedido: "Build a 4-week content calendar for [brand], 3 posts a week, with topic, format (carousel, short video, photo) and goal for each post." },
      { titulo: "Analyze a campaign", pedido: "Analyze the numbers in the attached spreadsheet ([channel] campaigns). Tell me what works, where to cut budget and 3 tests for next week." },
    ],
  },
  programadores: {
    nome: "Developers",
    modelos: [
      { titulo: "Code review", pedido: "Review this [language] code: point out bugs, security risks and hard-to-maintain parts. Then show the fixed version.\n\n```\n[paste the code]\n```" },
      { titulo: "Explain an error", pedido: "I'm getting this error in [language/framework]. Explain the likely cause and how to fix it, step by step.\n\n```\n[paste the error and code]\n```" },
      { titulo: "Write tests", pedido: "Write automated tests in [test tool] for the function below, covering normal cases, edge cases and errors.\n\n```\n[paste the function]\n```" },
      { titulo: "SQL query", pedido: "Write a SQL query ([Postgres/MySQL]) that [what you want to know]. Tables: [describe tables and columns]." },
    ],
  },
  estudantes: {
    nome: "Students",
    modelos: [
      { titulo: "Grade an essay", pedido: "Grade this essay: give a score for structure, argument, evidence, style and grammar, explain each score and show how to improve.\n\n[paste the essay]" },
      { titulo: "Exam summary", pedido: "Make an exam summary of [subject/topic], with the key concepts, a bullet-point outline and 5 questions to test myself." },
      { titulo: "Explain like a teacher", pedido: "Explain [concept] the way a patient teacher would, with an everyday example and a solved exercise." },
      { titulo: "Study plan", pedido: "Build a [number]-week study plan for [exam], studying [hours] a day, with reviews and practice tests." },
    ],
  },
  empresas: {
    nome: "Business",
    modelos: [
      { titulo: "Professional email", pedido: "Write an email to [recipient] about [subject]. Goal: [what you need]. Tone: [formal/friendly]. Short and direct." },
      { titulo: "Meeting minutes", pedido: "Turn these notes into meeting minutes with: attendees, decisions, tasks (owner and deadline) and open items.\n\n[paste the notes]" },
      { titulo: "Analyze a spreadsheet", pedido: "Analyze the attached spreadsheet: summarize the main numbers, show trends, point out what stands out and suggest 3 actions." },
      { titulo: "Internal policy", pedido: "Write a simple internal policy on [topic, e.g. AI use, remote work] for a [size]-person company in [industry]." },
    ],
  },
};

export const MODELOS_PRONTOS = { pt, en } as const;
export const PROFISSOES: Profissao[] = ["advogados", "marketing", "programadores", "estudantes", "empresas"];
