"use client";

import { useEffect, useRef } from "react";

/** Liga e desliga a neve (botão na faixa do topo). A escolha fica guardada no navegador. */
export const CHAVE_NEVE = "aura-neve";
export const EVENTO_NEVE = "aura-neve";
export const neveLigada = () => {
  try {
    return localStorage.getItem(CHAVE_NEVE) !== "nao";
  } catch {
    return true;
  }
};

/**
 * Neve leve em canvas. `tela` = por cima da página inteira (não recebe cliques); sem `tela`, só dentro do elemento pai.
 * Poucos flocos no celular, para quando a aba está escondida e não aparece para quem pede menos movimento.
 */
export default function Neve({ tela = false, quantos = 60 }: { tela?: boolean; quantos?: number }) {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;
    const calmo = window.matchMedia("(prefers-reduced-motion: reduce)");
    let raf = 0;
    let antes = 0;
    let w = 0;
    let h = 0;
    let cor = "255 255 255";
    let flocos: { x: number; y: number; r: number; v: number; f: number; o: number }[] = [];

    const medir = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 1);
      // No celular a barra do navegador muda a altura ao rolar: só refaz a conta quando o tamanho muda de verdade.
      if (canvas.clientWidth === w && Math.abs(canvas.clientHeight - h) < 120) return;
      w = canvas.clientWidth;
      h = canvas.clientHeight;
      canvas.width = w * dpr;
      canvas.height = h * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const n = Math.round(quantos * Math.min(1, w / 1200) * (w < 640 ? 0.8 : 1));
      flocos = Array.from({ length: n }, () => {
        const r = 0.9 + Math.random() ** 2 * 2.9;
        return { x: Math.random() * w, y: Math.random() * h, r, v: 12 + r * 11, f: Math.random() * 6.28, o: 0.4 + Math.random() * 0.5 };
      });
    };
    const lerCor = () => (cor = getComputedStyle(document.documentElement).getPropertyValue("--neve").trim() || cor);

    // 30 quadros por segundo bastam para flocos lentos e gastam metade.
    const passo = (t: number) => {
      raf = requestAnimationFrame(passo);
      if (t - antes < 30) return;
      const dt = Math.min(0.05, (t - antes) / 1000);
      antes = t;
      ctx.clearRect(0, 0, w, h);
      for (const p of flocos) {
        p.y += p.v * dt;
        p.x += Math.sin(t / 1600 + p.f) * 9 * dt;
        if (p.y > h + 5) {
          p.y = -5;
          p.x = Math.random() * w;
        }
        ctx.globalAlpha = p.o;
        ctx.fillStyle = `rgb(${cor})`;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r, 0, 6.283);
        ctx.fill();
      }
    };
    const decidir = () => {
      cancelAnimationFrame(raf);
      ctx.clearRect(0, 0, w, h);
      if (calmo.matches || document.hidden || !neveLigada()) return;
      medir();
      lerCor();
      antes = performance.now();
      raf = requestAnimationFrame(passo);
    };

    decidir();
    const tema = new MutationObserver(lerCor);
    tema.observe(document.documentElement, { attributes: true, attributeFilter: ["class"] });
    window.addEventListener("resize", medir);
    window.addEventListener(EVENTO_NEVE, decidir);
    document.addEventListener("visibilitychange", decidir);
    calmo.addEventListener("change", decidir);
    return () => {
      cancelAnimationFrame(raf);
      tema.disconnect();
      window.removeEventListener("resize", medir);
      window.removeEventListener(EVENTO_NEVE, decidir);
      document.removeEventListener("visibilitychange", decidir);
      calmo.removeEventListener("change", decidir);
    };
  }, [quantos]);

  return <canvas ref={ref} aria-hidden="true" className={`pointer-events-none inset-0 h-full w-full ${tela ? "fixed z-30" : "absolute"}`} />;
}
