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
import { converter, type Moeda } from "./moedas";
import type { LangBase as Lang } from "./idiomas";
import { BASE, NATAL, natalAtivo } from "./natal";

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

/** Segundos de `de` a `ate` (as durações que a fal aceita, conferidas em 28/12/2026 na especificação de cada IA). */
const faixa = (de: number, ate: number) => Array.from({ length: ate - de + 1 }, (_, k) => de + k);

export const MODELOS_STUDIO: ModeloStudio[] = [
  {
    id: "seedance-fast",
    nome: "Seedance 2.0",
    empresa: "ByteDance",
    endpoints: { texto: "bytedance/seedance-2.0/fast/text-to-video", imagem: "bytedance/seedance-2.0/fast/image-to-video" },
    duracoes: faixa(4, 15),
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
    duracoes: faixa(4, 30),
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
    duracoes: faixa(3, 15),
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

// ---------------------------------------------------------------- Imagens (Nano Banana, do Google)

/**
 * Modelos de imagem no fal.ai (preços conferidos em fal.ai/models/<id>/llms.txt em 13/12/2026):
 * Nano Banana Pro US$ 0,15 por imagem (4K custa o dobro); Nano Banana US$ 0,0398 por imagem.
 * Créditos por imagem = custo / US$ 0,10, para cima: Pro 2 (4K: 3), Nano Banana 1.
 */
export type ModeloImagemId = "nano-banana-pro" | "nano-banana";
export type FormatoImagem = "1:1" | "16:9" | "9:16" | "4:5" | "3:4" | "4:3";
export type Resolucao = "1K" | "2K" | "4K";

export type ModeloImagem = {
  id: ModeloImagemId;
  nome: string;
  empresa: string;
  endpoints: { criar: string; editar: string };
  usdPorImagem: number;
  /** Resoluções aceitas; 4K custa o dobro no Pro. */
  resolucoes: Resolucao[];
  desc: Record<Lang, string>;
  selo?: Record<Lang, string>;
};

export const MODELOS_IMAGEM: ModeloImagem[] = [
  {
    id: "nano-banana-pro",
    nome: "Nano Banana Pro",
    empresa: "Google",
    endpoints: { criar: "fal-ai/nano-banana-pro", editar: "fal-ai/nano-banana-pro/edit" },
    usdPorImagem: 0.15,
    resolucoes: ["1K", "2K", "4K"],
    desc: { pt: "O melhor para foto de produto, texto dentro da imagem e edição fiel.", en: "Best for product shots, text inside images and faithful edits." },
    selo: { pt: "Máxima qualidade", en: "Top quality" },
  },
  {
    id: "nano-banana",
    nome: "Nano Banana",
    empresa: "Google",
    endpoints: { criar: "fal-ai/nano-banana", editar: "fal-ai/nano-banana/edit" },
    usdPorImagem: 0.0398,
    resolucoes: ["1K"],
    desc: { pt: "Rápido e econômico: ótimo para testar ideias e fazer variações.", en: "Fast and affordable: great for testing ideas and variations." },
    selo: { pt: "Econômico", en: "Budget" },
  },
];

export const FORMATOS_IMAGEM: FormatoImagem[] = ["1:1", "16:9", "9:16", "4:5", "3:4", "4:3"];
export const MAX_IMAGENS_POR_PEDIDO = 4;
/** Fotos de referência aceitas na edição (cada uma até LIMITE_IMAGEM_BYTES). */
export const MAX_REFERENCIAS = 3;

export const modeloImagem = (id: string) => MODELOS_IMAGEM.find((m) => m.id === id);

/** Créditos de um pedido de imagens: por imagem, sempre para cima. */
export function creditosDaImagem(m: ModeloImagem, quantidade: number, resolucao: Resolucao = "1K"): number {
  const usd = m.usdPorImagem * (resolucao === "4K" && m.id === "nano-banana-pro" ? 2 : 1);
  return Math.max(1, Math.ceil(usd / USD_POR_CREDITO - 1e-9)) * quantidade;
}

// ---------------------------------------------------------------- Planos do Studio

export type PlanoStudioId = "studio-start" | "studio-criador" | "studio-agencia";
export type PlanoStudio = { id: PlanoStudioId; nome: string; centavos: number; creditos: number; destaque?: boolean; /** Kits de marca (clientes) que dá para cadastrar. */ marcas: number };

/** Planos mensais só do Studio (independentes dos planos de chat). Créditos entram a cada mês pago. */
export const PLANOS_STUDIO: PlanoStudio[] = [
  { id: "studio-start", nome: "Studio Start", centavos: 5990, creditos: 50, marcas: 1 },
  { id: "studio-criador", nome: "Studio Criador", centavos: 14990, creditos: 130, destaque: true, marcas: 3 },
  { id: "studio-agencia", nome: "Studio Agência", centavos: 39990, creditos: 360, marcas: 20 },
];
/**
 * 2.16.0 (pedido do Gui, 25/12): os planos só do Studio voltaram a ser vendidos, na aba Studio dos planos. Pro e Business continuam com créditos
 * (CREDITOS_PLANO em lib/precos.ts). O código continua para quem já assinou. Mude para true para voltar a vender.
 */
export const VENDE_PLANOS_STUDIO = true;
/** Pacote avulso de créditos (qualquer conta, sem assinatura). */
export const PACOTE_STUDIO = { id: "studio-pacote" as const, nome: "Pacote Studio", get centavos(): number { return (natalAtivo() ? NATAL : BASE).pacoteStudio; }, creditos: 30 };
/** Créditos de teste, uma vez por conta: dá para um vídeo no Hailuo 02. */
export const CREDITOS_TESTE = 3;

/** Plano anual: paga 10 meses e leva 12. Os créditos continuam entrando mês a mês (rotina diária). */
export const MESES_PAGOS_NO_ANUAL = 10;
export type CicloStudio = "mensal" | "anual";
export const precoStudio = (p: PlanoStudio, ciclo: CicloStudio) => (ciclo === "anual" ? p.centavos * MESES_PAGOS_NO_ANUAL : p.centavos);
/** precoStudio na moeda de fora (lib/moedas.ts), na menor unidade dela: mensal convertido × meses pagos. */
export const precoStudioNaMoeda = (p: PlanoStudio, ciclo: CicloStudio, moeda: Moeda) => converter(p.centavos, moeda) * (ciclo === "anual" ? MESES_PAGOS_NO_ANUAL : 1);

/** Combinado chat + Studio: Aura Pro (R$ 79,90) + Studio Criador (R$ 149,90) = R$ 229,80, por R$ 209,90. */
export const COMBO_STUDIO = { id: "combo" as const, nome: "Aura Pro + Studio Criador", centavos: 20990, chat: "pro" as const, studio: "studio-criador" as const };

/** Créditos de plano valem 2 meses (acumulam de um mês para o outro). Os de pacote, teste e indicação não vencem. */
export const VALIDADE_CREDITOS_DIAS = 60;
/** Indique e ganhe: quando o indicado faz o primeiro pagamento do Studio, os dois ganham. */
export const CREDITOS_INDICACAO = 10;
/** Saldo abaixo disto mostra o aviso de recarga. */
export const SALDO_BAIXO = 6;

export const planoStudio = (id: string) => PLANOS_STUDIO.find((p) => p.id === id);
export const isPlanoStudio = (v: unknown): v is PlanoStudioId => typeof v === "string" && !!planoStudio(v);

/** Quantos vídeos de 5 s (ou a menor duração) cabem nos créditos, por modelo. Usado nos cards de plano. */
export function videosPorCreditos(creditos: number) {
  return MODELOS_STUDIO.map((m) => {
    const d = m.id === "hailuo" ? 6 : m.id === "veo" ? 8 : 5;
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

// ---------------------------------------------------------------- Extras: vídeo completo, acabamento e ferramentas

/**
 * Custos conferidos no fal.ai em 10/12/2026 (llms.txt de cada um). Créditos sempre cobrem o custo com folga.
 * - Narração: MiniMax Speech 2.8 HD, US$ 0,10 por 1.000 caracteres (texto limitado a 600) → 1 crédito.
 * - Música: Stable Audio 2.5, US$ 0,20 por música → 2 créditos.
 * - Legenda: Auto Subtitle, US$ 0,03 por minuto → 1 crédito.
 * - Montagem (juntar cenas, mixar o som, tela final): ffmpeg do fal, frações de centavo → 1 crédito.
 * - Outro formato: LTX 2.3 Reframe a 720p, US$ 0,10 por segundo → 1 crédito por segundo.
 */
export const EXTRAS_STUDIO = {
  narracao: { creditos: 1, endpoint: "fal-ai/minimax/speech-2.8-hd", maxCaracteres: 600 },
  musica: { creditos: 2, endpoint: "fal-ai/stable-audio-25/text-to-audio" },
  legenda: { creditos: 1, endpoint: "fal-ai/workflow-utilities/auto-subtitle" },
  montagem: { creditos: 1 },
};
export const ENDPOINTS_FERRAMENTAS = {
  juntar: "fal-ai/ffmpeg-api/merge-videos",
  quadro: "fal-ai/ffmpeg-api/extract-frame",
  mixar: "fal-ai/ffmpeg-api/compose",
  reformatar: "fal-ai/ltx-2.3/reframe",
};
export const creditosReformatar = (duracaoSegundos: number) => Math.max(1, Math.ceil(duracaoSegundos - 1e-9));
/** Vídeo completo: de 2 a 5 cenas. */
export const CENAS_MIN = 2;
export const CENAS_MAX = 5;
export const VOZES_NARRACAO = [
  { id: "Wise_Woman", nome: { pt: "Voz feminina", en: "Female voice" } },
  { id: "Deep_Voice_Man", nome: { pt: "Voz masculina", en: "Male voice" } },
] as const;
export type VozId = (typeof VOZES_NARRACAO)[number]["id"];

export type ExtrasProjeto = { legenda: boolean; narracao: string | null; voz: VozId; musica: string | null; telaFinal: boolean };
export type CenaPlano = { ocasiao: OcasiaoId; modelo: ModeloStudioId; pedido: string; duracao: number; usaFoto: boolean };

/** Uma cena com narração ou música sai sem o som próprio (o som do vídeo completo é trocado). */
export function somDaCena(m: ModeloStudio, extras: Pick<ExtrasProjeto, "narracao" | "musica">) {
  return m.som && !extras.narracao && !extras.musica;
}

/** Créditos de um vídeo completo: cenas + extras + montagem (quando junta mais de uma coisa). */
export function creditosProjeto(cenas: { modelo: ModeloStudioId; duracao: number }[], extras: ExtrasProjeto, cenasProntas = 0) {
  let total = 0;
  for (const c of cenas) {
    const m = modeloStudio(c.modelo);
    if (m) total += creditosDoVideo(m, c.duracao, somDaCena(m, extras));
  }
  if (extras.narracao) total += EXTRAS_STUDIO.narracao.creditos;
  if (extras.musica) total += EXTRAS_STUDIO.musica.creditos;
  if (extras.legenda) total += EXTRAS_STUDIO.legenda.creditos;
  if (cenas.length + cenasProntas > 1 || extras.narracao || extras.musica || extras.telaFinal) total += EXTRAS_STUDIO.montagem.creditos;
  return total;
}

/** IA de cada ocasião numa cena. Produto sem foto vai para o Seedance (o Kling brilha animando a foto). */
export function modeloDaOcasiao(o: OcasiaoId, temFoto: boolean): ModeloStudioId {
  const oc = ocasiao(o);
  if (!oc || oc.modelo === "auto") return temFoto ? "kling" : "seedance-fast";
  if (oc.modelo === "kling" && !temFoto) return "seedance-fast";
  return oc.modelo;
}

/** Próxima IA na "versão final" de um rascunho. */
export const VERSAO_FINAL: ModeloStudioId[] = ["seedance-pro", "kling", "seedance-fast", "veo"];

/** Duração válida mais próxima para o modelo (usada na tela e no servidor). */
export function duracaoProxima(modelo: string, d: number) {
  const m = modeloStudio(modelo);
  if (!m) return 5;
  return m.duracoes.reduce((a, b) => (Math.abs(b - d) < Math.abs(a - d) ? b : a), m.duracoes[0]);
}

/** Símbolo de cada IA de vídeo e imagem (public/providers/studio, @lobehub/icons, MIT; marcas das empresas, só para identificar). */
export function logoDaIaStudio(id: string): string {
  if (id.startsWith("seedance")) return "/providers/studio/bytedance-color.svg";
  if (id === "kling") return "/providers/studio/kling-color.svg";
  if (id === "veo") return "/providers/studio/google-color.svg";
  if (id === "hailuo") return "/providers/studio/hailuo-color.svg";
  if (id.startsWith("nano-banana")) return "/providers/studio/nanobanana-color.svg";
  return "/providers/studio/google-color.svg";
}
