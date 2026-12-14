"use client";

import { motion, useReducedMotion } from "motion/react";
import ProviderMark from "@/components/ui/ProviderMark";

/** Ícones das IAs em quadradinhos brancos, inclinados como um leque, com o símbolo da Aura no meio. */
const LEQUE: { id: string; giro: number; y: number }[] = [
  { id: "openai", giro: -13, y: 22 },
  { id: "anthropic", giro: -6, y: 4 },
  { id: "aura", giro: 0, y: -6 },
  { id: "google", giro: 6, y: 4 },
  { id: "xai", giro: 13, y: 22 },
];

/** Onde cada ícone começa: espalhado fora do leque, longe do centro, girado. */
const ORIGEM = [
  { x: -320, y: -150 },
  { x: -170, y: 190 },
  { x: 0, y: 0 },
  { x: 180, y: -200 },
  { x: 330, y: 140 },
];

/**
 * Abertura da página: as IAs chegam voando de vários lados e se encaixam no leque; quando a última chega, o
 * símbolo da Aura nasce no meio com um halo girando e ondas de luz saindo dele (todas viram uma só).
 */
export default function TopoLeque() {
  const reduzir = useReducedMotion();
  // Ordem de chegada: das pontas para o meio.
  const ordem = (k: number) => 2 - Math.abs(k - 2);

  return (
    <ul className="relative mx-auto flex max-w-xl items-end justify-center gap-1.5 sm:gap-4" aria-label="GPT, Claude, Gemini, Grok">
      {LEQUE.map((i, k) => {
        const aura = i.id === "aura";
        const final = { x: 0, y: i.y, rotate: i.giro, opacity: 1, scale: 1 };
        const inicio = aura
          ? { x: 0, y: i.y, rotate: -120, opacity: 0, scale: 0.2 }
          : { x: ORIGEM[k].x, y: ORIGEM[k].y, rotate: i.giro * 5, opacity: 0, scale: 0.55 };
        return (
          <motion.li
            key={i.id}
            className="relative shrink-0"
            initial={reduzir ? final : inicio}
            animate={final}
            transition={
              aura
                ? { delay: 0.95, type: "spring", stiffness: 160, damping: 14 }
                : { delay: 0.1 + ordem(k) * 0.12, type: "spring", stiffness: 90, damping: 15, mass: 0.9 }
            }
          >
            {aura && !reduzir && (
              <>
                {/* Halo girando atrás do símbolo */}
                <span aria-hidden className="topo-halo pointer-events-none absolute left-1/2 top-1/2 -z-10 size-36 -translate-x-1/2 -translate-y-1/2 rounded-full sm:size-48" />
                {/* Ondas de luz saindo quando tudo se encaixa */}
                {[0, 1, 2].map((n) => (
                  <span
                    key={n}
                    aria-hidden
                    className="topo-onda pointer-events-none absolute inset-0 rounded-2xl ring-2 ring-sky/60"
                    style={{ animationDelay: `${1.15 + n * 0.35}s` }}
                  />
                ))}
              </>
            )}
            <div
              className={`aura-flutua grid place-items-center rounded-2xl shadow-[0_18px_40px_-14px_rgba(37,99,235,0.6)] ${
                aura ? "h-14 w-14 bg-[#06122e] ring-1 ring-blue-400/50 sm:h-20 sm:w-20" : "h-9 w-9 bg-white ring-1 ring-black/5 sm:h-14 sm:w-14"
              }`}
              style={{ animationDelay: `${i.giro * 0.25}s` }}
            >
              {aura ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src="/marca/aura-a-192.png" alt="" width={56} height={56} className="aura-a-brilho h-10 w-10 sm:h-14 sm:w-14" />
              ) : (
                <ProviderMark provider={i.id} size={40} logo className="!bg-transparent !ring-0 scale-[0.8] sm:scale-110" />
              )}
            </div>
          </motion.li>
        );
      })}
    </ul>
  );
}
