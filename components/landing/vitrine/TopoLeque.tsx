"use client";

import { useMovimentoReduzido } from "@/lib/use-movimento-reduzido";
import { motion } from "motion/react";
import ProviderMark from "@/components/ui/ProviderMark";

/** Ícones das IAs em quadradinhos brancos, inclinados como um leque, com o símbolo da Aura no meio. */
const LEQUE: { id: string; giro: number; y: number }[] = [
  { id: "openai", giro: -18, y: 34 },
  { id: "anthropic", giro: -11, y: 14 },
  { id: "google", giro: -5, y: 2 },
  { id: "aura", giro: 0, y: -6 },
  { id: "xai", giro: 5, y: 2 },
  { id: "meta", giro: 11, y: 14 },
  { id: "mistral", giro: 18, y: 34 },
];

/** Onde cada ícone começa: espalhado fora do leque, longe do centro, girado. */
const ORIGEM = [
  { x: -340, y: -160 },
  { x: -230, y: 150 },
  { x: -120, y: -210 },
  { x: 0, y: 0 },
  { x: 130, y: 190 },
  { x: 250, y: -170 },
  { x: 350, y: 120 },
];

/**
 * Abertura da página: as IAs chegam voando de vários lados e se encaixam no leque; quando a última chega, o
 * símbolo da Aura nasce no meio com um halo girando e ondas de luz saindo dele (todas viram uma só).
 */
export default function TopoLeque() {
  const reduzir = useMovimentoReduzido();
  // Ordem de chegada: das pontas para o meio.
  const ordem = (k: number) => 3 - Math.abs(k - 3);

  return (
    <ul className="relative mx-auto flex max-w-xl items-end justify-center gap-1.5 sm:gap-4" aria-label="GPT, Claude, Gemini, Grok, Llama, Mistral">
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
                <img src="/marca/aura-a-192.webp" alt="" width={56} height={56} className="aura-a-brilho h-10 w-10 sm:h-14 sm:w-14" />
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
