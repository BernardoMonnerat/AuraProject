/**
 * Editor do Aura Studio: o "projeto de edição" é só este JSON. A tela e a exportação desenham a partir dele,
 * então o que se vê na prévia é o que sai no arquivo.
 *
 * Trilha principal (clipes): magnética, um clipe depois do outro. O resto (textos, imagens, áudios, legendas)
 * fica livre na linha do tempo, com início e duração próprios.
 */

export type FormatoEd = "9:16" | "16:9" | "1:1" | "4:5";
export const TAMANHO: Record<FormatoEd, { w: number; h: number }> = {
  "9:16": { w: 1080, h: 1920 },
  "16:9": { w: 1920, h: 1080 },
  "1:1": { w: 1080, h: 1080 },
  "4:5": { w: 1080, h: 1350 },
};

export type Filtro = "nenhum" | "vivo" | "quente" | "frio" | "pb" | "vintage" | "drama";
export const FILTROS: Record<Filtro, string> = {
  nenhum: "none",
  vivo: "saturate(1.35) contrast(1.08)",
  quente: "sepia(0.18) saturate(1.2) hue-rotate(-8deg)",
  frio: "saturate(1.05) hue-rotate(12deg) brightness(1.02)",
  pb: "grayscale(1) contrast(1.1)",
  vintage: "sepia(0.45) contrast(0.92) brightness(1.05) saturate(0.8)",
  drama: "contrast(1.3) saturate(0.85) brightness(0.92)",
};
export type Transicao = "corte" | "preto" | "branco" | "zoom" | "deslizar";
export type Ajuste = "preencher" | "caber";
export type Movimento = "nenhum" | "aproximar" | "afastar" | "esquerda" | "direita";

/** Fonte de mídia: link (Studio, arquivo enviado) ou arquivo local ainda não enviado (blob:). `caminho` = arquivo guardado no armazenamento. */
export type Midia = { url: string; caminho?: string | null; nome: string; tipo: "video" | "imagem" | "audio"; duracao: number; largura?: number; altura?: number };

export type Clipe = {
  id: string;
  midia: Midia;
  /** Trecho usado do arquivo, em segundos (imagem: corteIni = 0 e corteFim = duração na tela). */
  corteIni: number;
  corteFim: number;
  velocidade: number;
  volume: number;
  ajuste: Ajuste;
  filtro: Filtro;
  brilho: number; // 0.5 a 1.5
  movimento: Movimento;
  transicao: Transicao; // entrada deste clipe
  /** Tela final da marca: desenhada pelo editor (sem mídia). */
  cartao?: { marcaId: string } | null;
};

export type Animacao = "nenhuma" | "aparecer" | "subir" | "zoom" | "digitar" | "pulsar";
export type FonteTexto = "moderna" | "forte" | "elegante" | "manuscrita" | "maquina";
export const FONTES: Record<FonteTexto, { familia: string; peso: number }> = {
  moderna: { familia: "Inter, 'Segoe UI', system-ui, sans-serif", peso: 700 },
  forte: { familia: "Impact, 'Arial Black', 'Helvetica Neue', sans-serif", peso: 900 },
  elegante: { familia: "Georgia, 'Times New Roman', serif", peso: 600 },
  manuscrita: { familia: "'Brush Script MT', 'Segoe Script', cursive", peso: 400 },
  maquina: { familia: "'Courier New', ui-monospace, monospace", peso: 700 },
};

export type EstiloTexto = {
  fonte: FonteTexto;
  tamanho: number; // em px numa tela de 1080 de largura
  cor: string;
  fundo: string | null;
  contorno: boolean;
  sombra: boolean;
  alinhar: "left" | "center" | "right";
  maiusculas: boolean;
};
export type Texto = { id: string; inicio: number; duracao: number; texto: string; x: number; y: number; estilo: EstiloTexto; animacao: Animacao };
export type Imagem = { id: string; inicio: number; duracao: number; midia: Midia; x: number; y: number; largura: number; opacidade: number; animacao: Animacao };
export type Audio = { id: string; inicio: number; midia: Midia; corteIni: number; duracao: number; volume: number; entrada: number; saida: number };
export type Frase = { id: string; inicio: number; fim: number; texto: string };
export type Legendas = { frases: Frase[]; estilo: EstiloTexto; y: number; destaque: string | null };

export type Edicao = {
  versao: 1;
  titulo: string;
  formato: FormatoEd;
  fundo: string;
  clipes: Clipe[];
  textos: Texto[];
  imagens: Imagem[];
  audios: Audio[];
  legendas: Legendas | null;
};

export const ESTILO_PADRAO: EstiloTexto = { fonte: "moderna", tamanho: 72, cor: "#FFFFFF", fundo: null, contorno: false, sombra: true, alinhar: "center", maiusculas: false };
export const ESTILO_LEGENDA: EstiloTexto = { fonte: "forte", tamanho: 70, cor: "#FFFFFF", fundo: null, contorno: true, sombra: true, alinhar: "center", maiusculas: true };

export const novaEdicao = (formato: FormatoEd = "9:16", titulo = "Meu vídeo"): Edicao => ({ versao: 1, titulo, formato, fundo: "#000000", clipes: [], textos: [], imagens: [], audios: [], legendas: null });
export const novoId = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4);

export function novoClipe(midia: Midia): Clipe {
  const dur = midia.tipo === "imagem" ? 3 : midia.duracao;
  return { id: novoId(), midia, corteIni: 0, corteFim: dur, velocidade: 1, volume: 1, ajuste: "preencher", filtro: "nenhum", brilho: 1, movimento: midia.tipo === "imagem" ? "aproximar" : "nenhum", transicao: "corte", cartao: null };
}
export function clipeCartao(marcaId: string): Clipe {
  return { ...novoClipe({ url: "", nome: "Tela final", tipo: "imagem", duracao: 3 }), cartao: { marcaId }, movimento: "nenhum", transicao: "preto" };
}

/** Duração do clipe na linha do tempo. */
export const durClipe = (c: Clipe) => Math.max(0.1, (c.corteFim - c.corteIni) / c.velocidade);

/** Onde cada clipe começa na linha do tempo. */
export function posicoes(clipes: Clipe[]) {
  let t = 0;
  return clipes.map((c) => {
    const ini = t;
    t += durClipe(c);
    return { clipe: c, inicio: ini, fim: t };
  });
}
export function duracaoTotal(e: Edicao) {
  const base = posicoes(e.clipes).at(-1)?.fim ?? 0;
  const extras = [...e.textos, ...e.imagens].map((x) => x.inicio + x.duracao).concat(e.audios.map((a) => a.inicio + a.duracao), (e.legendas?.frases ?? []).map((f) => f.fim));
  return Math.max(base, ...extras, 0);
}
export function clipeEm(e: Edicao, t: number) {
  return posicoes(e.clipes).find((p) => t >= p.inicio && t < p.fim) ?? null;
}

/** Corta o clipe em dois no tempo `t` da linha do tempo. */
export function dividir(e: Edicao, t: number): Edicao {
  const p = clipeEm(e, t);
  if (!p) return e;
  const dentro = (t - p.inicio) * p.clipe.velocidade;
  if (dentro < 0.1 || p.clipe.corteFim - p.clipe.corteIni - dentro < 0.1) return e;
  const a = { ...p.clipe, corteFim: p.clipe.corteIni + dentro };
  const b = { ...p.clipe, id: novoId(), corteIni: p.clipe.corteIni + dentro, transicao: "corte" as const };
  const i = e.clipes.findIndex((c) => c.id === p.clipe.id);
  return { ...e, clipes: [...e.clipes.slice(0, i), a, b, ...e.clipes.slice(i + 1)] };
}

export const TEXTOS_PRONTOS: { id: string; nome: { pt: string; en: string }; texto: { pt: string; en: string }; y: number; estilo: Partial<EstiloTexto>; animacao: Animacao }[] = [
  { id: "titulo", nome: { pt: "Título", en: "Title" }, texto: { pt: "Seu título aqui", en: "Your title here" }, y: 0.3, estilo: { tamanho: 96, fonte: "forte", maiusculas: true }, animacao: "zoom" },
  { id: "subtitulo", nome: { pt: "Subtítulo", en: "Subtitle" }, texto: { pt: "Um detalhe importante", en: "An important detail" }, y: 0.4, estilo: { tamanho: 56 }, animacao: "subir" },
  { id: "chamada", nome: { pt: "Chamada", en: "Call to action" }, texto: { pt: "Peça já pelo WhatsApp", en: "Order now on WhatsApp" }, y: 0.78, estilo: { tamanho: 60, fundo: "#2563EB", sombra: false }, animacao: "pulsar" },
  { id: "preco", nome: { pt: "Preço", en: "Price" }, texto: { pt: "R$ 29,90", en: "$9.99" }, y: 0.62, estilo: { tamanho: 110, fonte: "forte", cor: "#FACC15", contorno: true }, animacao: "zoom" },
  { id: "etiqueta", nome: { pt: "Etiqueta", en: "Tag" }, texto: { pt: "NOVIDADE", en: "NEW" }, y: 0.14, estilo: { tamanho: 44, fundo: "#EF4444", sombra: false, maiusculas: true }, animacao: "aparecer" },
  { id: "elegante", nome: { pt: "Elegante", en: "Elegant" }, texto: { pt: "Feito com carinho", en: "Made with care" }, y: 0.5, estilo: { tamanho: 76, fonte: "elegante" }, animacao: "aparecer" },
  { id: "manuscrito", nome: { pt: "Manuscrito", en: "Handwritten" }, texto: { pt: "Você merece", en: "You deserve it" }, y: 0.5, estilo: { tamanho: 96, fonte: "manuscrita", cor: "#FDE68A" }, animacao: "aparecer" },
  { id: "maquina", nome: { pt: "Máquina de escrever", en: "Typewriter" }, texto: { pt: "Você sabia?", en: "Did you know?" }, y: 0.22, estilo: { tamanho: 64, fonte: "maquina" }, animacao: "digitar" },
];

/** Agrupa palavras com tempo em frases curtas de legenda (estilo Reels). */
export function frasesDePalavras(palavras: { inicio: number; fim: number; texto: string }[], porFrase = 3): Frase[] {
  const out: Frase[] = [];
  for (let i = 0; i < palavras.length; i += porFrase) {
    const g = palavras.slice(i, i + porFrase);
    out.push({ id: novoId(), inicio: g[0].inicio, fim: g[g.length - 1].fim, texto: g.map((w) => w.texto.trim()).join(" ") });
  }
  return out;
}

/** Confere um JSON vindo do servidor/arquivo; devolve null se não parece uma edição. */
export function lerEdicao(x: unknown): Edicao | null {
  if (!x || typeof x !== "object") return null;
  const e = x as Edicao;
  if (e.versao !== 1 || !Array.isArray(e.clipes) || !TAMANHO[e.formato]) return null;
  return { ...novaEdicao(e.formato, e.titulo), ...e, textos: e.textos ?? [], imagens: e.imagens ?? [], audios: e.audios ?? [], legendas: e.legendas ?? null };
}
