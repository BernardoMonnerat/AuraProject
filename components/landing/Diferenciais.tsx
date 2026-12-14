"use client";

/**
 * Diferenciais da Aura em grade "bento".
 * Base: "Feature Bento Grid With Animated Waves" (ShadcnSpace, licença MIT) do 21st.dev,
 * adaptado para a paleta azul, os dois temas e o texto da Aura.
 */
import { destacar } from "@/components/ui/Destaque";
import { motion } from "motion/react";
import { BadgeDollarSign, GitCompareArrows, Languages, Layers, QrCode, ScanSearch, ShieldCheck, UsersRound, type LucideIcon } from "lucide-react";
import OndasAzuis from "./OndasAzuis";
import type { Copy } from "@/lib/landing-copy";

const EASE = [0.21, 0.47, 0.32, 0.98] as const;
const SURGIR = { hidden: { opacity: 0, y: 24 }, show: { opacity: 1, y: 0, transition: { duration: 0.6, ease: EASE } } };
const ESCADA = { hidden: { opacity: 0 }, show: { opacity: 1, transition: { staggerChildren: 0.08, delayChildren: 0.1 } } };
const CARTAO = { hidden: { opacity: 0, y: 24, scale: 0.98 }, show: { opacity: 1, y: 0, scale: 1, transition: { duration: 0.6, ease: EASE } } };

const ICONES: Record<string, LucideIcon> = {
  equipe: UsersRound,
  xray: ScanSearch,
  divergence: GitCompareArrows,
  one: Layers,
  pix: QrCode,
  cap: BadgeDollarSign,
  pt: Languages,
  data: ShieldCheck,
};

/** Tamanho de cada cartão na grade de 5 colunas (linhas: 3+2, 1+1+1+2, 2+3). */
const LARGURA: Record<string, string> = {
  equipe: "lg:col-span-3",
  xray: "lg:col-span-2",
  divergence: "lg:col-span-1",
  one: "lg:col-span-1",
  pix: "lg:col-span-1",
  cap: "lg:col-span-2",
  pt: "lg:col-span-2",
  data: "lg:col-span-3",
};

export default function Diferenciais({ t }: { t: Copy["diff"] }) {
  return (
    <section id="diferenciais" className="scroll-mt-20 border-y border-line bg-surface/30 py-20 sm:py-28" aria-labelledby="diferenciais-titulo">
      <div className="mx-auto max-w-content px-5">
        <motion.div
          initial="hidden"
          whileInView="show"
          viewport={{ once: true, amount: 0.4 }}
          variants={ESCADA}
          className="mx-auto mb-12 flex max-w-2xl flex-col items-center gap-4 text-center md:mb-16"
        >
          <motion.span variants={SURGIR} className="rounded-lg border border-line bg-bg px-3 py-1 text-sm text-sky">
            {t.kicker}
          </motion.span>
          <motion.h2 variants={SURGIR} id="diferenciais-titulo" className="text-3xl font-semibold leading-tight tracking-tight sm:text-4xl lg:text-5xl">
            {destacar(t.title)}
          </motion.h2>
          <motion.p variants={SURGIR} className="text-base text-muted md:text-lg">
            {t.body}
          </motion.p>
        </motion.div>

        <motion.ul
          initial="hidden"
          whileInView="show"
          viewport={{ once: true, amount: 0.1 }}
          variants={ESCADA}
          className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-5"
        >
          {t.cards.map((card) => {
            const Icone = ICONES[card.key] ?? Layers;
            const destaque = card.key === "xray";
            return (
              <motion.li
                key={card.key}
                variants={CARTAO}
                className={`relative flex flex-col justify-between gap-4 overflow-hidden rounded-2xl p-4 sm:min-h-60 sm:gap-8 sm:p-6 ${LARGURA[card.key] ?? ""} ${
                  destaque ? "bg-navy col-span-2" : "card"
                }`}
              >
                {destaque && (
                  <>
                    <div className="absolute inset-0">
                      <OndasAzuis />
                    </div>
                    <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#020617]/80 via-[#020617]/20 to-transparent" />
                  </>
                )}
                <div
                  className={`relative z-10 flex size-11 items-center justify-center rounded-xl ${
                    destaque ? "bg-white/15 text-white backdrop-blur-sm" : "bg-primary/10 text-sky"
                  }`}
                >
                  <Icone className="size-5" aria-hidden="true" />
                </div>
                <div className="relative z-10 flex flex-col gap-1.5">
                  <h3 className={`text-[15px] font-medium leading-snug tracking-tight sm:text-lg ${destaque ? "text-white" : "text-text"}`}>{card.title}</h3>
                  <p className={`text-[13px] leading-snug sm:text-sm sm:leading-relaxed ${destaque ? "text-blue-100/80" : "text-muted"}`}>{card.body}</p>
                </div>
              </motion.li>
            );
          })}
        </motion.ul>
      </div>
    </section>
  );
}
