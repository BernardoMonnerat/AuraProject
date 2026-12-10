/**
 * Aura Studio: vídeos com IA. Fonte única de modelos, créditos e planos do Studio (site, app e servidor).
 *
 * Como o preço fecha com lucro:
 * - 1 crédito = US$ 0,10 de custo de IA no fal.ai. Cada vídeo gasta créditos = custo em US$ / 0,10, arredondado para cima.
 * - O plano mais barato por crédito (Agência) cobra R$ 1,11 por crédito. No pior caso (todo crédito usado),
 *   o crédito custa R$ 0,65 (dólar de R$ 5,70 + 10% de folga + 4% de IOF/câmbio) e as taxas e impostos levam 11%.
 *   Sobra pelo menos 30% de lucro em todo plano, mesmo se o assinante gastar tudo. Conta em scripts/precificacao-studio.mjs.
 * - Preços dos modelos conferidos nos arquivos oficiais do fal.ai (fal.ai/models/<id>/llms.txt) em 10/12/2026.
 *   Se o fal.ai mudar um preço, mude só `usdPorSegundo` aqui: os créditos se ajustam sozinhos.
 */
import type { Lang } from "./landing-copy";

export const USD_POR_CREDITO = 0.1;

export type ModeloStudioId = "hailuo" | "seedance-fast" | "seedance-pro" | "kling" | "veo";
export type Formato = "9:16" | "16:9" | "1:1";

export type ModeloStudio = {
  id: ModeloStudioId;
  nome: string;
  empresa: string;
  /** Endereço do modelo no fal.ai: texto→vídeo e imagem→vídeo. */
  endpoints: { texto: string; imagem: string };
  /** Durações oferecidas na tela (segundos). */
  duracoes: number[];
  formatos: Formato[];
  /** Pode gerar som junto (fala, efeitos, música). */
  som: boolean;
  /** Custo por segundo em US$ (720p ou a resolução padrão do modelo), com e sem som. */
  usdPorSegundo: { comSom: number; semSom: number };
  resolucao: string;
  desc: Record<Lang, string>;
  selo?: Record<Lang, string>;
};

export const MODELOS_STUDIO: ModeloStudio[] = [
  {
    id: "seedance-fast",
    nome: "Seedance 2.0",
    empresa: "ByteDance",
    endpoints: { texto: "bytedance/seedance-2.0/fast/text-to-video", imagem: "bytedance/seedance-2.0/fast/image-to-video" },
    duracoes: [5, 10],
    formatos: ["9:16", "16:9", "1:1"],
    som: true,
    usdPorSegundo: { comSom: 0.2419, semSom: 0.2419 }, // mesmo preço com ou sem som
    resolucao: "720p",
    desc: { pt: "Equilíbrio entre qualidade e preço. Bom para Reels e anúncios, com som.", en: "Balance of quality and price. Great for Reels and ads, with sound." },
    selo: { pt: "Recomendado", en: "Recommended" },
  },
  {
    id: "seedance-pro",
    nome: "Seedance 2.5",
    empresa: "ByteDance",
    endpoints: { texto: "bytedance/seedance-2.5/us/text-to-video", imagem: "bytedance/seedance-2.5/us/image-to-video" },
    duracoes: [5, 10],
    formatos: ["9:16", "16:9", "1:1"],
    som: true,
    usdPorSegundo: { comSom: 0.473, semSom: 0.473 },
    resolucao: "720p",
    desc: { pt: "A versão mais nova do Seedance: movimento mais natural e cenas com mais detalhe.", en: "The newest Seedance: more natural motion and more detailed scenes." },
    selo: { pt: "Máxima qualidade", en: "Top quality" },
  },
  {
    id: "kling",
    nome: "Kling 3.0",
    empresa: "Kuaishou",
    endpoints: { texto: "fal-ai/kling-video/v3/pro/text-to-video", imagem: "fal-ai/kling-video/v3/pro/image-to-video" },
    duracoes: [5, 10],
    formatos: ["9:16", "16:9", "1:1"],
    som: true,
    usdPorSegundo: { comSom: 0.168, semSom: 0.112 },
    resolucao: "1080p",
    desc: { pt: "Ótimo para dar vida a uma foto: produto girando, pessoa andando, câmera em movimento.", en: "Great for bringing a photo to life: spinning products, people walking, moving camera." },
  },
  {
    id: "veo",
    nome: "Veo 3.1",
    empresa: "Google",
    endpoints: { texto: "fal-ai/veo3.1/fast", imagem: "fal-ai/veo3.1/fast/image-to-video" },
    duracoes: [4, 6, 8],
    formatos: ["9:16", "16:9"],
    som: true,
    usdPorSegundo: { comSom: 0.15, semSom: 0.1 },
    resolucao: "720p",
    desc: { pt: "O melhor em pessoas falando: diálogo, voz e som ambiente sincronizados.", en: "Best for people talking: dialogue, voice and ambient sound in sync." },
  },
  {
    id: "hailuo",
    nome: "Hailuo 02",
    empresa: "MiniMax",
    endpoints: { texto: "fal-ai/minimax/hailuo-02/standard/text-to-video", imagem: "fal-ai/minimax/hailuo-02/standard/image-to-video" },
    duracoes: [6, 10],
    formatos: ["16:9"],
    som: false,
    usdPorSegundo: { comSom: 0.045, semSom: 0.045 },
    resolucao: "768p",
    desc: { pt: "O mais econômico. Bom para testar ideias e fazer rascunhos rápidos.", en: "The most affordable. Good for testing ideas and quick drafts." },
    selo: { pt: "Econômico", en: "Budget" },
  },
];

export const modeloStudio = (id: string) => MODELOS_STUDIO.find((m) => m.id === id);

/** Créditos que um vídeo gasta. Sempre arredonda para cima: o Guilherme nunca paga a diferença. */
export function creditosDoVideo(m: ModeloStudio, duracao: number, som: boolean): number {
  const usd = (som && m.som ? m.usdPorSegundo.comSom : m.usdPorSegundo.semSom) * duracao;
  return Math.max(1, Math.ceil(usd / USD_POR_CREDITO - 1e-9));
}

/**
 * Aura Auto: escolhe o modelo pelo pedido, como o chat escolhe a IA.
 * Fala/diálogo → Veo; foto para animar → Kling; "rascunho/barato/teste" → Hailuo; o resto → Seedance 2.0.
 */
export function escolherModeloStudio(pedido: string, temImagem: boolean): ModeloStudioId {
  const t = pedido.toLowerCase();
  if (/\b(fala|falando|diz|dizendo|di[aá]logo|conversa|entrevista|narra|says|saying|talk|talking|dialogue|speech)\b/.test(t)) return "veo";
  if (/\b(rascunho|teste|barato|simples|draft|test|cheap)\b/.test(t)) return "hailuo";
  if (temImagem) return "kling";
  return "seedance-fast";
}

// ---------------------------------------------------------------- Planos do Studio

export type PlanoStudioId = "studio-start" | "studio-criador" | "studio-agencia";
export type PlanoStudio = { id: PlanoStudioId; nome: string; centavos: number; creditos: number; destaque?: boolean };

/** Planos mensais só do Studio (independentes dos planos de chat). Créditos entram a cada mês pago. */
export const PLANOS_STUDIO: PlanoStudio[] = [
  { id: "studio-start", nome: "Studio Start", centavos: 5990, creditos: 50 },
  { id: "studio-criador", nome: "Studio Criador", centavos: 14990, creditos: 130, destaque: true },
  { id: "studio-agencia", nome: "Studio Agência", centavos: 39990, creditos: 360 },
];
/** Pacote avulso de créditos (qualquer conta, sem assinatura). */
export const PACOTE_STUDIO = { id: "studio-pacote" as const, nome: "Pacote Studio", centavos: 3990, creditos: 30 };
/** Créditos de teste, uma vez por conta: dá para um vídeo no Hailuo 02. */
export const CREDITOS_TESTE = 3;

export const planoStudio = (id: string) => PLANOS_STUDIO.find((p) => p.id === id);
export const isPlanoStudio = (v: unknown): v is PlanoStudioId => typeof v === "string" && !!planoStudio(v);

/** Quantos vídeos de 5 s (ou a menor duração) cabem nos créditos, por modelo. Usado nos cards de plano. */
export function videosPorCreditos(creditos: number) {
  return MODELOS_STUDIO.map((m) => {
    const d = m.id === "hailuo" ? 6 : m.duracoes[0] === 4 ? 8 : 5;
    const c = creditosDoVideo(m, d, true);
    return { id: m.id, nome: m.nome, duracao: d, creditos: c, videos: Math.floor(creditos / c) };
  });
}

export const LIMITE_PEDIDO = 1500;
/** A foto vai junto no pedido (o navegador reduz para 1280 px antes). A Vercel aceita até 4,5 MB por pedido. */
export const LIMITE_IMAGEM_BYTES = 3 * 1024 * 1024;

/**
 * Ocasiões do Studio: em vez de escolher a IA, a pessoa diz para que é o vídeo
 * e a Aura já deixa a melhor IA, o formato, a duração e o som certos para aquilo.
 */
type Bi = { pt: string; en: string };
export type OcasiaoId = "auto" | "reels" | "produto" | "fala" | "cinema" | "rascunho";
export type Ocasiao = {
  id: OcasiaoId;
  nome: Bi;
  desc: Bi;
  porque: Bi;
  modelo: ModeloStudioId | "auto";
  formato: Formato;
  duracao: number;
  som: boolean;
  pedeFoto?: boolean;
  exemplo: Bi;
};

export const OCASIOES: Ocasiao[] = [
  {
    id: "auto",
    nome: { pt: "A Aura decide", en: "Let Aura decide" },
    desc: { pt: "Escreva o que quer e a Aura escolhe a IA", en: "Write what you want and Aura picks the AI" },
    porque: { pt: "A Aura lê o seu pedido: se tem fala vai para o Veo, se tem foto para o Kling, se é rascunho para o Hailuo e o resto para o Seedance.", en: "Aura reads your request: speech goes to Veo, photos to Kling, drafts to Hailuo and everything else to Seedance." },
    modelo: "auto", formato: "9:16", duracao: 5, som: true,
    exemplo: { pt: "Xícara de café fumegando numa mesa de madeira, luz da manhã entrando pela janela, câmera se aproximando devagar", en: "Steaming coffee cup on a wooden table, morning light through the window, camera slowly pushing in" },
  },
  {
    id: "reels",
    nome: { pt: "Reels e TikTok", en: "Reels & TikTok" },
    desc: { pt: "Vertical, com movimento e som", en: "Vertical, with motion and sound" },
    porque: { pt: "O Seedance 2.0 tem o melhor movimento de câmera pelo preço e já gera som junto. Ideal para vídeos curtos que prendem nos primeiros segundos.", en: "Seedance 2.0 has the best camera motion for the price and generates sound too. Great for short videos that hook in the first seconds." },
    modelo: "seedance-fast", formato: "9:16", duracao: 5, som: true,
    exemplo: { pt: "Pessoa abrindo uma caixa de presente e confetes coloridos explodindo, câmera girando em volta, ritmo rápido", en: "Person opening a gift box as colorful confetti bursts out, camera orbiting, fast pace" },
  },
  {
    id: "produto",
    nome: { pt: "Anúncio de produto", en: "Product ad" },
    desc: { pt: "Envie a foto e o produto ganha vida", en: "Upload the photo and bring the product to life" },
    porque: { pt: "O Kling 3.0 é o mais fiel à foto enviada: mantém a forma, o rótulo e as cores do produto, em 1080p.", en: "Kling 3.0 is the most faithful to your photo: it keeps the product's shape, label and colors, in 1080p." },
    modelo: "kling", formato: "9:16", duracao: 5, som: false, pedeFoto: true,
    exemplo: { pt: "O produto gira devagar sobre um pedestal, luz de estúdio suave, fundo limpo, reflexos discretos", en: "The product slowly rotates on a pedestal, soft studio light, clean background, subtle reflections" },
  },
  {
    id: "fala",
    nome: { pt: "Pessoa falando", en: "Person talking" },
    desc: { pt: "Fala com boca sincronizada", en: "Speech with lip sync" },
    porque: { pt: "O Veo 3.1, do Google, é o melhor em voz: a boca acompanha a fala e o som sai junto com o vídeo.", en: "Google's Veo 3.1 is the best at voice: lips follow the speech and the sound comes with the video." },
    modelo: "veo", formato: "9:16", duracao: 8, som: true,
    exemplo: { pt: "Mulher sorrindo olha para a câmera numa cafeteria e diz: \"Hoje eu vou te mostrar o meu segredo para acordar com energia\"", en: "Smiling woman looks at the camera in a coffee shop and says: \"Today I'll show you my secret to waking up with energy\"" },
  },
  {
    id: "cinema",
    nome: { pt: "Cena de cinema", en: "Cinematic scene" },
    desc: { pt: "Qualidade máxima, para impressionar", en: "Top quality, to impress" },
    porque: { pt: "O Seedance 2.5 é o topo de linha: mais detalhe, luz realista e cenas longas coerentes. Custa mais, então use para a peça principal.", en: "Seedance 2.5 is top of the line: more detail, realistic light and coherent long shots. It costs more, so use it for your hero piece." },
    modelo: "seedance-pro", formato: "16:9", duracao: 5, som: true,
    exemplo: { pt: "Drone sobrevoando um vale com neblina ao nascer do sol, rio brilhando, plano aberto e lento, estilo filme", en: "Drone flying over a misty valley at sunrise, shimmering river, slow wide shot, film look" },
  },
  {
    id: "rascunho",
    nome: { pt: "Rascunho rápido", en: "Quick draft" },
    desc: { pt: "Testar a ideia gastando pouco", en: "Test the idea cheaply" },
    porque: { pt: "O Hailuo 02 é o mais barato (3 créditos). Use para testar a ideia antes de gastar com uma IA mais cara.", en: "Hailuo 02 is the cheapest (3 credits). Use it to test an idea before spending on a pricier AI." },
    modelo: "hailuo", formato: "16:9", duracao: 6, som: false,
    exemplo: { pt: "Cachorro correndo na praia ao pôr do sol, câmera acompanhando de lado", en: "Dog running on the beach at sunset, camera tracking from the side" },
  },
];
export const ocasiao = (id: string) => OCASIOES.find((o) => o.id === id);
