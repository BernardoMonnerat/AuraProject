import type { Lang } from "./idiomas";
import { traduzir } from "./i18n";

/**
 * Textos da parte de sites da página inicial (2.11.0): o foco da Aura é o dono de pequeno negócio que quer um site
 * sem programador. Regra do site: só anunciar o que existe hoje (Aura Code, site pelo WhatsApp, área do dono,
 * versões, publicar com endereço da Aura). Sem domínio próprio, sem depoimentos, sem números inventados.
 */
const pt = {
  topo: {
    leque: "GPT, Claude, Gemini, Grok, Llama e Mistral numa assinatura só, trabalhando no seu site.",
    selo: "Novo: peça seu site por áudio no WhatsApp",
    titulo: ["Seu negócio com site próprio", "em minutos. Sem programador."],
    sub: "Conte do seu negócio do seu jeito, por escrito ou num áudio no WhatsApp. A Aura monta um site completo e bonito, com preços, fotos, botão de WhatsApp, agenda ou pedidos, e te manda o link pronto para mandar aos clientes.",
    cta: "Criar meu site grátis",
    cta2: "Como pedir pelo WhatsApp",
    abaixo: "Grátis para começar, sem cartão · 7 dias de garantia nos planos",
    pontos: ["Não precisa saber nada de tecnologia", "Pronto em 1 a 3 minutos", "Você muda falando: “troca a cor para verde”"],
    demo: {
      selo: "Exemplo ilustrativo",
      contato: "Aura",
      online: "online",
      audio: "0:18",
      transcricao: "“Quero um site pra minha barbearia, com os preços e pra marcar horário.”",
      criando: "🎨 Bora! Estou criando o seu site agora. Já te mando o link.",
      pronto: "✅ Seu site ficou pronto!",
      link: "Barbearia do Zé · ver site",
      publicar: "Gostou? Responda *publicar* que eu coloco no ar.",
      site: {
        endereco: "barbearia-do-ze",
        nome: "Barbearia do Zé",
        frase: "Corte na régua, sem fila.",
        itens: [["Corte", "R$ 40"], ["Barba", "R$ 30"], ["Corte + barba", "R$ 60"]],
        botao: "Marcar horário",
        whats: "Chamar no WhatsApp",
      },
    },
  },
  negocios: {
    rotulo: "Para o seu negócio",
    titulo: ["Você fala do seu jeito.", "A Aura entrega o site que o seu cliente precisa."],
    sub: "Escolha o seu ramo e veja o que dá para pedir. São exemplos: você pede com as suas palavras.",
    voceFala: "Você fala",
    voceRecebe: "Você recebe",
    nota: "Exemplos ilustrativos. O site depende do que você pedir e pode ficar diferente.",
    itens: [
      {
        ramo: "Barbearia e salão",
        pedido: "Faz um site pra minha barbearia com os preços e um jeito do cliente marcar horário.",
        recebe: ["Serviços e preços", "Formulário para marcar horário", "Área do dono, com senha, para ver os horários pedidos", "Botão para chamar no WhatsApp", "Fotos do seu trabalho"],
        site: { nome: "Barbearia do Zé", frase: "Corte na régua, sem fila.", itens: [["Corte", "R$ 40"], ["Barba", "R$ 30"], ["Corte + barba", "R$ 60"]], botao: "Marcar horário", cor: "#f59e0b" },
      },
      {
        ramo: "Restaurante e lanchonete",
        pedido: "Quero um cardápio online da minha lanchonete pra mandar no WhatsApp, com os lanches e os preços.",
        recebe: ["Cardápio com fotos e preços", "Pedido pelo site ou direto no WhatsApp", "Horário de funcionamento e endereço com mapa", "Área do dono para ver os pedidos"],
        site: { nome: "Lanchonete da Praça", frase: "Lanche caprichado, do jeito de casa.", itens: [["X-salada", "R$ 24"], ["X-bacon", "R$ 28"], ["Suco natural", "R$ 9"]], botao: "Fazer pedido", cor: "#ef4444" },
      },
      {
        ramo: "Clínica e consultório",
        pedido: "Preciso de um site pro meu consultório de fisioterapia, com os tratamentos e para pedir consulta.",
        recebe: ["Tratamentos explicados de um jeito simples", "Pedido de consulta com dia e horário preferidos", "Sobre você e sua formação", "Área do dono com os pedidos"],
        site: { nome: "Fisio Movimento", frase: "Volte a se mexer sem dor.", itens: [["Avaliação", "R$ 120"], ["Sessão", "R$ 90"], ["Pacote 10 sessões", "R$ 800"]], botao: "Pedir consulta", cor: "#14b8a6" },
      },
      {
        ramo: "Loja",
        pedido: "Faz uma vitrine da minha loja de roupas com as peças e o preço, e o cliente compra pelo WhatsApp.",
        recebe: ["Vitrine com fotos e preços", "Botão “quero esse” que abre o WhatsApp com o nome da peça", "Página de novidades", "Fácil de atualizar: “coloca essa peça nova”"],
        site: { nome: "Ateliê Flor", frase: "Peças novas toda semana.", itens: [["Vestido midi", "R$ 159"], ["Blusa de linho", "R$ 89"], ["Calça pantalona", "R$ 139"]], botao: "Quero esse", cor: "#ec4899" },
      },
      {
        ramo: "Serviços e reformas",
        pedido: "Sou eletricista, quero um site pra pedirem orçamento e verem os trabalhos que já fiz.",
        recebe: ["Serviços que você faz e a região que atende", "Pedido de orçamento que chega organizado", "Fotos dos trabalhos feitos", "Botão para chamar no WhatsApp"],
        site: { nome: "Elétrica Silva", frase: "Instalação e reparo com segurança.", itens: [["Visita técnica", "R$ 80"], ["Troca de disjuntor", "R$ 150"], ["Chuveiro", "R$ 120"]], botao: "Pedir orçamento", cor: "#3b82f6" },
      },
      {
        ramo: "Aulas e personal",
        pedido: "Dou aula particular de matemática, quero um site pra divulgar e os pais me chamarem.",
        recebe: ["Como funcionam as aulas e os valores", "Formulário de interesse", "Perguntas frequentes dos pais", "Botão para chamar no WhatsApp"],
        site: { nome: "Prof. Ana Matemática", frase: "Do medo da prova à nota boa.", itens: [["Aula avulsa", "R$ 70"], ["4 aulas no mês", "R$ 250"], ["Revisão para prova", "R$ 90"]], botao: "Quero uma aula", cor: "#8b5cf6" },
      },
    ],
  },
  passos: {
    rotulo: "Como funciona",
    titulo: ["Três passos.", "Nenhum deles é técnico."],
    itens: [
      { titulo: "Conte do seu negócio", texto: "Escreva no app ou mande um áudio no WhatsApp, do jeito que você falaria com um amigo. No app dá para mandar as suas fotos e o seu cardápio também." },
      { titulo: "A Aura monta tudo", texto: "Antes de criar, a Aura planeja o site inteiro: textos, cores, seções e o que o seu cliente precisa ver. Em 1 a 3 minutos fica pronto." },
      { titulo: "Publique e mande o link", texto: "Gostou? Um toque e o site vai para o ar com um endereço para mandar aos clientes. Quer mudar? É só falar: “troca a foto do topo”." },
    ],
    chips: ["Funciona no celular", "Pedidos guardados na área do dono", "Volte para qualquer versão anterior", "Continue no computador quando quiser"],
  },
  preco: {
    rotulo: "Quanto custa",
    titulo: ["Site de agência custa caro.", "Com a Aura, cabe no mês."],
    agencia: { titulo: "Agência ou programador", itens: ["Costuma custar de R$ 1.500 a R$ 5.000 para criar", "Cada mudança vira um novo pedido, e mais espera", "Dias ou semanas até ficar pronto"] },
    aura: { titulo: "Aura", itens: ["Site simples grátis, para começar", "Sites completos com as melhores IAs a partir de R$ 86,90/mês na promoção de Natal", "Pronto em minutos, e você muda na hora, falando", "Junto: chat com 6 famílias de IA, imagens e vídeos"] },
    creditos: "Vai fazer muitos sites ou sistemas? Créditos do Aura Code a partir de R$ 49,90, que não vencem.",
    nota: "Os valores de agência são faixas comuns no mercado e podem variar.",
    cta: "Criar meu site grátis",
  },
  mais: {
    rotulo: "E tem mais",
    titulo: ["Além do site,", "a Aura ajuda no dia a dia do negócio."],
    sub: "As melhores IAs do mundo numa conversa só, imagens, vídeos e o WhatsApp, tudo na mesma assinatura.",
  },
};

const en: typeof pt = {
  topo: {
    leque: "GPT, Claude, Gemini, Grok, Llama and Mistral in one subscription, working on your website.",
    selo: "New: ask for your website with a WhatsApp voice note",
    titulo: ["Your business with its own website", "in minutes. No developer."],
    sub: "Tell Aura about your business your way, in writing or in a WhatsApp voice note. Aura builds a complete, good-looking website, with prices, photos, a WhatsApp button, bookings or orders, and sends you the link ready to share with customers.",
    cta: "Create my website for free",
    cta2: "How to ask on WhatsApp",
    abaixo: "Free to start, no card · 7-day guarantee on plans",
    pontos: ["No tech skills needed", "Ready in 1 to 3 minutes", "Change it by talking: “make the color green”"],
    demo: {
      selo: "Illustrative example",
      contato: "Aura",
      online: "online",
      audio: "0:18",
      transcricao: "“I want a website for my barbershop, with prices and a way to book.”",
      criando: "🎨 On it! Building your website now. I'll send the link shortly.",
      pronto: "✅ Your website is ready!",
      link: "Joe's Barbershop · view site",
      publicar: "Like it? Reply *publish* and I'll put it online.",
      site: {
        endereco: "joes-barbershop",
        nome: "Joe's Barbershop",
        frase: "Sharp cuts, no waiting.",
        itens: [["Haircut", "$25"], ["Beard", "$18"], ["Cut + beard", "$38"]],
        botao: "Book a time",
        whats: "Chat on WhatsApp",
      },
    },
  },
  negocios: {
    rotulo: "For your business",
    titulo: ["Say it your way.", "Aura delivers the website your customers need."],
    sub: "Pick your line of business and see what you can ask for. These are examples: ask in your own words.",
    voceFala: "You say",
    voceRecebe: "You get",
    nota: "Illustrative examples. The website depends on what you ask and may look different.",
    itens: [
      {
        ramo: "Barbershop and salon",
        pedido: "Make a website for my barbershop with prices and a way for customers to book.",
        recebe: ["Services and prices", "Booking form", "Owner's area, with a password, to see bookings", "WhatsApp button", "Photos of your work"],
        site: { nome: "Joe's Barbershop", frase: "Sharp cuts, no waiting.", itens: [["Haircut", "$25"], ["Beard", "$18"], ["Cut + beard", "$38"]], botao: "Book a time", cor: "#f59e0b" },
      },
      {
        ramo: "Restaurant and snack bar",
        pedido: "I want an online menu for my snack bar to share on WhatsApp, with the items and prices.",
        recebe: ["Menu with photos and prices", "Orders on the site or straight on WhatsApp", "Opening hours and address with a map", "Owner's area to see orders"],
        site: { nome: "Corner Diner", frase: "Hearty food, homemade style.", itens: [["Cheeseburger", "$9"], ["Bacon burger", "$11"], ["Fresh juice", "$4"]], botao: "Order now", cor: "#ef4444" },
      },
      {
        ramo: "Clinic and practice",
        pedido: "I need a website for my physiotherapy practice, with the treatments and a way to request appointments.",
        recebe: ["Treatments explained simply", "Appointment requests with preferred day and time", "About you and your training", "Owner's area with requests"],
        site: { nome: "Move Physio", frase: "Move again, without pain.", itens: [["Assessment", "$60"], ["Session", "$45"], ["10-session pack", "$400"]], botao: "Request a visit", cor: "#14b8a6" },
      },
      {
        ramo: "Shop",
        pedido: "Make a showcase for my clothing shop with the pieces and prices, and customers buy on WhatsApp.",
        recebe: ["Showcase with photos and prices", "“I want this” button that opens WhatsApp with the item name", "New arrivals page", "Easy to update: “add this new piece”"],
        site: { nome: "Flower Studio", frase: "New pieces every week.", itens: [["Midi dress", "$59"], ["Linen top", "$35"], ["Wide-leg pants", "$49"]], botao: "I want this", cor: "#ec4899" },
      },
      {
        ramo: "Services and repairs",
        pedido: "I'm an electrician, I want a website for quote requests and to show my past jobs.",
        recebe: ["Services you offer and the area you cover", "Quote requests that arrive organized", "Photos of past jobs", "WhatsApp button"],
        site: { nome: "Silva Electric", frase: "Safe installs and repairs.", itens: [["Site visit", "$40"], ["Breaker swap", "$75"], ["Shower install", "$60"]], botao: "Get a quote", cor: "#3b82f6" },
      },
      {
        ramo: "Tutors and trainers",
        pedido: "I teach private math lessons, I want a website to promote them and for parents to contact me.",
        recebe: ["How lessons work and the prices", "Interest form", "Parents' frequently asked questions", "WhatsApp button"],
        site: { nome: "Ms. Ana Math", frase: "From test anxiety to good grades.", itens: [["Single lesson", "$30"], ["4 lessons a month", "$110"], ["Test review", "$40"]], botao: "Book a lesson", cor: "#8b5cf6" },
      },
    ],
  },
  passos: {
    rotulo: "How it works",
    titulo: ["Three steps.", "None of them technical."],
    itens: [
      { titulo: "Tell us about your business", texto: "Type in the app or send a WhatsApp voice note, the way you'd tell a friend. In the app you can send your photos and menu too." },
      { titulo: "Aura builds everything", texto: "Before building, Aura plans the whole website: copy, colors, sections and what your customers need to see. It's ready in 1 to 3 minutes." },
      { titulo: "Publish and share the link", texto: "Like it? One tap and it goes online with an address to share with customers. Want a change? Just say it: “swap the top photo”." },
    ],
    chips: ["Works on phones", "Requests saved in the owner's area", "Go back to any earlier version", "Continue on the computer anytime"],
  },
  preco: {
    rotulo: "What it costs",
    titulo: ["Agency websites are expensive.", "With Aura, it fits your month."],
    agencia: { titulo: "Agency or developer", itens: ["Often costs hundreds to thousands of dollars to build", "Every change is a new request, and more waiting", "Days or weeks until it's ready"] },
    aura: { titulo: "Aura", itens: ["Simple website free, to get started", "Complete websites with the best AIs from R$ 86.90/month in the Christmas sale", "Ready in minutes, and you change it instantly by talking", "Included: chat with 6 AI families, images and videos"] },
    creditos: "Building lots of websites or systems? Aura Code credits from R$ 49.90 that never expire.",
    nota: "Agency prices are common market ranges and may vary.",
    cta: "Create my website for free",
  },
  mais: {
    rotulo: "And there's more",
    titulo: ["Beyond the website,", "Aura helps with day-to-day business."],
    sub: "The world's best AIs in one chat, images, videos and WhatsApp, all in the same subscription.",
  },
};

export type SitesCopy = typeof pt;
export const SITES: Record<Lang, SitesCopy> = traduzir("sites", { pt, en });
