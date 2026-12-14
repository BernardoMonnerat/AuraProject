"use client";

import { useCallback, useEffect, useRef, useState } from "react";

/**
 * Reconhecimento de voz no navegador (Web Speech API: Chrome, Edge, Safari). Não envia áudio para os servidores da Aura
 * nem gasta cota: quem transcreve é o próprio navegador. Em paralelo, lê o volume do microfone para animar a bola de voz.
 * Firefox ainda não tem a API: `suportado` fica falso e o botão explica isso.
 */

type Rec = {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  start: () => void;
  stop: () => void;
  abort: () => void;
  onresult: ((e: { resultIndex: number; results: ArrayLike<{ isFinal: boolean; 0: { transcript: string } }> }) => void) | null;
  onerror: ((e: { error: string }) => void) | null;
  onend: (() => void) | null;
};

type RecCtor = new () => Rec;

function construtor(): RecCtor | null {
  if (typeof window === "undefined") return null;
  const w = window as unknown as { SpeechRecognition?: RecCtor; webkitSpeechRecognition?: RecCtor };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null;
}

export type ErroVoz = "permissao" | "sem-microfone" | "rede" | "outro" | null;

export function useVoz(lang: "pt" | "en") {
  const [suportado, setSuportado] = useState(false);
  const [ouvindo, setOuvindo] = useState(false);
  const [falando, setFalando] = useState(false);
  const [final, setFinal] = useState("");
  const [parcial, setParcial] = useState("");
  const [erro, setErro] = useState<ErroVoz>(null);
  const rec = useRef<Rec | null>(null);
  const audio = useRef<{ ctx: AudioContext; an: AnalyserNode; buf: Uint8Array<ArrayBuffer>; stream: MediaStream } | null>(null);
  const nivelAtual = useRef(0);
  const querOuvir = useRef(false);

  useEffect(() => setSuportado(!!construtor()), []);

  const pararAudio = useCallback(() => {
    const a = audio.current;
    audio.current = null;
    a?.stream.getTracks().forEach((t) => t.stop());
    a?.ctx.close().catch(() => {});
    nivelAtual.current = 0;
    setFalando(false);
  }, []);

  /** Volume de 0 a 1, lido a cada quadro pela bola. */
  const nivel = useCallback(() => {
    const a = audio.current;
    if (!a) return 0;
    a.an.getByteTimeDomainData(a.buf);
    let soma = 0;
    for (let i = 0; i < a.buf.length; i++) {
      const v = (a.buf[i] - 128) / 128;
      soma += v * v;
    }
    const rms = Math.sqrt(soma / a.buf.length);
    const n = Math.min(1, rms * 5);
    nivelAtual.current = n;
    return n;
  }, []);

  // Marca "falando" quando o volume passa do limite (com folga para não piscar).
  useEffect(() => {
    if (!ouvindo) return;
    let ultimo = 0;
    const id = window.setInterval(() => {
      const agora = performance.now();
      if (nivelAtual.current > 0.12) ultimo = agora;
      setFalando(agora - ultimo < 600);
    }, 120);
    return () => window.clearInterval(id);
  }, [ouvindo]);

  const parar = useCallback(() => {
    querOuvir.current = false;
    rec.current?.stop();
    setOuvindo(false);
    setParcial("");
    pararAudio();
  }, [pararAudio]);

  const comecar = useCallback(async () => {
    const C = construtor();
    if (!C) return;
    setErro(null);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } });
      const ctx = new AudioContext();
      const an = ctx.createAnalyser();
      an.fftSize = 512;
      ctx.createMediaStreamSource(stream).connect(an);
      audio.current = { ctx, an, buf: new Uint8Array(new ArrayBuffer(an.fftSize)), stream };
    } catch (e) {
      const nome = (e as { name?: string })?.name;
      setErro(nome === "NotAllowedError" || nome === "SecurityError" ? "permissao" : nome === "NotFoundError" ? "sem-microfone" : "outro");
      return;
    }
    const r = new C();
    r.lang = lang === "pt" ? "pt-BR" : "en-US";
    r.continuous = true;
    r.interimResults = true;
    r.onresult = (e) => {
      let parc = "";
      let fin = "";
      for (let i = e.resultIndex; i < e.results.length; i++) {
        const res = e.results[i];
        if (res.isFinal) fin += res[0].transcript;
        else parc += res[0].transcript;
      }
      if (fin) setFinal((v) => juntarTexto(v, fin.trim()));
      setParcial(parc);
    };
    r.onerror = (e) => {
      if (e.error === "no-speech" || e.error === "aborted") return;
      setErro(e.error === "not-allowed" || e.error === "service-not-allowed" ? "permissao" : e.error === "network" ? "rede" : e.error === "audio-capture" ? "sem-microfone" : "outro");
      querOuvir.current = false;
    };
    // O Chrome encerra sozinho depois de um silêncio: se a pessoa não mandou parar, recomeça.
    r.onend = () => {
      if (querOuvir.current) {
        try { r.start(); return; } catch { /* segue para parar */ }
      }
      setOuvindo(false);
      setParcial("");
      pararAudio();
    };
    rec.current = r;
    querOuvir.current = true;
    try {
      r.start();
      setOuvindo(true);
    } catch {
      querOuvir.current = false;
      setErro("outro");
      pararAudio();
    }
  }, [lang, pararAudio]);

  const limpar = useCallback(() => {
    setFinal("");
    setParcial("");
    setErro(null);
  }, []);

  useEffect(() => () => {
    querOuvir.current = false;
    rec.current?.abort();
    pararAudio();
  }, [pararAudio]);

  return { suportado, ouvindo, falando, texto: juntarTexto(final, parcial), final, erro, comecar, parar, limpar, nivel };
}

/** Junta dois trechos com um espaço, sem espaço duplo. */
export function juntarTexto(a: string, b: string): string {
  const x = a.trimEnd();
  const y = b.trim();
  if (!x) return y;
  if (!y) return x;
  return `${x} ${y}`;
}
