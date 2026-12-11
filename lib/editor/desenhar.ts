/**
 * Desenha um quadro da edição no tempo `t`. Usado na prévia (com <video>) e na exportação (com quadros decodificados),
 * para que a prévia e o arquivo final sejam iguais.
 */
import { FILTROS, FONTES, TAMANHO, posicoes, type Animacao, type Clipe, type Edicao, type EstiloTexto } from "./modelo";

type Ctx = CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D;
export type Fonte = CanvasImageSource & { width?: number; height?: number; videoWidth?: number; videoHeight?: number; naturalWidth?: number; naturalHeight?: number };
export type Marca = { id: string; nome: string; contato: string | null; cor: string; cor2: string; logo: string | null };
export type Recursos = {
  /** Quadro do clipe: elemento de vídeo, imagem ou canvas decodificado. */
  quadro: (clipe: Clipe, tempoFonte: number) => Fonte | null;
  imagem: (url: string) => Fonte | null;
  marca: (id: string) => Marca | null;
  marcaDagua: boolean;
  /** Prévia parada: textos e imagens aparecem inteiros, sem a animação de entrada e saída. */
  semAnimacao?: boolean;
};

const DUR_TRANS = 0.4;
const tamanhoDe = (f: Fonte) => ({ w: f.videoWidth || f.naturalWidth || (f.width as number) || 1, h: f.videoHeight || f.naturalHeight || (f.height as number) || 1 });
const easeOut = (x: number) => 1 - Math.pow(1 - Math.min(1, Math.max(0, x)), 3);

function desenharFonte(ctx: Ctx, f: Fonte, W: number, H: number, c: Clipe, progresso: number, escalaExtra = 1, dx = 0) {
  const { w, h } = tamanhoDe(f);
  const k = c.ajuste === "preencher" ? Math.max(W / w, H / h) : Math.min(W / w, H / h);
  let s = k * escalaExtra;
  let ox = 0;
  if (c.movimento === "aproximar") s *= 1 + 0.12 * progresso;
  if (c.movimento === "afastar") s *= 1.12 - 0.12 * progresso;
  if (c.movimento === "esquerda" || c.movimento === "direita") {
    s *= 1.12;
    ox = (c.movimento === "esquerda" ? -1 : 1) * (progresso - 0.5) * W * 0.08;
  }
  const dw = w * s;
  const dh = h * s;
  ctx.filter = `${FILTROS[c.filtro]}${c.brilho !== 1 ? ` brightness(${c.brilho})` : ""}`.replace("none ", "");
  if (ctx.filter === "none") ctx.filter = "none";
  ctx.drawImage(f, (W - dw) / 2 + ox + dx, (H - dh) / 2, dw, dh);
  ctx.filter = "none";
}

function desenharCartao(ctx: Ctx, W: number, H: number, m: Marca | null, logo: Fonte | null) {
  const base = Math.min(W, H);
  ctx.fillStyle = m?.cor2 ?? "#0B1430";
  ctx.fillRect(0, 0, W, H);
  let y = H / 2 - base * 0.12;
  if (logo) {
    const { w, h } = tamanhoDe(logo);
    const k = Math.min((base * 0.5) / w, (base * 0.28) / h);
    ctx.drawImage(logo, (W - w * k) / 2, y - h * k, w * k, h * k);
    y += base * 0.04;
  }
  ctx.textAlign = "center";
  ctx.textBaseline = "top";
  ctx.fillStyle = "#FFFFFF";
  ctx.font = `700 ${Math.round(base * 0.08)}px ${FONTES.moderna.familia}`;
  ctx.fillText(m?.nome ?? "", W / 2, y + base * 0.02);
  ctx.fillStyle = m?.cor ?? "#2563EB";
  const barra = base * 0.18;
  ctx.fillRect((W - barra) / 2, y + base * 0.13, barra, base * 0.012);
  if (m?.contato) {
    ctx.fillStyle = "rgba(255,255,255,.9)";
    ctx.font = `500 ${Math.round(base * 0.045)}px ${FONTES.moderna.familia}`;
    ctx.fillText(m.contato, W / 2, y + base * 0.17);
  }
}

/** Quebra o texto em linhas que cabem em `largura`. */
export function quebrar(ctx: Ctx, texto: string, largura: number) {
  const linhas: string[] = [];
  for (const par of texto.split("\n")) {
    let atual = "";
    for (const p of par.split(" ")) {
      const t = atual ? `${atual} ${p}` : p;
      if (ctx.measureText(t).width > largura && atual) {
        linhas.push(atual);
        atual = p;
      } else atual = t;
    }
    linhas.push(atual);
  }
  return linhas;
}

/** Retângulo ocupado por um texto (para clicar e arrastar na prévia). */
export function caixaTexto(ctx: Ctx, W: number, texto: string, estilo: EstiloTexto, x: number, y: number, H: number) {
  const esc = W / 1080;
  const tam = estilo.tamanho * esc;
  ctx.font = `${FONTES[estilo.fonte].peso} ${tam}px ${FONTES[estilo.fonte].familia}`;
  const linhas = quebrar(ctx, estilo.maiusculas ? texto.toUpperCase() : texto, W * 0.86);
  const larg = Math.max(...linhas.map((l) => ctx.measureText(l).width), 10);
  const alt = linhas.length * tam * 1.18;
  const cx = x * W;
  const cy = y * H;
  const esq = estilo.alinhar === "left" ? cx : estilo.alinhar === "right" ? cx - larg : cx - larg / 2;
  return { x: esq, y: cy - alt / 2, w: larg, h: alt, linhas, tam };
}

function animar(a: Animacao, desde: number, ate: number) {
  // Devolve alfa, deslocamento vertical, escala e fração de caracteres.
  const e = easeOut(desde / 0.45);
  const s = easeOut(ate / 0.3);
  const fim = Math.min(1, s);
  switch (a) {
    case "aparecer": return { alfa: Math.min(e, fim), dy: 0, esc: 1, chars: 1 };
    case "subir": return { alfa: Math.min(e, fim), dy: (1 - e) * 60, esc: 1, chars: 1 };
    case "zoom": return { alfa: Math.min(e, fim), dy: 0, esc: 0.6 + 0.4 * e, chars: 1 };
    case "digitar": return { alfa: fim, dy: 0, esc: 1, chars: Math.min(1, desde / 1.2) };
    case "pulsar": return { alfa: Math.min(e, fim), dy: 0, esc: 1 + 0.04 * Math.sin(desde * 6), chars: 1 };
    default: return { alfa: 1, dy: 0, esc: 1, chars: 1 };
  }
}

export function desenharTexto(ctx: Ctx, W: number, H: number, texto: string, estilo: EstiloTexto, x: number, y: number, anim: Animacao, desde: number, ate: number, destaque?: { cor: string; palavra: number } | null) {
  const { alfa, dy, esc, chars } = animar(anim, desde, ate);
  if (alfa <= 0.01) return;
  const cx0 = caixaTexto(ctx, W, texto, estilo, x, y, H);
  const total = cx0.linhas.join(" ").length;
  let restantes = Math.round(total * chars);
  ctx.save();
  ctx.globalAlpha = alfa;
  ctx.translate(x * W, y * H + dy * (W / 1080));
  ctx.scale(esc, esc);
  ctx.translate(-x * W, -y * H);
  ctx.textBaseline = "middle";
  ctx.textAlign = estilo.alinhar;
  const pad = cx0.tam * 0.28;
  if (estilo.fundo) {
    ctx.fillStyle = estilo.fundo;
    const r = cx0.tam * 0.25;
    ctx.beginPath();
    ctx.roundRect(cx0.x - pad, cx0.y - pad * 0.6, cx0.w + pad * 2, cx0.h + pad * 1.2, r);
    ctx.fill();
  }
  let palavraIdx = 0;
  cx0.linhas.forEach((linha, i) => {
    let l = linha;
    if (restantes <= 0) return;
    if (l.length > restantes) l = l.slice(0, restantes);
    restantes -= linha.length + 1;
    const ly = cx0.y + cx0.tam * 1.18 * (i + 0.5);
    const lx = estilo.alinhar === "left" ? cx0.x : estilo.alinhar === "right" ? cx0.x + cx0.w : x * W;
    ctx.shadowColor = estilo.sombra ? "rgba(0,0,0,.55)" : "transparent";
    ctx.shadowBlur = estilo.sombra ? cx0.tam * 0.18 : 0;
    ctx.shadowOffsetY = estilo.sombra ? cx0.tam * 0.05 : 0;
    if (estilo.contorno) {
      ctx.lineWidth = cx0.tam * 0.14;
      ctx.lineJoin = "round";
      ctx.strokeStyle = "#000000";
      ctx.strokeText(l, lx, ly);
      ctx.shadowColor = "transparent";
    }
    if (destaque) {
      // Palavra a palavra, pintando a palavra falada agora.
      const palavras = l.split(" ");
      const larguraLinha = ctx.measureText(l).width;
      let px = estilo.alinhar === "center" ? lx - larguraLinha / 2 : estilo.alinhar === "right" ? lx - larguraLinha : lx;
      ctx.textAlign = "left";
      for (const p of palavras) {
        ctx.fillStyle = palavraIdx === destaque.palavra ? destaque.cor : estilo.cor;
        ctx.fillText(p, px, ly);
        px += ctx.measureText(`${p} `).width;
        palavraIdx++;
      }
      ctx.textAlign = estilo.alinhar;
    } else {
      ctx.fillStyle = estilo.cor;
      ctx.fillText(l, lx, ly);
    }
  });
  ctx.restore();
}

function desenharClipe(ctx: Ctx, e: Edicao, W: number, H: number, p: { clipe: Clipe; inicio: number; fim: number }, t: number, r: Recursos) {
  const c = p.clipe;
  const progresso = (t - p.inicio) / Math.max(0.01, p.fim - p.inicio);
  const desde = t - p.inicio;
  let escala = 1;
  let dx = 0;
  if (c.transicao === "zoom" && desde < DUR_TRANS) escala = 1.25 - 0.25 * easeOut(desde / DUR_TRANS);
  if (c.transicao === "deslizar" && desde < DUR_TRANS) dx = W * (1 - easeOut(desde / DUR_TRANS));
  if (c.cartao) {
    const m = r.marca(c.cartao.marcaId);
    desenharCartao(ctx, W, H, m, m?.logo ? r.imagem(m.logo) : null);
  } else {
    const f = r.quadro(c, c.corteIni + desde * c.velocidade);
    if (f) desenharFonte(ctx, f, W, H, c, progresso, escala, dx);
  }
  // Escurecer/clarear: no começo deste clipe e no fim do anterior (quando o próximo pede).
  if (c.transicao === "preto" || c.transicao === "branco") {
    const a = 1 - easeOut(desde / DUR_TRANS);
    if (a > 0) {
      ctx.fillStyle = c.transicao === "preto" ? `rgba(0,0,0,${a})` : `rgba(255,255,255,${a})`;
      ctx.fillRect(0, 0, W, H);
    }
  }
  const prox = e.clipes[e.clipes.indexOf(c) + 1];
  if (prox && (prox.transicao === "preto" || prox.transicao === "branco")) {
    const falta = p.fim - t;
    const a = 1 - easeOut(falta / DUR_TRANS);
    if (falta < DUR_TRANS && a > 0) {
      ctx.fillStyle = prox.transicao === "preto" ? `rgba(0,0,0,${a})` : `rgba(255,255,255,${a})`;
      ctx.fillRect(0, 0, W, H);
    }
  }
}

/** Desenha a edição inteira no tempo `t`. `W`/`H` podem ser menores que o tamanho final (prévia). */
export function desenhar(ctx: Ctx, e: Edicao, t: number, W: number, H: number, r: Recursos) {
  ctx.save();
  ctx.fillStyle = e.fundo;
  ctx.fillRect(0, 0, W, H);
  const p = posicoes(e.clipes).find((x) => t >= x.inicio && t < x.fim);
  if (p) desenharClipe(ctx, e, W, H, p, t, r);

  for (const im of e.imagens) {
    if (t < im.inicio || t >= im.inicio + im.duracao) continue;
    const f = r.imagem(im.midia.url);
    if (!f) continue;
    const { w, h } = tamanhoDe(f);
    const { alfa, esc, dy } = animar(r.semAnimacao ? "nenhuma" : im.animacao, t - im.inicio, im.inicio + im.duracao - t);
    const dw = im.largura * W * esc;
    const dh = dw * (h / w);
    ctx.globalAlpha = im.opacidade * alfa;
    ctx.drawImage(f, im.x * W - dw / 2, im.y * H - dh / 2 + dy * (W / 1080), dw, dh);
    ctx.globalAlpha = 1;
  }
  for (const tx of e.textos) {
    if (t < tx.inicio || t >= tx.inicio + tx.duracao) continue;
    desenharTexto(ctx, W, H, tx.texto, tx.estilo, tx.x, tx.y, r.semAnimacao ? "nenhuma" : tx.animacao, t - tx.inicio, tx.inicio + tx.duracao - t);
  }
  if (e.legendas) {
    const f = e.legendas.frases.find((x) => t >= x.inicio && t < x.fim);
    if (f) {
      const n = f.texto.split(" ").length;
      const palavra = Math.min(n - 1, Math.floor(((t - f.inicio) / Math.max(0.01, f.fim - f.inicio)) * n));
      desenharTexto(ctx, W, H, f.texto, e.legendas.estilo, 0.5, e.legendas.y, "nenhuma", 1, 1, e.legendas.destaque ? { cor: e.legendas.destaque, palavra } : null);
    }
  }
  if (r.marcaDagua) {
    const base = Math.min(W, H);
    ctx.font = `600 ${Math.round(base * 0.028)}px ${FONTES.moderna.familia}`;
    ctx.textAlign = "right";
    ctx.textBaseline = "bottom";
    ctx.fillStyle = "rgba(255,255,255,.75)";
    ctx.shadowColor = "rgba(0,0,0,.6)";
    ctx.shadowBlur = base * 0.01;
    ctx.fillText("Feito com Aura Studio", W - base * 0.03, H - base * 0.03);
    ctx.shadowColor = "transparent";
  }
  ctx.restore();
}

export const tamanhoFinal = (e: Edicao) => TAMANHO[e.formato];
