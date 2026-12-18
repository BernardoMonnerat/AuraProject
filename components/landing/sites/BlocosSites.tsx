import Link from "next/link";
import { Check, Globe2, MessageSquareText, Sparkles, Wand2, X } from "lucide-react";
import type { SitesCopy } from "@/lib/sites-copy";

/** Partes fixas da página de sites: passos, preço e a divisa "e tem mais" (sem animação pesada). */

const ICONES_PASSOS = [MessageSquareText, Wand2, Globe2];

export function PassosSites({ t }: { t: SitesCopy["passos"] }) {
  return (
    <section id="como-funciona-site" className="relative mx-auto max-w-content px-5 py-20 sm:py-24" aria-labelledby="sites-passos">
      <p className="text-center text-xs font-semibold uppercase tracking-[0.2em] text-sky">{t.rotulo}</p>
      <h2 id="sites-passos" className="mx-auto mt-3 max-w-3xl text-center text-3xl font-semibold leading-tight tracking-tight sm:text-5xl">
        {t.titulo[0]} <span className="text-gradient">{t.titulo[1]}</span>
      </h2>
      <ol className="relative mt-14 grid gap-5 md:grid-cols-3">
        <div className="pointer-events-none absolute left-[16%] right-[16%] top-8 hidden h-px bg-gradient-to-r from-transparent via-primary/50 to-transparent md:block" aria-hidden="true" />
        {t.itens.map((p, i) => {
          const Icone = ICONES_PASSOS[i];
          return (
            <li key={p.titulo} className="relative rounded-3xl border border-ink/10 bg-elevated/60 p-6 backdrop-blur">
              <div className="flex items-center gap-3">
                <span className="relative grid h-16 w-16 place-items-center rounded-2xl bg-gradient-to-br from-[#1d4ed8] to-[#38bdf8] text-white shadow-[0_0_40px_-10px_rgba(37,99,235,0.9)]">
                  <Icone size={26} aria-hidden="true" />
                  <span className="absolute -right-2 -top-2 grid h-6 w-6 place-items-center rounded-full border border-ink/15 bg-elevated text-xs font-bold text-text">{i + 1}</span>
                </span>
              </div>
              <h3 className="mt-5 text-xl font-semibold">{p.titulo}</h3>
              <p className="mt-2 leading-relaxed text-muted">{p.texto}</p>
            </li>
          );
        })}
      </ol>
      <ul className="mt-8 flex flex-wrap justify-center gap-2">
        {t.chips.map((c) => (
          <li key={c} className="inline-flex items-center gap-1.5 rounded-full border border-ink/10 bg-elevated/60 px-3.5 py-1.5 text-sm text-muted">
            <Check size={14} className="text-sky" aria-hidden="true" />
            {c}
          </li>
        ))}
      </ul>
    </section>
  );
}

export function PrecoSites({ t, criar }: { t: SitesCopy["preco"]; criar: string }) {
  return (
    <section className="relative mx-auto max-w-content px-5 py-20 sm:py-24" aria-labelledby="sites-preco">
      <p className="text-center text-xs font-semibold uppercase tracking-[0.2em] text-sky">{t.rotulo}</p>
      <h2 id="sites-preco" className="mx-auto mt-3 max-w-3xl text-center text-3xl font-semibold leading-tight tracking-tight sm:text-5xl">
        {t.titulo[0]} <span className="text-gradient">{t.titulo[1]}</span>
      </h2>
      <div className="mx-auto mt-12 grid max-w-4xl gap-5 md:grid-cols-2">
        <div className="rounded-3xl border border-ink/10 bg-elevated/40 p-7">
          <h3 className="text-lg font-semibold text-muted">{t.agencia.titulo}</h3>
          <ul className="mt-5 space-y-3">
            {t.agencia.itens.map((x) => (
              <li key={x} className="flex items-start gap-2.5 text-muted">
                <X size={18} className="mt-0.5 shrink-0 text-[#f87171]" aria-hidden="true" />
                {x}
              </li>
            ))}
          </ul>
        </div>
        <div className="relative overflow-hidden rounded-3xl border border-primary/40 bg-gradient-to-br from-primary/15 via-elevated/80 to-elevated/60 p-7 shadow-[0_0_60px_-20px_rgba(37,99,235,0.8)]">
          <div className="pointer-events-none absolute -right-16 -top-16 h-48 w-48 rounded-full bg-primary/30 blur-3xl" aria-hidden="true" />
          <h3 className="relative flex items-center gap-2 text-lg font-semibold">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/marca/aura-a-64.png" alt="" width={20} height={20} className="h-5 w-5" />
            {t.aura.titulo}
          </h3>
          <ul className="relative mt-5 space-y-3">
            {t.aura.itens.map((x) => (
              <li key={x} className="flex items-start gap-2.5">
                <Check size={18} className="mt-0.5 shrink-0 text-sky" aria-hidden="true" />
                {x}
              </li>
            ))}
          </ul>
          <Link href={criar} className="relative mt-7 inline-flex h-12 items-center gap-2 rounded-full bg-gradient-to-r from-[#1d4ed8] to-[#38bdf8] px-6 text-sm font-semibold text-white transition-[filter] hover:brightness-110">
            <Sparkles size={16} aria-hidden="true" />
            {t.cta}
          </Link>
        </div>
      </div>
      <p className="mx-auto mt-6 max-w-2xl text-center text-sm text-text">{t.creditos}</p>
      <p className="mx-auto mt-2 max-w-2xl text-center text-xs text-muted">{t.nota}</p>
    </section>
  );
}

export function MaisSites({ t }: { t: SitesCopy["mais"] }) {
  return (
    <section className="relative mx-auto max-w-content px-5 pb-4 pt-16 text-center" aria-labelledby="sites-mais">
      <div className="mx-auto mb-10 h-px max-w-3xl bg-gradient-to-r from-transparent via-ink/20 to-transparent" aria-hidden="true" />
      <p className="text-xs font-semibold uppercase tracking-[0.2em] text-sky">{t.rotulo}</p>
      <h2 id="sites-mais" className="mx-auto mt-3 max-w-3xl text-3xl font-semibold leading-tight tracking-tight sm:text-5xl">
        {t.titulo[0]} <span className="text-gradient">{t.titulo[1]}</span>
      </h2>
      <p className="mx-auto mt-4 max-w-2xl text-muted">{t.sub}</p>
    </section>
  );
}
