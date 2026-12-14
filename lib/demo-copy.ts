import type { Lang } from "./idiomas";
import { traduzir } from "./i18n";

/**
 * Textos de "A Aura em uso" (components/landing/vitrine/AuraEmUso.tsx) e da seção de imagens (Imagens.tsx).
 * São cenas ilustrativas, mas só com o que a Aura faz de verdade: anexar arquivo, escolher a IA, Raio-X,
 * imagens com Nano Banana e o Aura Code. Nomes de conversas e a pizzaria são exemplos inventados (não são clientes).
 */
const pt = {
  rotulo: "A Aura em uso",
  titulo: ["Você pede.", "A Aura faz e mostra cada passo."],
  sub: "Assim fica o dia a dia: uma conversa só, a IA certa para cada pedido e o trabalho pronto na tela.",
  abas: { chat: "Conversa", imagem: "Imagens", code: "Code" },
  pausar: "Pausar",
  continuar: "Continuar",
  barra: { inicio: "Início", studio: "Studio", imagens: "Imagens", code: "Code", comparar: "Comparar", ias: "IAs" },
  lateral: {
    titulo: "Início",
    novo: "Nova conversa",
    fixados: "Fixados",
    fixos: ["Plano de conteúdo de janeiro", "Propostas de clientes", "Respostas do suporte"],
    historico: "Histórico",
    hoje: "Hoje",
    semana: "Esta semana",
    itens: ["Resumo da reunião de vendas", "Legenda para o post de sexta", "Planilha de custos do mês", "Roteiro do vídeo do produto", "E-mail de cobrança educado"],
  },
  compartilhar: "Compartilhar",
  caixa: "Diga o que a Aura deve fazer",
  raioX: "Raio-X",
  cenas: {
    chat: {
      historico: "Contrato de prestação de serviço",
      anexo: "contrato-prestacao.pdf",
      paginas: "14 páginas",
      pedido: "Analisa este contrato de prestação de serviço e me diz os 3 pontos que eu preciso negociar",
      intro: "Entendi: analisar o contrato e destacar o que vale negociar. Vou ler o documento inteiro e trazer os 3 pontos com uma sugestão de texto para cada um.",
      passos: ["Lendo o contrato (14 páginas)", "Separando prazos, multas e forma de pagamento", "Escolhendo a IA: Claude Sonnet, a melhor em documentos longos", "Escrevendo as sugestões"],
      resposta: [
        ["Multa de rescisão de 50%", "peça para cair para 20% e valer só depois de 6 meses."],
        ["Reajuste livre pelo fornecedor", "troque por reajuste pelo IPCA, uma vez por ano."],
        ["Pagamento em 7 dias", "negocie 30 dias depois da nota fiscal."],
      ],
      raioX: "Claude Sonnet 4.6 · escolhida para documento longo · 6,2 s",
    },
    imagem: {
      historico: "Fotos de produto da campanha",
      pedido: "Fotos para campanha: brigadeiro gourmet, tênis de corrida, cachaça artesanal e açaí, cada um com seu clima",
      intro: "Vou criar as 4 fotos com um clima próprio para cada produto, prontas para anúncio.",
      passos: ["Transformando o pedido em direção de fotografia", "Gerando 4 imagens com o Nano Banana Pro"],
      pronto: "Prontas, em 16:9. Quer variações, outro fundo ou o formato de story?",
      raioX: "Nano Banana Pro · 4 imagens · 8 créditos",
    },
    code: {
      historico: "Site da pizzaria",
      pedido: "Cria um site para minha pizzaria com cardápio, horário e botão do WhatsApp",
      intro: "Vou montar um site de uma página com cardápio, horário de funcionamento e um botão que abre o seu WhatsApp.",
      passos: ["Planejando as seções: início, cardápio e contato", "Escrevendo o código", "Ligando o botão do WhatsApp", "Abrindo a prévia"],
      arquivos: ["index.html", "estilo.css", "cardapio.js"],
      pronto: "Seu site está pronto. Veja a prévia ao lado: quer publicar com um link?",
      raioX: "Claude Sonnet 4.6 · escolhida para código · 3 arquivos",
      site: {
        nome: "Bella Massa",
        slogan: "Pizza de forno a lenha, do jeito de casa",
        botao: "Pedir pelo WhatsApp",
        cardapio: "Cardápio",
        itens: [
          ["Margherita", "R$ 49"],
          ["Calabresa", "R$ 52"],
          ["Quatro queijos", "R$ 58"],
        ],
        horario: "Terça a domingo · 18h às 23h",
      },
    },
  },
  imagens: {
    rotulo: "Imagens",
    titulo: ["Qualquer imagem.", "É só descrever."],
    sub: "Crie do zero ou edite o que você já tem: troque o fundo, ajuste detalhes e gere variações com o Nano Banana, sem sair da Aura.",
    pontos: ["Do texto à imagem em segundos", "Edição por comando: fundo, roupa, estilo", "Nano Banana Pro e Nano Banana na mesma assinatura"],
    pedido: "Fotos para campanha: brigadeiro gourmet, tênis de corrida, cachaça artesanal e açaí, cada um com seu clima",
    modelo: "Nano Banana Pro",
    formato: "16:9",
    gerar: "Gerar",
    itens: ["Brigadeiro", "Tênis", "Cachaça", "Açaí"],
    ilustrativa: "Imagem ilustrativa",
    cta: "Criar imagens",
  },
  conexoes: {
    rotulo: "Integrações",
    titulo: ["Trabalhe com seus", "arquivos", "e o WhatsApp", "sem sair da Aura."],
    sub: "Envie PDF, Word, planilhas e até código, pesquise na internet com fontes e continue a conversa pelo WhatsApp. A Aura lê, compara e responde tudo no mesmo lugar.",
    pedido: "Leia esta planilha de vendas e me diga quais clientes compraram menos que no mês passado",
    anexo: "vendas-novembro.xlsx",
    itens: { whatsapp: "WhatsApp", pdf: "PDF", word: "Word", excel: "Excel", csv: "CSV", codigo: "Código", web: "Busca na internet", foto: "Fotos" },
    enviar: "Enviar",
    internet: "Internet",
    cta: "Escolher meu plano",
  },
};

export type Demo = typeof pt;

const en: Demo = {
  rotulo: "Aura in action",
  titulo: ["You ask.", "Aura does it and shows every step."],
  sub: "This is what everyday work looks like: one conversation, the right AI for each request and the result on screen.",
  abas: { chat: "Chat", imagem: "Images", code: "Code" },
  pausar: "Pause",
  continuar: "Play",
  barra: { inicio: "Home", studio: "Studio", imagens: "Images", code: "Code", comparar: "Compare", ias: "AIs" },
  lateral: {
    titulo: "Home",
    novo: "New chat",
    fixados: "Pinned",
    fixos: ["January content plan", "Client proposals", "Support replies"],
    historico: "History",
    hoje: "Today",
    semana: "This week",
    itens: ["Sales meeting summary", "Caption for Friday's post", "Monthly cost spreadsheet", "Product video script", "Polite payment reminder"],
  },
  compartilhar: "Share",
  caixa: "Tell Aura what to do",
  raioX: "X-ray",
  cenas: {
    chat: {
      historico: "Service agreement review",
      anexo: "service-agreement.pdf",
      paginas: "14 pages",
      pedido: "Review this service agreement and tell me the 3 points I need to negotiate",
      intro: "Got it: review the agreement and flag what's worth negotiating. I'll read the whole document and bring back 3 points, each with suggested wording.",
      passos: ["Reading the agreement (14 pages)", "Pulling out deadlines, penalties and payment terms", "Choosing the AI: Claude Sonnet, best at long documents", "Writing the suggestions"],
      resposta: [
        ["50% termination fee", "ask for 20%, and only after 6 months."],
        ["Price increases at the supplier's discretion", "switch to a yearly inflation-based adjustment."],
        ["Payment within 7 days", "negotiate 30 days after the invoice."],
      ],
      raioX: "Claude Sonnet 4.6 · chosen for a long document · 6.2 s",
    },
    imagem: {
      historico: "Campaign product photos",
      pedido: "Campaign photos: gourmet brigadeiros, running shoes, craft cachaça and açaí, each with its own mood",
      intro: "I'll create the 4 photos with a mood that fits each product, ready for ads.",
      passos: ["Turning the request into photo direction", "Generating 4 images with Nano Banana Pro"],
      pronto: "Done, in 16:9. Want variations, another background or a story format?",
      raioX: "Nano Banana Pro · 4 images · 8 credits",
    },
    code: {
      historico: "Pizzeria website",
      pedido: "Build a website for my pizzeria with the menu, opening hours and a WhatsApp button",
      intro: "I'll build a one-page site with the menu, opening hours and a button that opens your WhatsApp.",
      passos: ["Planning the sections: home, menu and contact", "Writing the code", "Wiring the WhatsApp button", "Opening the preview"],
      arquivos: ["index.html", "style.css", "menu.js"],
      pronto: "Your site is ready. Check the preview: want to publish it with a link?",
      raioX: "Claude Sonnet 4.6 · chosen for code · 3 files",
      site: {
        nome: "Bella Massa",
        slogan: "Wood-fired pizza, just like home",
        botao: "Order on WhatsApp",
        cardapio: "Menu",
        itens: [
          ["Margherita", "R$ 49"],
          ["Pepperoni", "R$ 52"],
          ["Four cheese", "R$ 58"],
        ],
        horario: "Tuesday to Sunday · 6 pm to 11 pm",
      },
    },
  },
  imagens: {
    rotulo: "Images",
    titulo: ["Any image.", "Just describe it."],
    sub: "Create from scratch or edit what you have: swap the background, fix details and make variations with Nano Banana, without leaving Aura.",
    pontos: ["From text to image in seconds", "Edit by command: background, outfit, style", "Nano Banana Pro and Nano Banana in one subscription"],
    pedido: "Campaign photos: gourmet brigadeiros, running shoes, craft cachaça and açaí, each with its own mood",
    modelo: "Nano Banana Pro",
    formato: "16:9",
    gerar: "Generate",
    itens: ["Brigadeiros", "Sneaker", "Cachaça", "Açaí"],
    ilustrativa: "Illustrative image",
    cta: "Create images",
  },
  conexoes: {
    rotulo: "Integrations",
    titulo: ["Work with your", "files", "and WhatsApp", "without leaving Aura."],
    sub: "Send PDFs, Word docs, spreadsheets and even code, search the web with sources and keep the chat going on WhatsApp. Aura reads, compares and answers it all in one place.",
    pedido: "Read this sales spreadsheet and tell me which customers bought less than last month",
    anexo: "sales-november.xlsx",
    itens: { whatsapp: "WhatsApp", pdf: "PDF", word: "Word", excel: "Excel", csv: "CSV", codigo: "Code", web: "Web search", foto: "Photos" },
    enviar: "Send",
    internet: "Web",
    cta: "Choose my plan",
  },
};

export const DEMO: Record<Lang, Demo> = traduzir("demo", { pt, en });

/** Fotos de exemplo do Nano Banana (scripts/gerar-exemplos-imagem.mjs grava em public/exemplos). */
export const FOTOS_EXEMPLO = ["/exemplos/imagem-1.webp", "/exemplos/imagem-2.webp", "/exemplos/imagem-3.webp", "/exemplos/imagem-4.webp"];
