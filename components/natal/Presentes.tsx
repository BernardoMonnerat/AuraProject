"use client";

import { useMovimentoReduzido } from "@/lib/use-movimento-reduzido";
import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { ArrowRight } from "lucide-react";
import Button from "@/components/ui/Button";
import type { NatalTexto } from "@/lib/natal-texto";
import GloboNeve from "./GloboNeve";

/** Papel, fita e altura de cada caixa: nenhuma é igual à outra, como embaixo da árvore. */
const CAIXAS = [
  { papel: "#b01a30", fita: "#f2c76a", claro: "#cf3b45", h: 118, estampa: "listras" },
  { papel: "#17573f", fita: "#fbf1dc", claro: "#2a7a5a", h: 92, estampa: "bolas" },
  { papel: "#f3e6cd", fita: "#b01a30", claro: "#fffaf0", h: 136, estampa: "xadrez" },
  { papel: "#d9a441", fita: "#8f1226", claro: "#ecc06a", h: 100, estampa: "listras" },
  { papel: "#8f1226", fita: "#e9f1ec", claro: "#b01a30", h: 128, estampa: "bolas" },
  { papel: "#0f3a2e", fita: "#d9a441", claro: "#1c6a4b", h: 108, estampa: "xadrez" },
] as const;

function estampa(tipo: string, cor: string) {
  if (tipo === "listras") return `repeating-linear-gradient(115deg, ${cor} 0 5px, transparent 5px 20px)`;
  if (tipo === "bolas") return `radial-gradient(circle at 10px 10px, ${cor} 2.600px, transparent 3px) 0 0/24px 24px, radial-gradient(circle at 10px 10px, ${cor} 2.600px, transparent 3px) 12px 12px/24px 24px`;
  return `repeating-linear-gradient(0deg, ${cor} 0 2px, transparent 2px 18px), repeating-linear-gradient(90deg, ${cor} 0 2px, transparent 2px 18px)`;
}

/**
 * "Abra um presente": seis caixas embaixo da árvore e um globo de neve que sorteia uma delas. A tampa salta, e o cartão mostra o pedido pronto, que abre na
 * conversa da Aura (/app?q=). Todos são pedidos que o chat faz hoje.
 */
export default function Presentes({ t, globo }: { t: NatalTexto["presentes"]; globo: NatalTexto["globo"] }) {
  const [aberto, setAberto] = useState(0);
  const calmo = useMovimentoReduzido();
  const item = t.itens[aberto];
  const espera = useRef(0);
  useEffect(() => () => window.clearTimeout(espera.current), []);

  /** A neve sobe, e quando começa a baixar o presente sorteado se abre (nunca o que já está aberto). */
  function sortear() {
    window.clearTimeout(espera.current);
    espera.current = window.setTimeout(() => setAberto((a) => (a + 1 + Math.floor(Math.random() * (CAIXAS.length - 1))) % CAIXAS.length), calmo ? 0 : 1300);
  }
  return (
    <section className="relative overflow-hidden px-5 py-20 sm:py-28" aria-labelledby="presentes-titulo">
      <div className="mx-auto max-w-content">
        <div className="mx-auto max-w-4xl text-center">
          <p className="text-sm font-medium text-sky">{t.rotulo}</p>
          <h2 id="presentes-titulo" className="mt-3 text-3xl font-semibold tracking-tight sm:text-5xl">
            {t.titulo[0]} <span className="text-gradient">{t.titulo[1]}</span>
          </h2>
          <p className="mx-auto mt-4 max-w-3xl text-balance text-muted sm:text-lg">{t.sub}</p>
        </div>

        <div className="mx-auto mt-10 grid max-w-5xl items-center gap-6 lg:grid-cols-[1.05fr_1fr] lg:gap-10">
        <figure className="relative m-0">
          <GloboNeve faixa={globo.faixa} rotulo={globo.rotulo} aoChacoalhar={sortear} className="h-[340px] overflow-hidden rounded-4xl shadow-elev sm:h-[440px]" />
          <figcaption className="pointer-events-none absolute inset-x-4 top-4 text-center text-[13px] font-medium text-[#ffe9bf] sm:text-sm">{globo.dica}</figcaption>
        </figure>

        {/* Cartão do presente aberto */}
        <div className="relative min-h-[206px] sm:min-h-[190px]" aria-live="polite">
          <AnimatePresence mode="wait" initial={false}>
            <motion.div
              key={aberto}
              initial={calmo ? { opacity: 0 } : { opacity: 0, y: 26, scale: 0.96 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, transition: { duration: 0.12 } }}
              transition={{ type: "spring", stiffness: 240, damping: 22 }}
              className="rounded-3xl border border-line bg-surface p-5 shadow-elev sm:p-7"
            >
              <p className="text-lg font-semibold">{item.nome}</p>
              <p className="mt-2 text-[15px] leading-relaxed text-muted">{item.pedido}</p>
              <Button size="sm" href={`/app?q=${encodeURIComponent(item.pedido)}`} className="mt-4">
                {t.usar} <ArrowRight size={15} className="rtl:rotate-180" aria-hidden="true" />
              </Button>
            </motion.div>
          </AnimatePresence>
        </div>
        </div>

        <div className="relative mt-12">
          <ul className="relative z-[1] grid grid-cols-3 items-end gap-x-3 gap-y-9 px-1 sm:gap-x-6 md:grid-cols-6">
            {t.itens.map((p, i) => {
              const c = CAIXAS[i];
              const ativa = i === aberto;
              return (
                <li key={p.nome} className="relative">
                  <button
                    type="button"
                    onClick={() => setAberto(i)}
                    aria-pressed={ativa}
                    aria-label={`${t.abrir}: ${p.nome}`}
                    className="group block w-full rounded-lg outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-4 focus-visible:ring-offset-bg"
                  >
                    {/* Tampa com laço */}
                    <motion.span
                      className="relative z-[2] mx-[-4%] block h-[26px] origin-bottom-left rounded-[5px] transition-[filter] group-hover:brightness-110"
                      style={{ background: `${estampa(c.estampa, c.claro)}, ${c.papel}`, backgroundColor: c.papel }}
                      animate={ativa && !calmo ? { y: -22, rotate: -9 } : { y: ativa ? -14 : 0, rotate: 0 }}
                      transition={{ type: "spring", stiffness: 320, damping: 15 }}
                    >
                      <span className="absolute inset-y-0 left-1/2 w-[16%] -translate-x-1/2" style={{ background: c.fita }} />
                      <svg viewBox="0 0 60 30" className="absolute -top-[25px] left-1/2 w-[64px] max-w-[76%] -translate-x-1/2" aria-hidden="true">
                        <path d="M30 26C20 4 4 2 5 13c1 9 14 12 25 13ZM30 26C40 4 56 2 55 13c-1 9-14 12-25 13Z" fill={c.fita} />
                        <path d="M30 26c-6-9-13-13-18-12M30 26c6-9 13-13 18-12" stroke="#000" strokeOpacity=".18" strokeWidth="1.500" fill="none" />
                        <circle cx="30" cy="24" r="5" fill={c.fita} stroke="#000" strokeOpacity=".15" />
                      </svg>
                    </motion.span>
                    {/* Luz saindo da caixa aberta */}
                    <span className={`pointer-events-none absolute inset-x-[6%] z-[1] h-12 rounded-full bg-[#ffd98a] blur-xl transition-opacity duration-300 ${ativa ? "opacity-90" : "opacity-0"}`} style={{ bottom: c.h - 22 }} />
                    <span className="relative z-[1] block overflow-hidden rounded-b-md" style={{ height: c.h, background: `${estampa(c.estampa, c.claro)}, ${c.papel}`, backgroundColor: c.papel }}>
                      <span className="absolute inset-y-0 left-1/2 w-[15%] -translate-x-1/2" style={{ background: c.fita }} />
                      <span className="absolute inset-0 bg-gradient-to-b from-black/25 via-transparent to-black/20" />
                    </span>
                  </button>
                  <p className={`mt-3 text-center text-[12.5px] leading-snug sm:text-sm ${ativa ? "font-semibold text-text" : "text-muted"}`}>{p.nome}</p>
                </li>
              );
            })}
          </ul>
        </div>
      </div>
    </section>
  );
}
