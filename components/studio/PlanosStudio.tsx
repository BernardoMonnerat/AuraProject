"use client";

import { useState } from "react";
import { Check, Package, Star } from "lucide-react";
import Button from "@/components/ui/Button";
import { reais } from "@/lib/precos";
import { PACOTE_STUDIO, PLANOS_STUDIO, videosPorCreditos, type PlanoStudioId } from "@/lib/studio";
import { STUDIO_TEXTO } from "@/lib/studio-texto";
import type { Lang } from "@/lib/landing-copy";
import CompraStudio from "./CompraStudio";

/** Cards dos planos do Studio + pacote avulso. `compacto` = versão para dentro do app. */
export default function PlanosStudio({ lang, compacto = false, atual }: { lang: Lang; compacto?: boolean; atual?: string | null }) {
  const t = STUDIO_TEXTO[lang].planos;
  const [comprando, setComprando] = useState<PlanoStudioId | "studio-pacote" | null>(null);
  // Exemplos: o modelo econômico, o recomendado e o de fala, para dar noção do que cabe.
  const exemplos = (creditos: number) => videosPorCreditos(creditos).filter((x) => ["hailuo", "seedance-fast", "veo"].includes(x.id));

  return (
    <div>
      {!compacto && (
        <div className="mx-auto max-w-2xl text-center">
          <p className="text-sm font-medium text-sky">{t.kicker}</p>
          <h2 className="mt-3 text-3xl font-semibold tracking-tightest sm:text-4xl">{t.titulo}</h2>
          <p className="mt-4 leading-relaxed text-muted">{t.sub}</p>
        </div>
      )}
      <div className={`grid gap-4 ${compacto ? "mt-2 lg:grid-cols-3" : "mt-10 md:grid-cols-3"}`}>
        {PLANOS_STUDIO.map((p) => (
          <div key={p.id} className={`relative flex flex-col rounded-3xl border p-6 ${p.destaque ? "border-primary/60 bg-primary/[0.04] shadow-[0_20px_60px_-30px_rgba(37,99,235,.6)]" : "border-line bg-surface"}`}>
            {p.destaque && (
              <span className="absolute -top-3 right-5 inline-flex items-center gap-1 rounded-full bg-aura-gradient px-2.5 py-1 text-[11px] font-medium text-white">
                <Star size={11} /> {t.destaque}
              </span>
            )}
            <h3 className="font-semibold">{p.nome}</h3>
            <p className="mt-3">
              <span className="text-4xl font-semibold tracking-tightest">{reais(p.centavos, lang)}</span>
              <span className="text-sm text-muted">{t.porMes}</span>
            </p>
            <p className="mt-1 text-sm font-medium text-primary">{t.creditosMes(p.creditos)}</p>
            <p className="mt-4 text-xs text-muted">{t.cabe}</p>
            <ul className="mt-2 space-y-1.5 text-sm">
              {exemplos(p.creditos).map((x) => (
                <li key={x.id} className="flex items-center gap-2">
                  <Check size={14} className="shrink-0 text-primary" />
                  {t.linhaVideo(x.videos, x.nome, x.duracao)}
                </li>
              ))}
            </ul>
            <div className="mt-auto pt-6">
              <Button className="w-full" variant={p.destaque ? "primary" : "secondary"} disabled={atual === p.id} onClick={() => setComprando(p.id)}>
                {atual === p.id ? (lang === "en" ? "Current plan" : "Seu plano") : t.assinar}
              </Button>
            </div>
          </div>
        ))}
      </div>

      <div className="mt-4 flex flex-col items-start justify-between gap-4 rounded-3xl border border-line bg-surface p-6 sm:flex-row sm:items-center">
        <div className="flex items-start gap-3">
          <Package size={20} className="mt-0.5 shrink-0 text-primary" />
          <div>
            <p className="font-semibold">
              {t.pacoteTitulo} · {reais(PACOTE_STUDIO.centavos, lang)}
            </p>
            <p className="mt-1 text-sm text-muted">{t.pacoteDesc(PACOTE_STUDIO.creditos)}</p>
          </div>
        </div>
        <Button variant="secondary" onClick={() => setComprando("studio-pacote")}>{t.pacoteBotao}</Button>
      </div>

      {!compacto && (
        <>
          <ul className="mx-auto mt-8 grid max-w-3xl gap-2 text-sm text-muted sm:grid-cols-2">
            {t.itens.map((i) => (
              <li key={i} className="flex items-start gap-2">
                <Check size={14} className="mt-0.5 shrink-0 text-primary" />
                {i}
              </li>
            ))}
          </ul>
          <p className="mt-6 text-center text-sm text-muted">{t.teste}</p>
        </>
      )}

      {comprando && <CompraStudio produto={comprando} lang={lang} onClose={() => setComprando(null)} />}
    </div>
  );
}
