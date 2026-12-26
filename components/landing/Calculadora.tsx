"use client";

import { CASAS, CASAS_VISIVEIS, converter, moedaDe, valorCheio } from "@/lib/moedas";
import { destacar } from "@/components/ui/Destaque";
import { idioma } from "@/lib/idiomas";
import { useState } from "react";
import NumberFlow from "@number-flow/react";
import { Check } from "lucide-react";
import { PRECOS } from "@/lib/precos";
import type { Copy, Lang } from "@/lib/landing-copy";

/** Calculadora "uma assinatura no lugar de várias". Valores aproximados, explicados na nota abaixo. */
export default function Calculadora({ t, lang }: { t: Copy["calc"]; lang: Lang }) {
  const [marcados, setMarcados] = useState<string[]>(["gpt", "claude"]);
  const moeda = moedaDe(lang);
  const aura = valorCheio(converter(PRECOS.pro.mensal, moeda), moeda);
  const total = t.items.filter((i) => marcados.includes(i.id)).reduce((s, i) => s + i.price, 0);
  const economia = Math.max(0, (total - aura) * 12);
  const fmt = { style: "currency", currency: moeda, maximumFractionDigits: 0 } as const;
  const locale = idioma(lang).tag;

  function alternar(id: string) {
    setMarcados((m) => (m.includes(id) ? m.filter((x) => x !== id) : [...m, id]));
  }

  return (
    <section className="border-y border-line bg-surface/30" aria-labelledby="calc-titulo">
      <div className="mx-auto grid max-w-content gap-10 px-5 py-20 sm:py-24 lg:grid-cols-2 lg:items-center">
        <div>
          <p className="text-sm font-medium text-sky">{t.kicker}</p>
          <h2 id="calc-titulo" className="mt-3 text-3xl font-semibold tracking-tight sm:text-4xl">
            {destacar(t.title)}
          </h2>
          <p className="mt-4 text-[17px] leading-relaxed text-muted">{t.body}</p>

          <ul className="mt-8 grid gap-2 sm:grid-cols-2">
            {t.items.map((i) => {
              const on = marcados.includes(i.id);
              return (
                <li key={i.id}>
                  <button
                    type="button"
                    onClick={() => alternar(i.id)}
                    aria-pressed={on}
                    className={`flex w-full items-center justify-between gap-3 rounded-xl border px-4 py-3 text-left text-sm transition-colors ${
                      on ? "border-primary/60 bg-primary/10 text-text" : "border-line text-muted hover:border-line-strong"
                    }`}
                  >
                    <span className="flex items-center gap-2.5">
                      <span className={`flex h-5 w-5 items-center justify-center rounded-md border ${on ? "border-primary bg-primary text-white" : "border-line-strong"}`}>
                        {on && <Check size={13} />}
                      </span>
                      {i.name}
                    </span>
                    <span className="tabular text-xs text-muted">≈ {i.price.toLocaleString(idioma(lang).tag, { style: "currency", currency: moeda, minimumFractionDigits: 0, maximumFractionDigits: CASAS[moeda] })}</span>
                  </button>
                </li>
              );
            })}
          </ul>
          <p className="mt-4 text-xs leading-relaxed text-muted">{t.note}</p>
        </div>

        <div className="card grid gap-6 p-7 shadow-elev">
          <div className="flex items-baseline justify-between gap-4">
            <span className="text-sm text-muted">{t.youPay}</span>
            <span className="text-2xl font-semibold text-muted">
              <span className="line-through decoration-sky/60">
                <NumberFlow value={total} locales={locale} format={fmt} />
              </span>
              <span className="text-sm font-normal">{t.perMonth}</span>
            </span>
          </div>
          <div className="flex items-baseline justify-between gap-4">
            <span className="text-sm text-muted">{t.withAura}</span>
            <span className="text-3xl font-semibold">
              <NumberFlow value={aura} locales={locale} format={{ style: "currency", currency: moeda, maximumFractionDigits: CASAS_VISIVEIS[moeda], minimumFractionDigits: CASAS_VISIVEIS[moeda] }} />
              <span className="text-sm font-normal text-muted">{t.perMonth}</span>
            </span>
          </div>
          <div className="rounded-2xl bg-aura-gradient p-5 text-white">
            <p className="text-sm text-white/80">{t.save}</p>
            <p className="mt-1 text-4xl font-semibold tracking-tight">
              <NumberFlow value={economia} locales={locale} format={fmt} />
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}
