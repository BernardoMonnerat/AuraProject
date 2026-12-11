"use client";
/**
 * Exporta a edição para MP4 no próprio navegador (WebCodecs, via Mediabunny): nada vai para servidor
 * e não custa nada para a Aura. Imagem: desenha cada quadro com `desenhar`. Som: mistura tudo num
 * OfflineAudioContext (volume, velocidade, entrada e saída suaves) e codifica junto.
 */
import {
  ALL_FORMATS, AudioBufferSink, AudioBufferSource, BlobSource, BufferTarget, CanvasSink, CanvasSource, Input, Mp4OutputFormat, Output, QUALITY_HIGH,
  UrlSource, getFirstEncodableAudioCodec, getFirstEncodableVideoCodec, type InputAudioTrack,
} from "mediabunny";
import { desenhar, type Fonte, type Marca } from "./desenhar";
import { duracaoTotal, posicoes, TAMANHO, type Clipe, type Edicao } from "./modelo";

export type OpcoesExportar = { altura: 720 | 1080; fps: 30; marcas: Marca[]; marcaDagua: boolean; aoProgredir: (p: number, etapa: "som" | "imagem" | "final") => void; cancelado: () => boolean };

async function abrir(url: string) {
  const source = url.startsWith("blob:") || url.startsWith("data:") ? new BlobSource(await (await fetch(url)).blob()) : new UrlSource(url);
  return new Input({ source, formats: ALL_FORMATS });
}
function carregarImagem(url: string): Promise<HTMLImageElement | null> {
  return new Promise((ok) => {
    const i = new Image();
    i.crossOrigin = "anonymous";
    i.onload = () => ok(i);
    i.onerror = () => ok(null);
    i.src = url;
  });
}

/** Mistura todo o som da edição. */
export async function misturarSom(e: Edicao, taxa = 48000, aoProgredir?: (p: number) => void): Promise<AudioBuffer | null> {
  const total = duracaoTotal(e);
  if (total <= 0) return null;
  const ctx = new OfflineAudioContext(2, Math.ceil(total * taxa), taxa);
  let algum = false;
  const pos = posicoes(e.clipes);
  for (const [i, p] of pos.entries()) {
    const c = p.clipe;
    if (c.cartao || c.midia.tipo !== "video" || c.volume <= 0) continue;
    const input = await abrir(c.midia.url).catch(() => null);
    const trilha: InputAudioTrack | null = input ? await input.getPrimaryAudioTrack().catch(() => null) : null;
    if (!trilha || !(await trilha.canDecode())) continue;
    const ganho = ctx.createGain();
    ganho.gain.value = c.volume;
    ganho.connect(ctx.destination);
    for await (const wb of new AudioBufferSink(trilha).buffers(c.corteIni, c.corteFim)) {
      const s = ctx.createBufferSource();
      s.buffer = wb.buffer;
      s.playbackRate.value = c.velocidade;
      const atraso = Math.max(0, c.corteIni - wb.timestamp);
      const quando = p.inicio + Math.max(0, wb.timestamp - c.corteIni) / c.velocidade;
      const dur = Math.min(wb.duration - atraso, c.corteFim - Math.max(wb.timestamp, c.corteIni));
      if (dur <= 0) continue;
      s.connect(ganho);
      s.start(quando, atraso, dur);
      algum = true;
    }
    input?.dispose();
    aoProgredir?.((i + 1) / (pos.length + e.audios.length));
  }
  for (const [i, a] of e.audios.entries()) {
    try {
      const buf = await ctx.decodeAudioData(await (await fetch(a.midia.url)).arrayBuffer());
      const s = ctx.createBufferSource();
      s.buffer = buf;
      const g = ctx.createGain();
      const fim = a.inicio + a.duracao;
      g.gain.setValueAtTime(a.entrada > 0 ? 0 : a.volume, a.inicio);
      if (a.entrada > 0) g.gain.linearRampToValueAtTime(a.volume, a.inicio + a.entrada);
      if (a.saida > 0) {
        g.gain.setValueAtTime(a.volume, Math.max(a.inicio, fim - a.saida));
        g.gain.linearRampToValueAtTime(0, fim);
      }
      s.connect(g).connect(ctx.destination);
      s.start(a.inicio, a.corteIni, a.duracao);
      algum = true;
    } catch {
      /* áudio que não abriu: segue sem ele */
    }
    aoProgredir?.((pos.length + i + 1) / (pos.length + e.audios.length));
  }
  return algum ? ctx.startRendering() : null;
}

export async function exportar(e: Edicao, o: OpcoesExportar): Promise<Blob> {
  const base = TAMANHO[e.formato];
  const k = o.altura / Math.min(base.w, base.h); // 720p ou 1080p no lado menor
  const W = Math.round((base.w * k) / 2) * 2;
  const H = Math.round((base.h * k) / 2) * 2;
  const total = duracaoTotal(e);
  if (total <= 0) throw new Error("vazio");

  const codecV = await getFirstEncodableVideoCodec(["avc", "vp9", "av1"], { width: W, height: H });
  if (!codecV) throw new Error("sem_codificador");
  const codecA = await getFirstEncodableAudioCodec(["aac", "opus"], { numberOfChannels: 2, sampleRate: 48000 });

  // Imagens usadas (clipes de foto, imagens por cima, logos das marcas).
  const imagens = new Map<string, HTMLImageElement>();
  const urls = new Set<string>([...e.clipes.filter((c) => c.midia.tipo === "imagem" && c.midia.url).map((c) => c.midia.url), ...e.imagens.map((i) => i.midia.url), ...o.marcas.flatMap((m) => (m.logo ? [m.logo] : []))]);
  await Promise.all([...urls].map(async (u) => { const i = await carregarImagem(u); if (i) imagens.set(u, i); }));

  o.aoProgredir(0, "som");
  const som = codecA ? await misturarSom(e, 48000, (p) => o.aoProgredir(p, "som")) : null;

  const canvas = new OffscreenCanvas(W, H);
  const ctx = canvas.getContext("2d")!;
  const output = new Output({ format: new Mp4OutputFormat({ fastStart: "in-memory" }), target: new BufferTarget() });
  const video = new CanvasSource(canvas, { codec: codecV, bitrate: QUALITY_HIGH });
  output.addVideoTrack(video, { frameRate: o.fps });
  const audio = som && codecA ? new AudioBufferSource({ codec: codecA, bitrate: QUALITY_HIGH }) : null;
  if (audio) output.addAudioTrack(audio);
  await output.start();

  let quadroAtual: Fonte | null = null;
  let clipeAtual: Clipe | null = null;
  const recursos = {
    quadro: (c: Clipe) => (c.midia.tipo === "imagem" ? (imagens.get(c.midia.url) ?? null) : c === clipeAtual ? quadroAtual : null),
    imagem: (u: string) => imagens.get(u) ?? null,
    marca: (id: string) => o.marcas.find((m) => m.id === id) ?? null,
    marcaDagua: o.marcaDagua,
  };
  const passo = 1 / o.fps;
  const nQuadros = Math.ceil(total * o.fps);
  let n = 0;
  const emitir = async (t: number) => {
    desenhar(ctx, e, t, W, H, recursos);
    await video.add(t, passo);
    n++;
    if (n % 10 === 0) o.aoProgredir(n / nQuadros, "imagem");
    if (o.cancelado()) throw new Error("cancelado");
  };

  for (const p of posicoes(e.clipes)) {
    const c = p.clipe;
    clipeAtual = c;
    const tempos: number[] = [];
    for (let i = Math.ceil(p.inicio * o.fps - 1e-6); i / o.fps < p.fim && i < nQuadros; i++) tempos.push(i / o.fps);
    if (c.midia.tipo === "video" && !c.cartao) {
      const input = await abrir(c.midia.url);
      const trilha = await input.getPrimaryVideoTrack();
      if (!trilha) throw new Error("video_sem_imagem");
      const sink = new CanvasSink(trilha, { poolSize: 2 });
      const fontes = tempos.map((t) => Math.min(c.corteFim - 0.001, c.corteIni + (t - p.inicio) * c.velocidade));
      let i = 0;
      for await (const wc of sink.canvasesAtTimestamps(fontes)) {
        quadroAtual = (wc?.canvas as Fonte) ?? quadroAtual;
        await emitir(tempos[i++]);
      }
      input.dispose();
    } else {
      for (const t of tempos) await emitir(t);
    }
  }
  // Depois do último clipe (só textos, imagens ou som por cima).
  clipeAtual = null;
  for (let i = n; i < nQuadros; i++) await emitir(i / o.fps);

  if (audio && som) await audio.add(som);
  o.aoProgredir(1, "final");
  await output.finalize();
  const buf = (output.target as BufferTarget).buffer!;
  return new Blob([buf], { type: "video/mp4" });
}

/** Som da edição em WAV mono 16 kHz (para a transcrição da legenda automática). Máximo de 3 minutos. */
export async function somParaWav(e: Edicao): Promise<Blob | null> {
  const mix = await misturarSom(e, 16000);
  if (!mix) return null;
  const n = Math.min(mix.length, 16000 * 180);
  const dados = new Float32Array(n);
  for (let c = 0; c < mix.numberOfChannels; c++) {
    const ch = mix.getChannelData(c);
    for (let i = 0; i < n; i++) dados[i] += ch[i] / mix.numberOfChannels;
  }
  const buf = new ArrayBuffer(44 + n * 2);
  const v = new DataView(buf);
  const str = (o: number, s: string) => [...s].forEach((ch, i) => v.setUint8(o + i, ch.charCodeAt(0)));
  str(0, "RIFF"); v.setUint32(4, 36 + n * 2, true); str(8, "WAVE"); str(12, "fmt ");
  v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true); v.setUint32(24, 16000, true);
  v.setUint32(28, 32000, true); v.setUint16(32, 2, true); v.setUint16(34, 16, true); str(36, "data"); v.setUint32(40, n * 2, true);
  for (let i = 0; i < n; i++) v.setInt16(44 + i * 2, Math.max(-1, Math.min(1, dados[i])) * 0x7fff, true);
  return new Blob([buf], { type: "audio/wav" });
}
