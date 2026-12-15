import { destacar } from "@/components/ui/Destaque";
import Link from "next/link";
import { ArrowUp, Check, Lock, Download, CreditCard, Minus, Sparkles } from "lucide-react";
import { COPY, type Lang } from "@/lib/landing-copy";
import { VITRINE } from "@/lib/vitrine-copy";
import { caminho } from "@/lib/rotas";

/** Seções curtas da vitrine: chamada do Studio, garantia, "por que a Aura" e segurança. */

function Titulo({ rotulo, titulo, sub, id }: { rotulo?: string; titulo: string[]; sub: string; id: string }) {
  return (
    <div className="mx-auto max-w-3xl text-center">
      {rotulo && <p className="text-xs font-medium uppercase tracking-[0.2em] text-sky">{rotulo}</p>}
      <h2 id={id} className="mt-3 text-3xl font-semibold tracking-tight sm:text-5xl">
        {titulo[0]} <span className="text-gradient">{titulo[1]}</span>
      </h2>
      <p className="mx-auto mt-4 max-w-xl text-muted sm:text-lg">{sub}</p>
    </div>
  );
}

export function StudioChamada({ lang }: { lang: Lang }) {
  const t = VITRINE[lang].studio;
  return (
    <section className="relative overflow-hidden px-5 py-20 sm:py-28" aria-labelledby="studio-titulo">
      <Titulo rotulo={t.rotulo} titulo={t.titulo} sub={t.sub} id="studio-titulo" />
      <div className="relative mx-auto mt-12 max-w-3xl">
        <div className="pointer-events-none absolute -inset-8 rounded-[3rem] bg-[radial-gradient(closest-side,rgba(14,165,233,0.35),transparent)] blur-3xl" aria-hidden="true" />
        <div className="noite-aura relative overflow-hidden rounded-3xl border border-white/10 p-3 shadow-elev">
          {/* "Tela" do vídeo */}
          <div className="relative grid aspect-video place-items-center overflow-hidden rounded-2xl bg-[radial-gradient(60%_70%_at_50%_40%,rgba(37,99,235,0.45),transparent_70%),linear-gradient(160deg,#0a1530,#030816)]">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/marca/aura-a-512.webp" alt="" loading="lazy" decoding="async" width={160} height={160} className="aura-flutua aura-a-brilho w-28 sm:w-40" />
            <ul className="absolute inset-x-3 bottom-3 flex flex-wrap justify-center gap-2">
              {t.usos.map((u) => (
                <li key={u} className="rounded-full border border-white/15 bg-black/40 px-3 py-1 text-xs text-white/85 backdrop-blur">{u}</li>
              ))}
            </ul>
          </div>
          {/* Caixa do pedido */}
          <div className="mt-3 rounded-2xl border border-white/10 bg-white/[0.04] p-3 text-left">
            <p className="flex items-start gap-2 text-sm text-white/90">
              <Sparkles size={16} className="mt-0.5 shrink-0 text-blue-300" aria-hidden="true" />
              {t.pedido}
            </p>
            <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
              <ul className="flex flex-wrap gap-1.5">
                {t.chips.map((c, i) => (
                  <li key={c} className={`rounded-full px-2.5 py-1 text-xs ${i === 0 ? "bg-blue-500/25 text-white ring-1 ring-blue-400/50" : "bg-white/5 text-white/60"}`}>{c}</li>
                ))}
              </ul>
              <span className="inline-flex items-center gap-1.5 rounded-full bg-white px-3.5 py-1.5 text-xs font-semibold text-[#0b1b45]">
                {t.gerar} <ArrowUp size={14} aria-hidden="true" />
              </span>
            </div>
          </div>
        </div>
      </div>
      <div className="mt-10 text-center">
        <Link href={caminho({ pagina: "studio" }, lang)} className="inline-flex h-12 items-center rounded-full border border-ink/15 bg-ink/[0.04] px-7 font-medium hover:bg-ink/[0.08]">
          {t.cta}
        </Link>
      </div>
    </section>
  );
}

export function Garantia({ lang }: { lang: Lang }) {
  const t = VITRINE[lang].garantia;
  return (
    <section className="px-5 py-10" aria-labelledby="garantia-titulo">
      <div className="relative mx-auto max-w-xl overflow-hidden rounded-3xl border border-blue-400/30 bg-gradient-to-b from-blue-500/15 to-transparent px-6 py-12 text-center shadow-[0_0_80px_-30px_rgba(59,130,246,0.9)]">
        <div className="flex items-center justify-center gap-3">
          <span className="text-6xl font-extralight text-muted/50" aria-hidden="true">(</span>
          <div>
            <p className="text-gradient text-7xl font-semibold leading-none">{t.numero}</p>
            <p className="mt-1 text-[11px] font-medium uppercase tracking-[0.2em] text-muted">{t.sobre}</p>
          </div>
          <span className="text-6xl font-extralight text-muted/50" aria-hidden="true">)</span>
        </div>
        <h2 id="garantia-titulo" className="mt-6 text-2xl font-semibold tracking-tight sm:text-3xl">{destacar(t.titulo)}</h2>
        <p className="mx-auto mt-3 max-w-sm text-muted">{t.texto}</p>
      </div>
    </section>
  );
}

export function PorQueAura({ lang }: { lang: Lang }) {
  const t = VITRINE[lang].porque;
  const tabela = COPY[lang].table;
  return (
    <section className="px-5 py-20 sm:py-28" aria-labelledby="porque-titulo">
      <Titulo rotulo={t.rotulo} titulo={t.titulo} sub={t.sub} id="porque-titulo" />
      <div className="card mx-auto mt-12 max-w-3xl overflow-hidden p-0">
        <table className="w-full text-left text-sm">
          <thead>
            <tr className="border-b border-line">
              {t.colunas.map((c, i) => (
                <th key={i} scope="col" className={`px-4 py-4 font-medium sm:px-6 ${i === 1 ? "bg-primary/10 text-center text-text" : i === 2 ? "text-center text-muted" : ""}`}>
                  {i === 1 ? (
                    <span className="inline-flex items-center gap-1.5">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src="/marca/aura-a-64.png" alt="" width={16} height={16} /> {c}
                    </span>
                  ) : (
                    c
                  )}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {tabela.rows.map((r) => (
              <tr key={r.label} className="border-b border-line last:border-0">
                <th scope="row" className="px-4 py-3.5 font-normal text-text/90 sm:px-6">{r.label}</th>
                {[r.v[0], r.v[1]].map((v, i) => (
                  <td key={i} className={`px-4 py-3.5 text-center sm:px-6 ${i === 0 ? "bg-primary/10" : ""}`}>
                    {v === "sim" ? (
                      <Check size={18} className="mx-auto text-sky" aria-label={tabela.labels.sim} />
                    ) : v === "nao" ? (
                      <Minus size={18} className="mx-auto text-muted/60" aria-label={tabela.labels.nao} />
                    ) : (
                      <span className="text-xs text-muted">{tabela.labels[v] ?? v}</span>
                    )}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}

const ICONES = [Lock, Download, CreditCard];

export function Seguranca({ lang }: { lang: Lang }) {
  const t = VITRINE[lang].seguranca;
  return (
    <section className="px-5 py-20 sm:py-28" aria-labelledby="seguranca-titulo">
      <Titulo rotulo={t.rotulo} titulo={t.titulo} sub={t.sub} id="seguranca-titulo" />
      <ul className="mx-auto mt-12 grid max-w-content gap-3 md:grid-cols-3 md:gap-4">
        {t.cards.map((c, i) => {
          const Icone = ICONES[i];
          return (
            <li key={c.titulo} className="flex gap-4 rounded-3xl border border-dashed border-ink/15 bg-surface/50 p-4 md:block md:p-6">
              <span className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl bg-gradient-to-br from-blue-500/25 to-sky-500/20 text-sky ring-1 ring-blue-400/30 md:h-14 md:w-14">
                <Icone size={22} aria-hidden="true" />
              </span>
              <div>
                <h3 className="text-base font-medium tracking-tight md:mt-5 md:text-lg">{c.titulo}</h3>
                <p className="mt-1 text-sm leading-relaxed text-muted md:mt-2">{c.texto}</p>
              </div>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
