"use client";

import { useState } from "react";
import { Check, Layers, Package, Star } from "lucide-react";
import Button from "@/components/ui/Button";
import { PRECOS, reais } from "@/lib/precos";
import { COMBO_STUDIO, PACOTE_STUDIO, PLANOS_STUDIO, planoStudio, precoStudio, videosPorCreditos, type CicloStudio } from "@/lib/studio";
import { STUDIO_TEXTO } from "@/lib/studio-texto";
import type { LangBase as Lang } from "@/lib/idiomas";
import CompraStudio, { type ProdutoStudio } from "./CompraStudio";

/** Cards dos planos do Studio (mensal ou anual) + pacote avulso + combinado Chat + Studio. `compacto` = versão para dentro do app. */
export default function PlanosStudio({ lang, compacto = false, atual, inicial }: { lang: Lang; compacto?: boolean; atual?: string | null; inicial?: ProdutoStudio | null }) {
  const t = STUDIO_TEXTO[lang].planos;
  const [ciclo, setCiclo] = useState<CicloStudio>("mensal");
  const [comprando, setComprando] = useState<ProdutoStudio | null>(inicial ?? null);
  const exemplos = (creditos: number) => videosPorCreditos(creditos).filter((x) => ["hailuo", "seedance-fast", "veo"].includes(x.id));
  const criador = planoStudio(COMBO_STUDIO.studio)!;
  const economia = PRECOS.pro.mensal + criador.centavos - COMBO_STUDIO.centavos;

  return (
    <div>
      {!compacto && (
        <div className="mx-auto max-w-2xl text-center">
          <p className="text-sm font-medium text-sky">{t.kicker}</p>
          <h2 className="mt-3 text-3xl font-semibold tracking-tightest sm:text-4xl">{t.titulo}</h2>
          <p className="mt-4 leading-relaxed text-muted">{t.sub}</p>
        </div>
      )}

      <div className={`flex justify-center ${compacto ? "mt-1" : "mt-8"}`}>
        <div className="inline-flex rounded-full border border-line p-1 text-sm" role="radiogroup">
          {(["mensal", "anual"] as const).map((c) => (
            <button key={c} type="button" role="radio" aria-checked={ciclo === c} onClick={() => setCiclo(c)} className={`rounded-full px-4 py-1.5 transition-colors ${ciclo === c ? "bg-primary text-white" : "text-muted hover:text-text"}`}>
              {c === "mensal" ? t.mensal : t.anual}
              {c === "anual" && <span className={`ml-1.5 rounded-full px-1.5 py-px text-[10px] ${ciclo === c ? "bg-white/20" : "bg-primary/10 text-primary"}`}>{t.anualSelo}</span>}
            </button>
          ))}
        </div>
      </div>

      <div className={`grid gap-4 ${compacto ? "mt-5 lg:grid-cols-3" : "mt-8 md:grid-cols-3"}`}>
        {PLANOS_STUDIO.map((p) => (
          <div key={p.id} className={`relative flex flex-col rounded-3xl border p-6 ${p.destaque ? "border-primary/60 bg-primary/[0.04] shadow-[0_20px_60px_-30px_rgba(37,99,235,.6)]" : "border-line bg-surface"}`}>
            {p.destaque && (
              <span className="absolute -top-3 right-5 inline-flex items-center gap-1 rounded-full bg-aura-gradient px-2.5 py-1 text-[11px] font-medium text-white">
                <Star size={11} /> {t.destaque}
              </span>
            )}
            <h3 className="font-semibold">{p.nome}</h3>
            <p className="mt-3">
              <span className="text-4xl font-semibold tracking-tightest">{reais(precoStudio(p, ciclo), lang)}</span>
              <span className="text-sm text-muted">{ciclo === "anual" ? t.porAno : t.porMes}</span>
            </p>
            {ciclo === "anual" && <p className="text-xs text-muted">{t.equivaleMes(reais(Math.round(precoStudio(p, "anual") / 12), lang))}</p>}
            <p className="mt-1 text-sm font-medium text-primary">{t.creditosMes(p.creditos)}</p>
            <p className="mt-4 text-xs text-muted">{t.cabe}</p>
            <ul className="mt-2 space-y-1.5 text-sm">
              {exemplos(p.creditos).map((x) => (
                <li key={x.id} className="flex items-center gap-2">
                  <Check size={14} className="shrink-0 text-primary" />
                  {t.linhaVideo(x.videos, x.nome, x.duracao)}
                </li>
              ))}
              <li className="flex items-center gap-2">
                <Check size={14} className="shrink-0 text-primary" />
                {t.marcasPlano(p.marcas)}
              </li>
            </ul>
            <div className="mt-auto pt-6">
              <Button className="w-full" variant={p.destaque ? "primary" : "secondary"} disabled={atual === p.id} onClick={() => setComprando(p.id)}>
                {atual === p.id ? (lang === "en" ? "Current plan" : "Seu plano") : t.assinar}
              </Button>
            </div>
          </div>
        ))}
      </div>

      <div className="mt-4 grid gap-4 md:grid-cols-2">
        <div className="flex flex-col justify-between gap-4 rounded-3xl border border-primary/40 bg-aura-soft p-6">
          <div className="flex items-start gap-3">
            <Layers size={20} className="mt-0.5 shrink-0 text-primary" />
            <div>
              <p className="font-semibold">
                {t.comboTitulo} · {reais(COMBO_STUDIO.centavos, lang)}
                <span className="text-sm font-normal text-muted">{t.porMes}</span>
              </p>
              <p className="mt-1 text-sm text-muted">{t.comboDesc(criador.creditos)}</p>
              <p className="mt-1 text-xs font-medium text-primary">{t.comboEconomia(reais(economia, lang))}</p>
            </div>
          </div>
          <Button onClick={() => setComprando("combo")}>{t.comboBotao}</Button>
        </div>
        <div className="flex flex-col justify-between gap-4 rounded-3xl border border-line bg-surface p-6">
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
      </div>

      {!compacto && (
        <>
          <ul className="mx-auto mt-8 grid max-w-3xl gap-2 text-sm text-muted sm:grid-cols-2">
            {[...t.itens, t.acumulam].map((i) => (
              <li key={i} className="flex items-start gap-2">
                <Check size={14} className="mt-0.5 shrink-0 text-primary" />
                {i}
              </li>
            ))}
          </ul>
          <p className="mt-6 text-center text-sm text-muted">{t.teste}</p>
        </>
      )}

      {comprando && <CompraStudio produto={comprando} ciclo={comprando === "combo" || comprando === "studio-pacote" ? "mensal" : ciclo} lang={lang} onClose={() => setComprando(null)} />}
    </div>
  );
}
