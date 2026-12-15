"use client";

import { useEffect, useRef } from "react";

/**
 * Ondas azuis animadas em canvas (substitui o GradientWaves do componente original do 21st.dev,
 * que é bloqueado). Leve: pausa fora da tela e respeita "reduzir movimento".
 */
export default function OndasAzuis({ className = "" }: { className?: string }) {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    const parado = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let raf = 0;
    let visivel = false;
    let antes = 0;
    let t = 0;

    const ajustar = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 1.25);
      canvas.width = canvas.clientWidth * dpr;
      canvas.height = canvas.clientHeight * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    const CORES = ["rgba(30,64,175,0.55)", "rgba(37,99,235,0.45)", "rgba(59,130,246,0.38)", "rgba(56,189,248,0.32)", "rgba(125,211,252,0.25)"];

    const desenhar = () => {
      const w = canvas.clientWidth;
      const h = canvas.clientHeight;
      ctx.clearRect(0, 0, w, h);
      CORES.forEach((cor, i) => {
        ctx.beginPath();
        const base = h * (0.45 + i * 0.09);
        const amp = 14 + i * 5;
        const freq = 0.008 + i * 0.0018;
        ctx.moveTo(0, h);
        for (let x = 0; x <= w; x += 6) {
          const y = base + Math.sin(x * freq + t * (0.9 + i * 0.25)) * amp + Math.sin(x * freq * 0.5 - t * 0.6) * amp * 0.5;
          ctx.lineTo(x, y);
        }
        ctx.lineTo(w, h);
        ctx.closePath();
        ctx.fillStyle = cor;
        ctx.fill();
      });
    };

    // 30 quadros por segundo bastam para ondas lentas; fora da tela o laço para de vez.
    const loop = (agora: number) => {
      raf = requestAnimationFrame(loop);
      if (agora - antes < 30) return;
      t += 0.00072 * Math.min(50, agora - antes);
      antes = agora;
      desenhar();
    };

    ajustar();
    desenhar();

    const obs = new IntersectionObserver(([e]) => {
      if (parado || visivel === e.isIntersecting) return;
      visivel = e.isIntersecting;
      cancelAnimationFrame(raf);
      if (visivel) raf = requestAnimationFrame(loop);
    });
    obs.observe(canvas);
    window.addEventListener("resize", ajustar);
    return () => {
      cancelAnimationFrame(raf);
      obs.disconnect();
      window.removeEventListener("resize", ajustar);
    };
  }, []);

  return <canvas ref={ref} className={`h-full w-full ${className}`} aria-hidden="true" />;
}
