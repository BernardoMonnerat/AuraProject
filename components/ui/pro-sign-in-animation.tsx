"use client";

import { useEffect, useRef, type CSSProperties, type ReactNode } from "react";
import "./pro-sign-in-animation.css";

/**
 * Tela de entrada (a partir do "pro-sign-in-animation" do 21st.dev): anéis girando, ondas e as logos das IAs da Aura
 * boiando em volta. Cores pelas variáveis do tema (app/globals.css). O conteúdo vem pronto da página.
 */
const RAIOS = [300, 372, 452, 542, 644, 758, 884, 998];
/** Três camadas que giram inteiras: o navegador só move imagens prontas, sem redesenhar os anéis a cada quadro. */
const CAMADAS = [
  { aneis: [0, 3, 6], dur: "58s", volta: false },
  { aneis: [1, 4, 7], dur: "84s", volta: true },
  { aneis: [2, 5], dur: "110s", volta: false },
];

/** x/y: centro em % da tela. cx/cy/ct: no celular, presas ao topo ou à base para nunca cobrir o formulário; sem eles, a logo só aparece em tela maior. */
type Logo = { src: string; x: number; y: number; t: number; dx: number; dy: number; dur: number; fundo: number; dentro?: boolean; cx?: number; cy?: string; ct?: number };
const LOGOS: Logo[] = [
  { src: "/providers/openai.svg", x: 15, y: 27, t: 84, dx: 34, dy: 26, dur: 13, fundo: 26, cx: 12, cy: "120px", ct: 46 },
  { src: "/providers/anthropic.svg", x: 84, y: 24, t: 80, dx: -30, dy: 30, dur: 15, fundo: 24, cx: 88, cy: "114px", ct: 44 },
  { src: "/providers/google.svg", x: 24, y: 70, t: 74, dx: 28, dy: -30, dur: 14, fundo: 20, dentro: true, cx: 11, cy: "calc(100% - 32px)", ct: 32 },
  { src: "/providers/xai.svg", x: 76, y: 73, t: 72, dx: -32, dy: -24, dur: 12, fundo: 20, dentro: true, cx: 89, cy: "calc(100% - 32px)", ct: 32 },
  { src: "/providers/meta.svg", x: 7, y: 53, t: 60, dx: 24, dy: 34, dur: 16, fundo: 12, cx: 29, cy: "94px", ct: 30 },
  { src: "/providers/mistral.svg", x: 93, y: 51, t: 60, dx: -24, dy: 32, dur: 17, fundo: 12, cx: 71, cy: "96px", ct: 30 },
  { src: "/providers/studio/kling-color.svg", x: 29, y: 15, t: 50, dx: 36, dy: 18, dur: 18, fundo: 8, dentro: true },
  { src: "/providers/studio/bytedance-color.svg", x: 71, y: 13, t: 50, dx: -34, dy: 20, dur: 19, fundo: 8, dentro: true },
  { src: "/providers/studio/hailuo-color.svg", x: 11, y: 85, t: 52, dx: 30, dy: -18, dur: 17, fundo: 10 },
  { src: "/providers/studio/nanobanana-color.svg", x: 90, y: 84, t: 52, dx: -30, dy: -20, dur: 16, fundo: 10 },
];

type Props = {
  /** Cabeçalho: logo e link. */
  topo?: ReactNode;
  children: ReactNode;
  rodape?: ReactNode;
  /** Enfeites extras atrás do conteúdo. */
  enfeite?: ReactNode;
};

export function TelaEntrada({ topo, children, rodape, enfeite }: Props) {
  const raiz = useRef<HTMLDivElement>(null);

  // Segue o mouse com atraso. O laço dorme quando chega no lugar: parado, não gasta processador.
  useEffect(() => {
    const el = raiz.current;
    if (!el || !matchMedia("(hover: hover) and (prefers-reduced-motion: no-preference)").matches) return;
    let quadro = 0, x = 0, y = 0, ax = 0, ay = 0;
    const andar = () => {
      x += (ax - x) * 0.06;
      y += (ay - y) * 0.06;
      el.style.setProperty("--px", x.toFixed(4));
      el.style.setProperty("--py", y.toFixed(4));
      quadro = Math.abs(ax - x) + Math.abs(ay - y) > 0.002 ? requestAnimationFrame(andar) : 0;
    };
    const mover = (e: PointerEvent) => {
      ax = (e.clientX / innerWidth) * 2 - 1;
      ay = (e.clientY / innerHeight) * 2 - 1;
      if (!quadro) quadro = requestAnimationFrame(andar);
    };
    window.addEventListener("pointermove", mover, { passive: true });
    return () => {
      window.removeEventListener("pointermove", mover);
      cancelAnimationFrame(quadro);
    };
  }, []);

  return (
    <div ref={raiz} className="entrada">
      <div className="entrada-fundo" aria-hidden="true">
        <div className="entrada-brilho" />
        <div className="entrada-aneis">
          <span className="entrada-onda" />
          <span className="entrada-onda segunda" />
          <svg className="entrada-base" viewBox="0 0 2000 2000">
            <defs>
              <linearGradient id="entrada-arco" gradientUnits="userSpaceOnUse" x1="300" y1="300" x2="1700" y2="1700">
                <stop stopColor="rgb(var(--sky))" />
                <stop offset="1" stopColor="rgb(var(--primary))" />
              </linearGradient>
            </defs>
            {RAIOS.map((r) => <circle key={r} cx="1000" cy="1000" r={r} />)}
          </svg>
          {CAMADAS.map((c) => (
            <svg key={c.dur} viewBox="0 0 2000 2000" className={`entrada-giro ${c.volta ? "volta" : ""}`} style={{ "--dur": c.dur } as CSSProperties}>
              {c.aneis.map((i) => {
                const n = 9 + (i % 3) * 5;
                return <circle key={i} cx="1000" cy="1000" r={RAIOS[i]} pathLength={100} stroke="url(#entrada-arco)" strokeDasharray={`${n} ${100 - n}`} strokeDashoffset={-i * 23} />;
              })}
            </svg>
          ))}
        </div>
        {enfeite}
        {LOGOS.map((l, i) => (
          <div
            key={l.src}
            className={`entrada-logo ${l.dentro ? "dentro" : ""} ${l.cx === undefined ? "so-grande" : ""}`}
            style={{
              "--x": `${l.x}%`, "--y": `${l.y}%`, "--t": `${l.t}px`, "--dx": `${l.dx}px`, "--dy": `${l.dy}px`, "--dur": `${l.dur}s`, "--fase": `${-i * 2.3}s`,
              "--espera": `${0.25 + i * 0.07}s`, "--fundo": l.fundo,
              ...(l.cx !== undefined && { "--cx": `${l.cx}%`, "--cy": l.cy, "--ct": `${l.ct}px` }),
            } as CSSProperties}
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <span><span><span><img src={l.src} alt="" width={40} height={40} draggable={false} /></span></span></span>
          </div>
        ))}
      </div>
      <header className="flex items-center justify-between gap-4 px-5 py-5 sm:px-8">{topo}</header>
      <main className="flex flex-col items-center justify-center px-5 py-8">
        <div className="entrada-sobe flex w-full max-w-[22.5rem] flex-col">{children}</div>
      </main>
      <footer className="flex flex-col items-center justify-between gap-3 px-5 pb-6 pt-2 text-center text-xs text-muted sm:flex-row sm:px-8 sm:text-left">{rodape}</footer>
    </div>
  );
}
