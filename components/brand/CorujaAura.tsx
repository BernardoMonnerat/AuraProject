"use client";

/**
 * Coruja da Aura em vetor (a mesma do mascote: azul, chapéu de mago com constelação, olhos amarelos), viva:
 * - os olhos seguem o mouse (ou o dedo) quando `seguir`;
 * - pisca sozinha de tempos em tempos;
 * - estados: "parada", "ouvindo" (a pessoa está digitando: inclina a cabeça), "pensando" (olhos para cima, estrelas
 *   do chapéu piscando) e "falando" (balança de leve enquanto a resposta chega).
 * Quem pede menos movimento no sistema vê a coruja parada. Animações em app/globals.css (.coruja-*).
 */
import { useEffect, useId, useRef, useState } from "react";

export type EstadoCoruja = "parada" | "ouvindo" | "pensando" | "falando";

export default function CorujaAura({
  tamanho = 56,
  estado = "parada",
  seguir = true,
  className = "",
  titulo,
}: {
  tamanho?: number;
  estado?: EstadoCoruja;
  seguir?: boolean;
  className?: string;
  /** Texto para leitor de tela; sem ele a coruja é só enfeite. */
  titulo?: string;
}) {
  const ref = useRef<SVGSVGElement>(null);
  // Ids próprios: várias corujas na mesma página não dividem os degradês.
  const u = useId().replace(/[^a-zA-Z0-9]/g, "");
  const [olhar, setOlhar] = useState({ x: 0, y: 0 });

  useEffect(() => {
    if (!seguir || estado === "pensando") return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let quadro = 0;
    const mover = (e: PointerEvent) => {
      cancelAnimationFrame(quadro);
      quadro = requestAnimationFrame(() => {
        const r = ref.current?.getBoundingClientRect();
        if (!r) return;
        const dx = e.clientX - (r.left + r.width / 2);
        const dy = e.clientY - (r.top + r.height * 0.55);
        const d = Math.hypot(dx, dy) || 1;
        const forca = Math.min(1, d / 260);
        setOlhar({ x: (dx / d) * 3.2 * forca, y: (dy / d) * 2.6 * forca });
      });
    };
    window.addEventListener("pointermove", mover, { passive: true });
    return () => {
      window.removeEventListener("pointermove", mover);
      cancelAnimationFrame(quadro);
    };
  }, [seguir, estado]);

  const o = estado === "pensando" ? { x: 1.6, y: -2.6 } : estado === "ouvindo" ? { x: -1.2, y: 1.8 } : olhar;

  return (
    <svg
      ref={ref}
      viewBox="0 0 100 100"
      width={tamanho}
      height={tamanho}
      className={`coruja coruja-${estado} ${className}`}
      role={titulo ? "img" : undefined}
      aria-label={titulo}
      aria-hidden={titulo ? undefined : true}
    >
      <defs>
        <radialGradient id={`cj-corpo-${u}`} cx="50%" cy="40%" r="65%">
          <stop offset="0" stopColor="#7aa2ff" />
          <stop offset="0.6" stopColor="#4a6fe8" />
          <stop offset="1" stopColor="#2f4fc4" />
        </radialGradient>
        <radialGradient id={`cj-barriga-${u}`} cx="50%" cy="30%" r="70%">
          <stop offset="0" stopColor="#c9d8ff" />
          <stop offset="1" stopColor="#8faaf5" />
        </radialGradient>
        <radialGradient id={`cj-olho-${u}`} cx="45%" cy="40%" r="60%">
          <stop offset="0" stopColor="#ffd36b" />
          <stop offset="0.7" stopColor="#f5a524" />
          <stop offset="1" stopColor="#c97a10" />
        </radialGradient>
        <linearGradient id={`cj-chapeu-${u}`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#25307a" />
          <stop offset="1" stopColor="#141a4d" />
        </linearGradient>
      </defs>

      <g className="coruja-corpo">
        {/* asas */}
        <path d="M18 62 C10 70 12 86 26 90 C24 80 24 70 28 62 Z" fill="#3456d1" />
        <path d="M82 62 C90 70 88 86 74 90 C76 80 76 70 72 62 Z" fill="#3456d1" />
        {/* corpo e barriga */}
        <ellipse cx="50" cy="66" rx="30" ry="27" fill={`url(#cj-corpo-${u})`} />
        <ellipse cx="50" cy="74" rx="18" ry="16" fill={`url(#cj-barriga-${u})`} opacity="0.9" />
        <path d="M42 72 q2 2 4 0 M50 76 q2 2 4 0 M44 81 q2 2 4 0 M52 84 q2 2 4 0" stroke="#6d8be6" strokeWidth="1.2" fill="none" strokeLinecap="round" />

        {/* cabeça */}
        <g className="coruja-cabeca">
          <ellipse cx="50" cy="52" rx="31" ry="25" fill={`url(#cj-corpo-${u})`} />
          {/* discos brancos dos olhos */}
          <circle cx="37" cy="52" r="12.5" fill="#f4f7ff" />
          <circle cx="63" cy="52" r="12.5" fill="#f4f7ff" />
          {/* olhos que seguem */}
          <g style={{ transform: `translate(${o.x}px, ${o.y}px)`, transition: "transform 120ms ease-out" }}>
            <circle cx="37" cy="52" r="8.2" fill={`url(#cj-olho-${u})`} />
            <circle cx="63" cy="52" r="8.2" fill={`url(#cj-olho-${u})`} />
            <circle cx="37" cy="52" r="4.6" fill="#120d08" />
            <circle cx="63" cy="52" r="4.6" fill="#120d08" />
            <circle cx="35.2" cy="49.8" r="1.7" fill="#fff" />
            <circle cx="61.2" cy="49.8" r="1.7" fill="#fff" />
          </g>
          {/* pálpebras (piscar) */}
          <g className="coruja-palpebras">
            <ellipse cx="37" cy="52" rx="13" ry="13" fill="#4a6fe8" />
            <ellipse cx="63" cy="52" rx="13" ry="13" fill="#4a6fe8" />
          </g>
          {/* bico */}
          <path d="M46.5 60 L50 67 L53.5 60 Z" fill="#f59e0b" stroke="#c46f07" strokeWidth="0.8" strokeLinejoin="round" />
        </g>

        {/* chapéu de mago com constelação */}
        <g className="coruja-chapeu">
          <path d="M16 34 C30 26 70 26 84 34 C80 38 20 38 16 34 Z" fill="#1b2363" stroke="#6f86ff" strokeOpacity="0.55" strokeWidth="1" />
          <path d="M26 33 C34 22 40 8 60 2 C56 10 62 18 74 33 Z" fill={`url(#cj-chapeu-${u})`} stroke="#6f86ff" strokeOpacity="0.4" strokeWidth="0.8" />
          <path d="M60 2 C66 0 70 4 68 8" stroke="#1b2363" strokeWidth="4" fill="none" strokeLinecap="round" />
          <g className="coruja-estrelas" fill="#ffd76b">
            <circle cx="44" cy="24" r="1.3" />
            <circle cx="52" cy="17" r="1.1" />
            <circle cx="58" cy="25" r="1.4" />
            <circle cx="62" cy="13" r="1" />
          </g>
          <path d="M44 24 L52 17 L58 25 M52 17 L62 13" stroke="#ffd76b" strokeWidth="0.5" opacity="0.7" fill="none" />
        </g>
      </g>
    </svg>
  );
}
