import type { Lang } from "./idiomas";
import { traduzir } from "./i18n";

/**
 * Textos das seções novas da página inicial (layout em vitrine, 1.8.0): topo com as IAs flutuando,
 * "economize", carrossel de modelos, chamada do Studio, garantia, tabela "por que a Aura" e segurança.
 * Regra do site: só anunciar o que a Aura faz hoje. Nada de números de usuários, notas ou depoimentos inventados.
 */
const pt = {
  topo: {
    selos: [
      { grande: "6", pequeno: "famílias de IA" },
      { grande: "Pix", pequeno: "em reais" },
      { grande: "7 dias", pequeno: "de garantia" },
    ],
    titulo: ["Todas as melhores IAs do mundo.", "Numa assinatura só."],
    sub: "GPT, Claude, Gemini, Grok, Llama e Mistral integradas numa conversa só, por menos do que custa o ChatGPT sozinho. A Aura escolhe a melhor IA para cada pedido e ainda cria imagens, vídeos e o site do seu negócio.",
    subCurto: "GPT, Claude, Gemini e mais, integradas numa conversa só. Por menos que o ChatGPT sozinho.",
    chips: [
      { icone: "chat", titulo: "Conversar e pesquisar", texto: "A melhor IA para cada pedido", href: "#em-uso-titulo" },
      { icone: "imagem", titulo: "Imagens e vídeos", texto: "Nano Banana, Veo, Kling", href: "#imagens-titulo" },
      { icone: "site", titulo: "Site do seu negócio", texto: "Pedindo por texto ou áudio", href: "#sites" },
      { icone: "whats", titulo: "Aura no WhatsApp", texto: "Pergunte de qualquer lugar", href: "#whatsapp-titulo" },
    ],
    ancora: "R$ 631/mês separado",
    precoAntes: "a partir de",
    preco: "R$ 99,90/mês",
    cta: "Começar grátis",
    abaixo: "Grátis para começar, sem cartão · 7 dias de garantia nos planos",
    janela: "Aura · nova conversa",
  },
  barra: { ancora: "R$ 631/mês separado", antes: "A partir de", preco: "R$ 99,90", depois: "/mês no plano anual", cta: "Ver planos" },
  economize: {
    titulo: ["Economize mais de", "{valor} por ano"],
    sub: "Não pague cada IA separadamente. Com a Aura Pro, você usa todas pelo preço de uma.",
    total: "Total por mês",
    aura: "Aura Pro",
    precoAura: "R$ 109,90",
    porMes: "/mês",
    ouAnual: "ou R$ 99,90/mês no anual",
    nota: "Valores aproximados por mês de cada assinatura, com dólar e IOF. Os preços de cada empresa podem mudar; confira nos sites oficiais. Os limites de uso de cada plano são diferentes.",
  },
  modelos: {
    rotulo: "Modelos",
    titulo: ["As mentes", "que trabalham para você"],
    sub: "Seis famílias de IA, sempre nas versões mais recentes. A Aura escolhe entre elas a cada pergunta.",
    antes: "Anterior",
    depois: "Próximo",
    lista: [
      { id: "openai", modelo: "GPT-6.3", texto: "Bom em quase tudo: raciocínio, textos e código. É o mais versátil da turma." },
      { id: "anthropic", modelo: "Claude Fable 5.2", texto: "Análise cuidadosa, textos naturais e código. Ótimo para contratos e documentos longos." },
      { id: "google", modelo: "Gemini 4", texto: "Lê documentos enormes de uma vez e entende imagens. Ideal para relatórios e pesquisas." },
      { id: "xai", modelo: "Grok 4.7", texto: "Rápido e direto ao ponto, bom de conversa e de ideias." },
      { id: "meta", modelo: "Llama 4 Maverick", texto: "Rápido e econômico para as tarefas do dia a dia." },
      { id: "mistral", modelo: "Mistral Large 4", texto: "Leve e eficiente, com boas respostas em vários idiomas." },
    ],
  },
  studio: {
    rotulo: "Aura Studio",
    titulo: ["Descreva a ideia.", "A Aura faz o vídeo."],
    sub: "Escreva o que quer, em poucas palavras. A Aura melhora o pedido, escolhe o modelo de vídeo e entrega pronto para Reels, TikTok e anúncios.",
    pedido: "Vídeo de 8 segundos de um café sendo servido, luz da manhã, para o Instagram",
    gerar: "Gerar vídeo",
    cta: "Conhecer o Studio",
    chips: ["Veo 3.1", "Kling 3.0", "Seedance 2.0", "Hailuo 02"],
    usos: ["Reels e TikTok", "Anúncio de produto", "Pessoa falando", "Cena de cinema"],
  },
  garantia: {
    numero: "7",
    sobre: "dias de garantia",
    titulo: "Teste por 7 dias sem risco.",
    texto: "Se não fizer sentido para você, devolvemos 100% do valor pago, sem perguntas.",
  },
  porque: {
    rotulo: "Comparação",
    titulo: ["Por que a Aura", "e não uma IA só?"],
    sub: "Assinar uma IA só é ficar com a opinião de uma IA só.",
    colunas: ["", "Aura", "Uma IA só"],
  },
  seguranca: {
    rotulo: "Segurança",
    titulo: ["Seus dados", "continuam seus."],
    sub: "Conversas, arquivos e pagamentos tratados com cuidado, seguindo a LGPD.",
    cards: [
      { titulo: "Só você vê as suas conversas", texto: "Cada conta enxerga apenas o que é dela. Nem outros usuários, nem a equipe da empresa ao lado." },
      { titulo: "Exporte ou apague tudo", texto: "Baixe as suas conversas ou apague a sua conta e os seus dados com um clique, quando quiser." },
      { titulo: "Pagamento pelo Mercado Pago", texto: "Pix ou cartão processados pelo Mercado Pago, em reais. A Aura não guarda o número do seu cartão." },
    ],
  },
};

const en: typeof pt = {
  topo: {
    selos: [
      { grande: "6", pequeno: "AI families" },
      { grande: "Pix", pequeno: "in reais" },
      { grande: "7 days", pequeno: "guarantee" },
    ],
    titulo: ["All the world's best AIs.", "One subscription."],
    sub: "GPT, Claude, Gemini, Grok, Llama and Mistral integrated in one conversation, for less than ChatGPT alone. Aura picks the best AI for each request and also makes images, videos and your business website.",
    subCurto: "GPT, Claude, Gemini and more, integrated in one conversation. For less than ChatGPT alone.",
    chips: [
      { icone: "chat", titulo: "Chat and research", texto: "The best AI for each request", href: "#em-uso-titulo" },
      { icone: "imagem", titulo: "Images and videos", texto: "Nano Banana, Veo, Kling", href: "#imagens-titulo" },
      { icone: "site", titulo: "Your business website", texto: "Ask by text or voice note", href: "#sites" },
      { icone: "whats", titulo: "Aura on WhatsApp", texto: "Ask from anywhere", href: "#whatsapp-titulo" },
    ],
    ancora: "R$ 631/mo separately",
    precoAntes: "from",
    preco: "R$ 99.90/mo",
    cta: "Start free",
    abaixo: "Free to start, no card · 7-day guarantee on paid plans",
    janela: "Aura · new chat",
  },
  barra: { ancora: "R$ 631/mo separately", antes: "From", preco: "R$ 99.90", depois: "/mo billed yearly", cta: "See plans" },
  economize: {
    titulo: ["Save more than", "{valor} a year"],
    sub: "Stop paying for each AI separately. With Aura Pro you use all of them for the price of one.",
    total: "Total per month",
    aura: "Aura Pro",
    precoAura: "R$ 109.90",
    porMes: "/mo",
    ouAnual: "or R$ 99.90/mo billed yearly",
    nota: "Approximate monthly price of each subscription in Brazil, with exchange rate and IOF tax. Prices may change; check the official sites. Usage limits differ between plans.",
  },
  modelos: {
    rotulo: "Models",
    titulo: ["The minds", "working for you"],
    sub: "Six AI families, always on their latest versions. Aura chooses among them on every question.",
    antes: "Previous",
    depois: "Next",
    lista: [
      { id: "openai", modelo: "GPT-6.3", texto: "Good at almost everything: reasoning, writing and code. The most versatile of the group." },
      { id: "anthropic", modelo: "Claude Fable 5.2", texto: "Careful analysis, natural writing and code. Great for contracts and long documents." },
      { id: "google", modelo: "Gemini 4", texto: "Reads huge documents at once and understands images. Ideal for reports and research." },
      { id: "xai", modelo: "Grok 4.7", texto: "Fast and to the point, good for conversation and ideas." },
      { id: "meta", modelo: "Llama 4 Maverick", texto: "Fast and affordable for everyday tasks." },
      { id: "mistral", modelo: "Mistral Large 4", texto: "Light and efficient, with good answers in many languages." },
    ],
  },
  studio: {
    rotulo: "Aura Studio",
    titulo: ["Describe the idea.", "Aura makes the video."],
    sub: "Write what you want in a few words. Aura improves the request, picks the video model and delivers it ready for Reels, TikTok and ads.",
    pedido: "8-second video of coffee being poured, morning light, for Instagram",
    gerar: "Generate video",
    cta: "Discover Studio",
    chips: ["Veo 3.1", "Kling 3.0", "Seedance 2.0", "Hailuo 02"],
    usos: ["Reels & TikTok", "Product ad", "Person talking", "Cinematic scene"],
  },
  garantia: {
    numero: "7",
    sobre: "day guarantee",
    titulo: "Try it for 7 days, risk free.",
    texto: "If it's not for you, we refund 100% of what you paid, no questions asked.",
  },
  porque: {
    rotulo: "Comparison",
    titulo: ["Why Aura", "and not a single AI?"],
    sub: "Subscribing to one AI means living with one AI's opinion.",
    colunas: ["", "Aura", "A single AI"],
  },
  seguranca: {
    rotulo: "Security",
    titulo: ["Your data", "stays yours."],
    sub: "Conversations, files and payments handled with care, following Brazil's LGPD.",
    cards: [
      { titulo: "Only you see your chats", texto: "Each account only sees what belongs to it. Not other users, not the company next door." },
      { titulo: "Export or delete everything", texto: "Download your conversations or delete your account and data in one click, whenever you want." },
      { titulo: "Payments by Mercado Pago", texto: "Pix or card processed by Mercado Pago, in reais. Aura never stores your card number." },
    ],
  },
};

export type Vitrine = typeof pt;
export const VITRINE: Record<Lang, Vitrine> = traduzir("vitrine", { pt, en });
