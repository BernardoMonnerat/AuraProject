"use client";

import { useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { Briefcase, Check, GraduationCap, Mic, Scissors, ShoppingBag, Stethoscope, UtensilsCrossed, Wrench } from "lucide-react";
import type { SitesCopy } from "@/lib/sites-copy";

/** "Para o seu negócio": abas por ramo; à esquerda o que a pessoa fala, à direita o site que sai (miniatura). */
const ICONES = [Scissors, UtensilsCrossed, Stethoscope, ShoppingBag, Wrench, GraduationCap];

export default function NegociosSites({ t }: { t: SitesCopy["negocios"] }) {
  const [i, setI] = useState(0);
  const item = t.itens[i];
  const s = item.site;
  return (
    <section className="relative mx-auto max-w-content px-5 py-16 sm:py-20" aria-labelledby="sites-negocios">
      <p className="text-center text-xs font-semibold uppercase tracking-[0.2em] text-sky">{t.rotulo}</p>
      <h2 id="sites-negocios" className="mx-auto mt-3 max-w-3xl text-center text-3xl font-semibold leading-tight tracking-tight sm:text-5xl">
        {t.titulo[0]} <span className="text-gradient">{t.titulo[1]}</span>
      </h2>
      <p className="mx-auto mt-4 max-w-2xl text-center text-muted">{t.sub}</p>

      <div className="mt-10 flex gap-2 overflow-x-auto pb-2 sm:flex-wrap sm:justify-center [&::-webkit-scrollbar]:hidden" role="tablist">
        {t.itens.map((it, k) => {
          const Icone = ICONES[k] ?? Briefcase;
          const ativo = k === i;
          return (
            <button
              key={it.ramo}
              role="tab"
              aria-selected={ativo}
              onClick={() => setI(k)}
              className={`inline-flex shrink-0 items-center gap-2 rounded-full border px-4 py-2 text-sm font-medium transition-colors ${ativo ? "border-transparent text-white" : "border-ink/15 bg-elevated/60 text-muted hover:text-text"}`}
              style={ativo ? { background: it.site.cor } : undefined}
            >
              <Icone size={15} aria-hidden="true" />
              {it.ramo}
            </button>
          );
        })}
      </div>

      <AnimatePresence mode="wait">
        <motion.div
          key={i}
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -10 }}
          transition={{ duration: 0.3 }}
          className="mt-8 grid items-center gap-8 rounded-[2rem] border border-ink/10 bg-elevated/50 p-5 backdrop-blur sm:p-8 lg:grid-cols-2 lg:gap-12"
          role="tabpanel"
        >
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.18em] text-muted">{t.voceFala}</p>
            <div className="mt-3 flex items-start gap-3 rounded-2xl rounded-tl-sm bg-[#005c4b] p-4 text-[15px] leading-relaxed text-white shadow-lg">
              <Mic size={18} className="mt-0.5 shrink-0 text-[#25d366]" aria-hidden="true" />
              <span>“{item.pedido}”</span>
            </div>
            <p className="mt-7 text-xs font-semibold uppercase tracking-[0.18em] text-muted">{t.voceRecebe}</p>
            <ul className="mt-3 space-y-2.5">
              {item.recebe.map((r) => (
                <li key={r} className="flex items-start gap-2.5 text-[15px]">
                  <span className="mt-0.5 grid h-5 w-5 shrink-0 place-items-center rounded-full text-white" style={{ background: s.cor }}>
                    <Check size={12} aria-hidden="true" />
                  </span>
                  {r}
                </li>
              ))}
            </ul>
          </div>

          {/* Miniatura do site (ilustração) */}
          <div className="relative" aria-hidden="true">
            <div className="absolute -inset-4 rounded-[2rem] opacity-40 blur-3xl" style={{ background: s.cor }} />
            <div className="relative overflow-hidden rounded-2xl border border-ink/15 bg-[#0f172a] shadow-elev">
              <div className="flex items-center gap-1.5 border-b border-white/10 px-3 py-2">
                <span className="h-2 w-2 rounded-full bg-white/20" />
                <span className="h-2 w-2 rounded-full bg-white/20" />
                <span className="h-2 w-2 rounded-full bg-white/20" />
              </div>
              <div className="relative overflow-hidden p-6 text-white" style={{ background: `linear-gradient(135deg, ${s.cor}, #0f172a 130%)` }}>
                <div className="absolute -right-8 -top-8 h-32 w-32 rounded-full bg-white/20 blur-2xl" />
                <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-white/80">{s.nome}</p>
                <p className="mt-2 text-2xl font-bold leading-tight sm:text-3xl">{s.frase}</p>
                <span className="mt-4 inline-flex rounded-full bg-white px-4 py-1.5 text-xs font-semibold" style={{ color: s.cor }}>
                  {s.botao}
                </span>
              </div>
              <div className="grid gap-2 p-4 sm:grid-cols-3">
                {s.itens.map(([nome, preco]) => (
                  <div key={nome} className="rounded-xl border border-white/10 bg-white/[0.04] p-3">
                    <div className="mb-2 h-10 rounded-lg opacity-60" style={{ background: `linear-gradient(135deg, ${s.cor}55, transparent)` }} />
                    <p className="text-[12px] text-white/90">{nome}</p>
                    <p className="text-[13px] font-semibold" style={{ color: s.cor }}>
                      {preco}
                    </p>
                  </div>
                ))}
              </div>
              <div className="mx-4 mb-4 rounded-lg bg-[#25d366] py-2 text-center text-[12px] font-semibold text-white">WhatsApp</div>
            </div>
          </div>
        </motion.div>
      </AnimatePresence>
      <p className="mt-4 text-center text-xs text-muted">{t.nota}</p>
    </section>
  );
}
