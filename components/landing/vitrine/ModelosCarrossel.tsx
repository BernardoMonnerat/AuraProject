"use client";

import { useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import ProviderMark from "@/components/ui/ProviderMark";
import type { Lang } from "@/lib/landing-copy";
import { VITRINE } from "@/lib/vitrine-copy";
import { PROVIDERS, type ProviderInfo } from "@/lib/providers";

/**
 * Carrossel em leque com as seis famílias de IA: a do meio fica grande e acesa, as dos lados vão diminuindo.
 * Clicar num cartão ou nas setas traz ele para o meio; embaixo aparece o que aquela IA faz de melhor.
 */
export default function ModelosCarrossel({ lang }: { lang: Lang }) {
  const t = VITRINE[lang].modelos;
  const n = t.lista.length;
  const [meio, setMeio] = useState(1);
  const andar = (d: number) => setMeio((m) => (m + d + n) % n);
  const atual = t.lista[meio];

  return (
    <section className="relative overflow-hidden py-20 sm:py-28" aria-labelledby="modelos-titulo">
      <div className="mx-auto max-w-content px-5 text-center">
        <p className="text-xs font-medium uppercase tracking-[0.2em] text-sky">{t.rotulo}</p>
        <h2 id="modelos-titulo" className="mt-3 text-3xl font-semibold tracking-tight sm:text-5xl">
          {t.titulo[0]} <span className="text-gradient">{t.titulo[1]}</span>
        </h2>
        <p className="mx-auto mt-4 max-w-xl text-muted sm:text-lg">{t.sub}</p>
      </div>

      <div className="relative mx-auto mt-14 h-[260px] max-w-content overflow-hidden sm:h-[300px]">
        {t.lista.map((m, i) => {
          // distância até o meio, dando a volta (o último fica à esquerda do primeiro)
          let d = i - meio;
          if (d > n / 2) d -= n;
          if (d < -n / 2) d += n;
          const longe = Math.abs(d);
          const p = PROVIDERS[m.id as keyof typeof PROVIDERS] as ProviderInfo;
          return (
            <button
              key={m.id}
              type="button"
              onClick={() => setMeio(i)}
              aria-label={`${p.family} · ${m.modelo}`}
              aria-current={d === 0 ? "true" : undefined}
              tabIndex={longe > 2 ? -1 : 0}
              className={`absolute left-1/2 top-1/2 flex h-[220px] w-[170px] flex-col justify-between rounded-3xl border p-4 text-left transition-all duration-500 ease-out sm:h-[250px] sm:w-[200px] ${
                d === 0
                  ? "border-violet-400/50 bg-gradient-to-b from-indigo-500/25 via-violet-600/15 to-surface shadow-[0_0_60px_-15px_rgba(139,92,246,0.9)]"
                  : "border-ink/10 bg-surface/80"
              }`}
              style={{
                transform: `translate(-50%, -50%) translateX(calc(${d} * clamp(104px, 15vw, 190px))) scale(${1 - longe * 0.12})`,
                zIndex: 10 - longe,
                opacity: longe > 2 ? 0 : 1 - longe * 0.3,
                pointerEvents: longe > 2 ? "none" : "auto",
              }}
            >
              <span className="grid flex-1 place-items-center">
                <ProviderMark provider={m.id} size={d === 0 ? 76 : 60} logo className="transition-all duration-500" />
              </span>
              <span>
                <span className="block text-base font-semibold leading-tight text-text">{p.family}</span>
                <span className="block text-xs text-muted">{m.modelo}</span>
              </span>
            </button>
          );
        })}
      </div>

      <div className="mx-auto mt-8 flex max-w-2xl items-center gap-4 px-5">
        <button type="button" onClick={() => andar(-1)} aria-label={t.antes} className="grid h-10 w-10 shrink-0 place-items-center rounded-full border border-ink/15 bg-ink/[0.03] hover:bg-ink/10">
          <ChevronLeft size={18} aria-hidden="true" />
        </button>
        <p className="min-h-[3.5rem] flex-1 text-center text-muted" aria-live="polite">
          <span className="font-medium text-text">{atual.modelo}:</span> {atual.texto}
        </p>
        <button type="button" onClick={() => andar(1)} aria-label={t.depois} className="grid h-10 w-10 shrink-0 place-items-center rounded-full border border-ink/15 bg-ink/[0.03] hover:bg-ink/10">
          <ChevronRight size={18} aria-hidden="true" />
        </button>
      </div>
    </section>
  );
}
