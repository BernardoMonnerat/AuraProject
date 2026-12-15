"use client";

import { useMovimentoReduzido } from "@/lib/use-movimento-reduzido";
import { motion } from "motion/react";
import FotoComGorro from "@/components/natal/FotoComGorro";
import ProviderMark from "@/components/ui/ProviderMark";

/**
 * Versão de Natal da abertura: as IAs são bolas de Natal penduradas no fio de luzes, cada uma numa altura, com o
 * símbolo da Aura na bola maior do meio. Elas descem do alto, quicam no fim do fio e ficam balançando de leve.
 */
const VIDRO = {
  vermelho: "radial-gradient(circle at 32% 24%, #ffc9c4 0%, #dd4051 18%, #b01a30 52%, #6f0f1f 100%)",
  verde: "radial-gradient(circle at 32% 24%, #c9eddb 0%, #37966c 18%, #17573f 52%, #08301f 100%)",
  ouro: "radial-gradient(circle at 32% 24%, #fff6dc 0%, #f2c76a 20%, #cf9634 55%, #8a5c17 100%)",
  noite: "radial-gradient(circle at 32% 24%, #3f7d68 0%, #0f3a2e 30%, #071a14 100%)",
};
const BOLAS: { id: string; fio: number; vidro: string }[] = [
  { id: "openai", fio: 26, vidro: VIDRO.ouro },
  { id: "anthropic", fio: 62, vidro: VIDRO.vermelho },
  { id: "google", fio: 34, vidro: VIDRO.verde },
  { id: "aura", fio: 74, vidro: VIDRO.noite },
  { id: "xai", fio: 30, vidro: VIDRO.vermelho },
  { id: "meta", fio: 66, vidro: VIDRO.ouro },
  { id: "mistral", fio: 24, vidro: VIDRO.verde },
];

export default function TopoLeque() {
  const reduzir = useMovimentoReduzido();
  return (
    <ul className="relative mx-auto flex h-[176px] max-w-2xl items-start justify-center gap-1 sm:h-[212px] sm:gap-5" aria-label="GPT, Claude, Gemini, Grok, Llama, Mistral">
      {BOLAS.map((b, k) => {
        const aura = b.id === "aura";
        return (
          <motion.li
            key={b.id}
            className={`relative shrink-0 ${aura ? "z-[1]" : ""}`}
            initial={reduzir ? false : { y: -260 }}
            animate={{ y: 0 }}
            transition={{ delay: 0.1 + Math.abs(k - 3) * 0.11, type: "spring", stiffness: 110, damping: 11, mass: 0.9 }}
          >
            <div className="natal-balanco flex flex-col items-center" style={{ animationDelay: `${-k * 1.1}s`, animationDuration: `${4.4 + (k % 3) * 0.7}s` }}>
              <span className="w-px bg-gradient-to-b from-[#b98a35]/40 to-[#b98a35]" style={{ height: b.fio }} />
              <span className="relative z-[1] -mb-0.5 h-2 w-3 rounded-sm bg-gradient-to-r from-[#a8741c] via-[#f6dc9a] to-[#a8741c]" />
              <div
                className={`relative grid place-items-center rounded-full shadow-[0_18px_34px_-14px_rgba(60,20,10,0.55)] ${aura ? "h-[76px] w-[76px] sm:h-[112px] sm:w-[112px]" : "h-[42px] w-[42px] sm:h-[68px] sm:w-[68px]"}`}
                style={{ background: b.vidro }}
              >
                {aura ? (
                  <>
                    {!reduzir && <span aria-hidden className="topo-halo pointer-events-none absolute left-1/2 top-1/2 -z-10 size-40 -translate-x-1/2 -translate-y-1/2 rounded-full sm:size-56" />}
                    {/* O gorro cai na ponta do "A" depois que as bolas param de quicar. */}
                    {[{ lado: 40, onde: "sm:!hidden" }, { lado: 66, onde: "!hidden sm:!inline-block" }].map((a) => (
                      <FotoComGorro key={a.lado} size={a.lado} delay={1500} hatScale={0.78} hatAt={[0.5, 0.15]} className={`translate-y-[14%] ${a.onde}`}>
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img src="/marca/aura-a-192.webp" alt="" width={a.lado} height={a.lado} className="h-full w-full object-contain" draggable={false} />
                      </FotoComGorro>
                    ))}
                  </>
                ) : (
                  <span className="grid h-[68%] w-[68%] place-items-center overflow-hidden rounded-full bg-white">
                    <ProviderMark provider={b.id} size={30} logo className="!bg-transparent !ring-0 sm:!hidden" />
                    <ProviderMark provider={b.id} size={44} logo className="!hidden !bg-transparent !ring-0 sm:!inline-flex" />
                  </span>
                )}
                <span aria-hidden className="pointer-events-none absolute left-[15%] top-[11%] h-[20%] w-[28%] -rotate-[32deg] rounded-full bg-white/55 blur-[2px]" />
              </div>
            </div>
          </motion.li>
        );
      })}
    </ul>
  );
}
