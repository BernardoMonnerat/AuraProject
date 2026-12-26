/**
 * Textos da página "Aura para Empresas" (/empresas). Português e inglês aqui; os outros idiomas em lib/i18n/<código>.json,
 * chave "empresas" (o que faltar lá aparece em inglês).
 * Regra do site: só anunciar o que o app faz hoje. Nada de clientes, números de uso, notas ou selos inventados.
 * Preços vêm de lib/precos.ts (PRECOS.business e PRECO_EMPRESA); aqui só os textos em volta.
 */
import { traduzir } from "./i18n";

type Item = { titulo: string; texto: string };

const pt = {
  meta: {
    title: "Aura para Empresas: IA para toda a equipe, com marketing, tráfego pago e tarefas",
    description:
      "As melhores IAs para a equipe inteira numa assinatura em reais. Painel do gestor, instruções da empresa, central de marketing e tráfego pago, quadro de tarefas com IA, Studio e Aura Code. A partir de 10 pessoas, preço menor por pessoa.",
    keywords: ["IA para empresas", "IA para equipe de marketing", "IA para tráfego pago", "gestão de tarefas com IA", "ChatGPT para empresas", "assinatura de IA para empresa"],
  },
  nome: "Aura para Empresas",
  kicker: "Para empresas",
  titulo: ["A IA da sua empresa,", "com controle."],
  sub: "As melhores IAs para a equipe inteira, numa assinatura em reais. Marketing, tráfego pago e tarefas no mesmo lugar, e o gestor define as regras e acompanha o uso de cada pessoa.",
  ctaPlanos: "Ver planos para empresas",
  ctaApp: "Ver o app por dentro",
  selos: ["Pix ou cartão, em reais", "De 2 a 50 pessoas pelo site", "7 dias de garantia"],
  doresTitulo: "O que costuma dar errado quando a empresa usa IA",
  dores: [
    { titulo: "Cada um assina uma IA diferente", texto: "Um no ChatGPT, outro no Gemini, cada um no próprio cartão. A empresa paga várias vezes e ninguém sabe quanto." },
    { titulo: "A marca perde a voz", texto: "Cada pessoa pede de um jeito e cada IA responde de outro. O texto do anúncio não parece o do site." },
    { titulo: "Campanha sem análise", texto: "O relatório do gerenciador de anúncios fica parado na planilha, e a verba continua indo para o que não funciona." },
    { titulo: "A reunião acaba e as tarefas somem", texto: "Ficou combinado, mas ninguém anotou quem faz o quê e até quando." },
  ] as Item[],
  gruposTitulo: "Tudo o que a equipe precisa, num lugar só",
  grupos: [
    {
      id: "setores",
      titulo: "Central da empresa, setor por setor",
      itens: [
        { titulo: "Feita para o seu tipo de empresa", texto: "Rede de franquias, agência, comércio, serviços ou indústria: a Aura liga os setores certos para cada uma." },
        { titulo: "Estoque, vendas e financeiro", texto: "Alerta de produto acabando, entrada pela nota fiscal (XML), funil de clientes e contas a pagar e a receber." },
        { titulo: "Unidades da rede e clientes da agência", texto: "Meta e faturamento de cada franquia, com o franqueado vendo só a unidade dele. Calendário e aprovação de peças por cliente." },
        { titulo: "Um assistente em cada setor", texto: "Pergunte o que comprar, quem chamar hoje ou como está a meta. A Aura lê os dados do setor e faz as contas." },
      ] as Item[],
    },
    {
      id: "franquias",
      titulo: "Redes de franquias e todos os setores",
      itens: [
        { titulo: "Relatório de cada franqueado, todo mês", texto: "Campanhas, investimento, leads, MQL, SQL, vendas, CTR, CPC, CPL, custo por MQL, ROAS e CAC de cada unidade, comparados com o mês anterior e com a mediana da rede. Sai sozinho no começo do mês, com link próprio para mandar no WhatsApp." },
        { titulo: "Suporte automático para os franqueados", texto: "Um link onde o franqueado pergunta e a Aura responde pela base da franqueadora. O que não estiver na base vira chamado para a equipe." },
        { titulo: "Do pré-venda à diretoria", texto: "Engenharia, marketing, tráfego, pré-vendas, vendas, pós-vendas, atendimento, financeiro, desenvolvimento e diretoria, cada setor com seus campos, avisos e assistente." },
        { titulo: "Visão da diretoria", texto: "O assistente da diretoria lê todos os setores ligados e responde com os números da empresa inteira." },
      ] as Item[],
    },
    {
      id: "gestao",
      titulo: "Gestão da equipe",
      itens: [
        { titulo: "Painel do gestor", texto: "Convide pessoas por link, veja quantas mensagens cada uma usou no mês e libere o lugar de quem saiu." },
        { titulo: "Instruções da empresa", texto: "Escreva uma vez o tom de voz, o que a empresa vende e as regras. A Aura segue isso nas conversas de todo mundo." },
        { titulo: "Cota separada por pessoa", texto: "Cada um tem a própria cota. Um colega não gasta a do outro." },
        { titulo: "Relatório de uso em planilha", texto: "Baixe o uso do mês de cada pessoa para abrir no Excel ou no Google Planilhas." },
      ] as Item[],
    },
    {
      id: "marketing",
      titulo: "Marketing e tráfego pago",
      itens: [
        { titulo: "Análise de campanhas", texto: "Anexe a planilha exportada do Meta Ads ou do Google Ads e receba o diagnóstico por campanha, com o que pausar, escalar ou trocar." },
        { titulo: "Calculadora de campanhas", texto: "CPM, CTR, CPC, custo por lead, custo por venda e ROAS na hora, e quanto investir para bater a meta de leads." },
        { titulo: "Pedidos prontos", texto: "Distribuição de verba, estrutura de campanha nova, por que o custo por lead subiu, variações de anúncio, calendário de conteúdo, pesquisa de concorrentes e relatório para a diretoria." },
        { titulo: "Criativos no Studio", texto: "Imagens e vídeos para anúncios com IA, com até 20 kits de marca (logo, cores e contato) para tudo sair com a cara da empresa." },
      ] as Item[],
    },
    {
      id: "tarefas",
      titulo: "Tarefas da equipe",
      itens: [
        { titulo: "Quadro compartilhado", texto: "A fazer, fazendo e feito. Todo mundo da equipe vê e atualiza as mesmas tarefas." },
        { titulo: "Da reunião para o quadro", texto: "Cole a ata, o briefing ou o e-mail do cliente. A Aura separa as tarefas e sugere responsável, prioridade e prazo; você escolhe o que entra." },
        { titulo: "Prazos à vista", texto: "Filtre por responsável e veja na hora o que está atrasado." },
      ] as Item[],
    },
    {
      id: "sistemas",
      titulo: "Sistemas sob medida",
      itens: [
        { titulo: "Aura Code com servidor", texto: "Crie conversando ferramentas internas com banco de dados e área com senha: formulário de orçamento, agenda, controle de pedidos." },
        { titulo: "O código é da empresa", texto: "Baixe o projeto inteiro quando quiser e hospede onde preferir." },
      ] as Item[],
    },
  ],
  verApp: { setores: "Ver a central da empresa", marketing: "Ver a central de marketing", tarefas: "Ver o quadro de tarefas", code: "Conhecer o Aura Code" },
  planosTitulo: "Planos para empresas",
  planosSub: "Preço por pessoa. Quanto maior a equipe, menor o preço. Compre aqui mesmo, com Pix ou cartão.",
  mensal: "Mensal",
  anual: "Anual",
  porPessoa: "/mês por pessoa",
  cobradoAnual: "cobrado uma vez por ano",
  cobradoMensal: "cobrado todo mês",
  planos: {
    equipe: {
      nome: "Equipe",
      desc: "De 2 a 9 pessoas.",
      itens: [
        "Cerca de 650 mensagens no Aura Auto e 2.000 no total, por pessoa",
        "40 créditos do Studio por pessoa, todo mês",
        "Painel do gestor e instruções da empresa",
        "Central de marketing e tráfego pago",
        "Quadro de tarefas com IA",
        "Aura Code com o Aura Atelier: crie e mude o site clicando nele, com banco de dados e área com senha",
        "Central da empresa com todos os setores, relatório de cada franqueado e suporte automático da rede",
      ],
      cta: "Assinar o Equipe",
    },
    empresa: {
      nome: "Empresa",
      desc: "De 10 a 50 pessoas.",
      selo: "Menor preço por pessoa",
      itens: ["Tudo do Equipe, com a mesma cota por pessoa", "Preço menor por pessoa a partir de 10 lugares", "Até 20 kits de marca no Studio", "Relatório de uso em planilha para o financeiro"],
      cta: "Assinar o Empresa",
    },
    corporativo: {
      nome: "Corporativo",
      desc: "Mais de 50 pessoas.",
      preco: "Sob consulta",
      itens: ["Tudo do Empresa", "Proposta feita para o tamanho da sua equipe", "Conversa direta com a equipe da Aura"],
      cta: "Falar com a equipe",
      ctaSemContato: "Começar com 50 pessoas",
    },
  },
  economia: "Separado, só o ChatGPT Plus custa cerca de R$ 100 por pessoa. Na Aura vêm todas as IAs, o Studio, o Aura Code, o marketing e as tarefas.",
  faqTitulo: "Perguntas de empresas",
  faq: [
    ["Como funciona a cobrança?", "Você escolhe quantas pessoas vão usar e paga por pessoa, com Pix ou cartão, por mês ou por ano. A partir de 10 pessoas, o preço por pessoa cai automaticamente."],
    ["O gestor vê as conversas da equipe?", "Não. O gestor vê quantas mensagens cada pessoa usou e quanto da cota já foi, mas não o conteúdo das conversas."],
    ["O que são as instruções da empresa?", "Um texto que o gestor escreve com o tom de voz, o que a empresa vende e as regras. A Aura segue esse texto nas conversas de todas as pessoas da equipe."],
    ["A Aura se conecta direto à minha conta de anúncios?", "Ainda não. Você exporta a planilha do Meta Ads ou do Google Ads e anexa na conversa; a Aura lê Excel e CSV e analisa campanha por campanha."],
    ["Posso trocar as pessoas da equipe?", "Sim. Remova quem saiu e o lugar fica livre para convidar outra pessoa."],
    ["E se não gostar?", "Você tem 7 dias depois da compra para pedir o dinheiro de volta."],
  ] as [string, string][],
  finalTitulo: "Coloque a equipe inteira na melhor IA ainda hoje.",
  finalTexto: "Escolha quantas pessoas, pague com Pix ou cartão e convide a equipe por link.",
};

const en: typeof pt = {
  meta: {
    title: "Aura for Business: AI for the whole team, with marketing, paid ads and tasks",
    description:
      "The best AIs for your whole team in one subscription, billed in reais. Manager dashboard, company instructions, marketing and paid ads hub, AI task board, Studio and Aura Code. From 10 people, a lower price per person.",
    keywords: ["AI for business", "AI for marketing teams", "AI for paid ads", "AI task management", "ChatGPT for business", "business AI subscription"],
  },
  nome: "Aura for Business",
  kicker: "For business",
  titulo: ["Your company's AI,", "under control."],
  sub: "The best AIs for the whole team in one subscription, billed in reais. Marketing, paid ads and tasks in one place, while the manager sets the rules and tracks each person's usage.",
  ctaPlanos: "See business plans",
  ctaApp: "See the app inside",
  selos: ["Pix or card, in reais", "2 to 50 people on the site", "7-day guarantee"],
  doresTitulo: "What usually goes wrong when a company uses AI",
  dores: [
    { titulo: "Everyone pays for a different AI", texto: "One on ChatGPT, another on Gemini, each on their own card. The company pays several times and no one knows how much." },
    { titulo: "The brand loses its voice", texto: "Each person asks differently and each AI answers differently. The ad copy doesn't sound like the website." },
    { titulo: "Campaigns without analysis", texto: "The ads manager report sits in a spreadsheet while the budget keeps going to what doesn't work." },
    { titulo: "The meeting ends and the tasks vanish", texto: "It was agreed, but no one wrote down who does what and by when." },
  ],
  gruposTitulo: "Everything the team needs, in one place",
  grupos: [
    {
      id: "setores",
      titulo: "Company hub, team by team",
      itens: [
        { titulo: "Built for your kind of business", texto: "Franchise network, agency, retail, services or industry: Aura turns on the right areas for each one." },
        { titulo: "Inventory, sales and finance", texto: "Low-stock alerts, stock-in from the invoice XML (NF-e), a sales pipeline and bills to pay and receive." },
        { titulo: "Network units and agency clients", texto: "Target and revenue for each franchise, with each franchisee seeing only their own unit. Content calendar and approvals per client." },
        { titulo: "An assistant in every area", texto: "Ask what to restock, who to call today or how the target is going. Aura reads that area's data and does the math." },
      ] as Item[],
    },
    {
      id: "franquias",
      titulo: "Franchise networks and every department",
      itens: [
        { titulo: "A report for every franchisee, every month", texto: "Campaigns, spend, leads, MQLs, SQLs, sales, CTR, CPC, CPL, cost per MQL, ROAS and CAC for each location, compared with the previous month and the network median. It runs by itself at the start of the month, with a private link to send on WhatsApp." },
        { titulo: "Automatic support for franchisees", texto: "A link where franchisees ask and Aura answers from the franchisor's knowledge base. Anything not in the base becomes a ticket for the team." },
        { titulo: "From pre-sales to the board", texto: "Engineering, marketing, paid traffic, pre-sales, sales, after-sales, customer service, finance, development and the board, each with its own fields, alerts and assistant." },
        { titulo: "The board's view", texto: "The board assistant reads every department that is switched on and answers with the numbers of the whole company." },
      ] as Item[],
    },
    {
      id: "gestao",
      titulo: "Team management",
      itens: [
        { titulo: "Manager dashboard", texto: "Invite people by link, see how many messages each one used this month and free the seat of anyone who left." },
        { titulo: "Company instructions", texto: "Write your tone of voice, what you sell and your rules once. Aura follows them in everyone's conversations." },
        { titulo: "Separate allowance per person", texto: "Each person has their own allowance. No one eats into a colleague's." },
        { titulo: "Usage report as a spreadsheet", texto: "Download each person's usage for the month to open in Excel or Google Sheets." },
      ],
    },
    {
      id: "marketing",
      titulo: "Marketing and paid ads",
      itens: [
        { titulo: "Campaign analysis", texto: "Attach the spreadsheet exported from Meta Ads or Google Ads and get a per-campaign diagnosis, with what to pause, scale or change." },
        { titulo: "Campaign calculator", texto: "CPM, CTR, CPC, cost per lead, cost per sale and ROAS instantly, plus how much to spend to hit your lead goal." },
        { titulo: "Ready-made requests", texto: "Budget split, new campaign structure, why cost per lead went up, ad variations, content calendar, competitor research and a report for the board." },
        { titulo: "Creatives in Studio", texto: "AI images and videos for ads, with up to 20 brand kits (logo, colors and contact) so everything looks like your company." },
      ],
    },
    {
      id: "tarefas",
      titulo: "Team tasks",
      itens: [
        { titulo: "Shared board", texto: "To do, doing and done. Everyone on the team sees and updates the same tasks." },
        { titulo: "From meeting to board", texto: "Paste the notes, the briefing or the client e-mail. Aura splits it into tasks and suggests owner, priority and due date; you pick what goes in." },
        { titulo: "Deadlines in sight", texto: "Filter by owner and see right away what is overdue." },
      ],
    },
    {
      id: "sistemas",
      titulo: "Custom systems",
      itens: [
        { titulo: "Aura Code with servers", texto: "Build internal tools with a database and a password-protected area by chatting: quote forms, scheduling, order tracking." },
        { titulo: "The code belongs to the company", texto: "Download the whole project whenever you want and host it anywhere." },
      ],
    },
  ],
  verApp: { setores: "See the company hub", marketing: "See the marketing hub", tarefas: "See the task board", code: "Explore Aura Code" },
  planosTitulo: "Business plans",
  planosSub: "Price per person. The bigger the team, the lower the price. Buy right here with Pix or card.",
  mensal: "Monthly",
  anual: "Yearly",
  porPessoa: "/mo per person",
  cobradoAnual: "billed once a year",
  cobradoMensal: "billed monthly",
  planos: {
    equipe: {
      nome: "Team",
      desc: "2 to 9 people.",
      itens: [
        "About 650 Aura Auto messages and 2,000 in total, per person",
        "40 Studio credits per person, every month",
        "Manager dashboard and company instructions",
        "Marketing and paid ads hub",
        "AI task board",
        "Aura Code with Aura Atelier: build and change the site by clicking on it, with a database and a password-protected area",
        "Company hub with every department, a report for each franchisee and automatic network support",
      ],
      cta: "Get Team",
    },
    empresa: {
      nome: "Business",
      desc: "10 to 50 people.",
      selo: "Lowest price per person",
      itens: ["Everything in Team, with the same allowance per person", "Lower price per person from 10 seats", "Up to 20 brand kits in Studio", "Usage report as a spreadsheet for finance"],
      cta: "Get Business",
    },
    corporativo: {
      nome: "Enterprise",
      desc: "More than 50 people.",
      preco: "Contact us",
      itens: ["Everything in Business", "A proposal sized for your team", "Direct contact with the Aura team"],
      cta: "Talk to the team",
      ctaSemContato: "Start with 50 people",
    },
  },
  economia: "On its own, ChatGPT Plus costs about R$ 100 per person. Aura includes every AI, Studio, Aura Code, marketing and tasks.",
  faqTitulo: "Questions from companies",
  faq: [
    ["How does billing work?", "You choose how many people will use it and pay per person, with Pix or card, monthly or yearly. From 10 people, the price per person drops automatically."],
    ["Can the manager read the team's conversations?", "No. The manager sees how many messages each person used and how much of their allowance is gone, but not what the conversations say."],
    ["What are company instructions?", "A text the manager writes with the tone of voice, what the company sells and the rules. Aura follows it in the conversations of everyone on the team."],
    ["Does Aura connect directly to my ad account?", "Not yet. You export the spreadsheet from Meta Ads or Google Ads and attach it to the conversation; Aura reads Excel and CSV and analyzes each campaign."],
    ["Can I swap people on the team?", "Yes. Remove whoever left and the seat is free to invite someone else."],
    ["What if I don't like it?", "You have 7 days after buying to ask for your money back."],
  ],
  finalTitulo: "Put your whole team on the best AI today.",
  finalTexto: "Choose how many people, pay with Pix or card and invite the team by link.",
};

export type EmpresasTexto = typeof pt;
export const EMPRESAS = traduzir("empresas", { pt, en });
