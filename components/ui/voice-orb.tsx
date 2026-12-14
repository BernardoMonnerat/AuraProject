"use client";

/**
 * VoiceOrb (21st.dev), adaptado para a Aura:
 * - controlado por fora: `mode` e `onPress` (o original trocava de estado sozinho a cada clique);
 * - `nivel()` devolve o volume real do microfone (0 a 1) e move a bola e as barras; sem ele, usa a onda de demonstração;
 * - cores em azul (paleta do site) no lugar de índigo e fúcsia.
 * Estados: "idle" = microfone desligado, "listening" = ouvindo (silêncio), "speaking" = a pessoa está falando.
 */
import { useEffect, useRef } from "react";
import { cn } from "@/lib/utils";

export type VoiceOrbMode = "idle" | "listening" | "speaking";
export type VoiceOrbCopy = Record<VoiceOrbMode, { label: string; hint: string }>;

const defaultCopy: VoiceOrbCopy = {
  idle: { label: "Tap to talk", hint: "Your microphone is off." },
  listening: { label: "Listening", hint: "Go ahead, I am listening." },
  speaking: { label: "Speaking", hint: "Tap to stop." },
};

const BARS = 28;

export function VoiceOrb({
  mode = "idle",
  onPress,
  nivel,
  copy = defaultCopy,
  acao,
  className,
}: {
  mode?: VoiceOrbMode;
  onPress?: () => void;
  /** Volume atual do microfone, de 0 a 1. */
  nivel?: () => number;
  copy?: VoiceOrbCopy;
  /** Texto para leitores de tela do que o clique faz. */
  acao?: string;
  className?: string;
}) {
  const root = useRef<HTMLDivElement>(null);
  const nivelRef = useRef(nivel);
  nivelRef.current = nivel;

  // O nível vai direto para variáveis CSS: a animação não faz o React redesenhar.
  useEffect(() => {
    const el = root.current;
    if (!el) return;
    const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
    let raf = 0;
    let level = 0;
    const start = performance.now();
    const loop = (now: number) => {
      const t = (now - start) / 1000;
      const real = nivelRef.current;
      const target =
        mode === "idle"
          ? 0
          : real
            ? 0.12 + Math.min(1, real()) * 0.88
            : mode === "listening"
              ? 0.35 + 0.3 * Math.abs(Math.sin(t * 2.3) * Math.sin(t * 0.9 + 1))
              : 0.45 + 0.45 * Math.abs(Math.sin(t * 5.1) * Math.sin(t * 1.7));
      level += ((reduce ? (mode === "idle" ? 0 : 0.4) : target) - level) * 0.18;
      el.style.setProperty("--lvl", level.toFixed(3));
      for (let i = 0; i < BARS; i++) {
        const wave = Math.abs(Math.sin(t * (mode === "speaking" ? 6 : 3) + i * 0.55)) * 0.7 + 0.3;
        el.style.setProperty(`--b${i}`, (0.08 + level * wave * 0.92).toFixed(3));
      }
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [mode]);

  return (
    <div ref={root} className={cn("flex w-full max-w-md flex-col items-center text-center text-text [--lvl:0]", className)}>
      <button
        type="button"
        onClick={onPress}
        aria-label={`${copy[mode].label}. ${acao ?? ""}`}
        className="group relative grid size-44 place-items-center rounded-full outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-4 focus-visible:ring-offset-bg sm:size-56"
      >
        <span aria-hidden="true" className="absolute inset-0 rounded-full bg-gradient-to-br from-[#7dd3fc] via-[#3b82f6] to-[#1d4ed8] opacity-35 blur-2xl" style={{ transform: "scale(calc(0.8 + var(--lvl) * 0.45))" }} />
        <span aria-hidden="true" className="absolute inset-4 rounded-full border border-ink/10" style={{ transform: "scale(calc(1 + var(--lvl) * 0.12))", opacity: "calc(0.3 + var(--lvl))" }} />
        <span aria-hidden="true" className="absolute inset-9 rounded-full border border-ink/15" style={{ transform: "scale(calc(1 + var(--lvl) * 0.2))" }} />
        <span
          aria-hidden="true"
          className="relative size-24 rounded-full bg-gradient-to-br from-[#7dd3fc] via-[#3b82f6] to-[#1d4ed8] shadow-xl shadow-blue-500/30 ring-1 ring-white/20 transition-[filter] duration-500 group-hover:brightness-110 sm:size-32"
          style={{ transform: "scale(calc(1 + var(--lvl) * 0.16))", filter: mode === "idle" ? "saturate(0.35) brightness(0.9)" : undefined }}
        >
          <span className="absolute inset-0 rounded-full bg-[radial-gradient(circle_at_30%_25%,rgba(255,255,255,0.55),transparent_45%)]" />
        </span>
      </button>

      <div className="mt-6 flex h-10 items-center gap-[3px]" aria-hidden="true">
        {Array.from({ length: BARS }, (_, i) => (
          <span
            key={i}
            className={cn("w-[3px] origin-center rounded-full transition-colors duration-500", mode === "idle" ? "bg-muted/30" : "bg-sky/80")}
            style={{ height: 40, transform: `scaleY(var(--b${i}, 0.08))` }}
          />
        ))}
      </div>

      <p role="status" className="mt-5 text-base font-medium">{copy[mode].label}</p>
      <p className="mt-1 text-sm text-muted">{copy[mode].hint}</p>
    </div>
  );
}
