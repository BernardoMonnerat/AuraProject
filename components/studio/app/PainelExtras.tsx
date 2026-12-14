"use client";

import { BadgeCheck, Captions, Mic, Music } from "lucide-react";
import { EXTRAS_STUDIO, VOZES_NARRACAO, type VozId } from "@/lib/studio";
import { STUDIO_TEXTO } from "@/lib/studio-texto";
import type { LangBase as Lang } from "@/lib/idiomas";
import type { ExtrasEd, Marca } from "./tipos";

/** Acabamento: legenda, narração, música e tela final da marca. Usado no vídeo completo e no acabamento de um clipe. */
export default function PainelExtras({
  lang, extras, setExtras, marcas, marcaId, setMarcaId, limiteMarcas, temFala, onMarcas,
}: {
  lang: Lang; extras: ExtrasEd; setExtras: (e: ExtrasEd) => void; marcas: Marca[]; marcaId: string | null; setMarcaId: (id: string | null) => void;
  limiteMarcas: number; temFala: boolean; onMarcas: () => void;
}) {
  const t = STUDIO_TEXTO[lang].app;
  const caixa = (ativo: boolean, desligado = false) => `flex w-full items-start gap-2 rounded-xl border p-2.5 text-left text-xs transition-colors ${desligado ? "opacity-50" : ""} ${ativo ? "border-primary/60 bg-primary/[0.07]" : "border-line hover:border-ink/20"}`;
  const campo = "mt-2 w-full rounded-lg border border-line bg-bg px-2.5 py-2 text-xs outline-none placeholder:text-muted/50 focus:border-primary";
  const cr = (n: number) => <span className="ml-auto shrink-0 tabular-nums text-muted">+{n} cr</span>;

  return (
    <div className="space-y-2">
      <button type="button" aria-pressed={extras.legenda} onClick={() => setExtras({ ...extras, legenda: !extras.legenda })} className={caixa(extras.legenda)}>
        <Captions size={15} className={`mt-px shrink-0 ${extras.legenda ? "text-primary" : "text-muted"}`} />
        <span><span className="block font-medium">{t.legenda}</span><span className="block text-[11px] text-muted">{t.legendaDesc}</span></span>
        {cr(EXTRAS_STUDIO.legenda.creditos)}
      </button>

      <div className={caixa(extras.narracaoOn && !temFala, temFala)}>
        <Mic size={15} className={`mt-px shrink-0 ${extras.narracaoOn && !temFala ? "text-primary" : "text-muted"}`} />
        <div className="min-w-0 flex-1">
          <button type="button" disabled={temFala} aria-pressed={extras.narracaoOn} onClick={() => setExtras({ ...extras, narracaoOn: !extras.narracaoOn })} className="flex w-full items-start text-left">
            <span><span className="block font-medium">{t.narracao}</span><span className="block text-[11px] text-muted">{t.narracaoDesc}</span></span>
            {cr(EXTRAS_STUDIO.narracao.creditos)}
          </button>
          {extras.narracaoOn && !temFala && (
            <>
              <textarea value={extras.narracao} onChange={(e) => setExtras({ ...extras, narracao: e.target.value.slice(0, EXTRAS_STUDIO.narracao.maxCaracteres) })} rows={3} aria-label={t.narracaoTexto} placeholder={t.narracaoTexto} className={`${campo} resize-none`} />
              <div className="mt-1.5 flex gap-1.5">
                {VOZES_NARRACAO.map((v) => (
                  <button key={v.id} type="button" aria-pressed={extras.voz === v.id} onClick={() => setExtras({ ...extras, voz: v.id as VozId })} className={`rounded-md border px-2 py-1 text-[11px] ${extras.voz === v.id ? "border-primary bg-primary/10" : "border-line text-muted"}`}>
                    {v.nome[lang]}
                  </button>
                ))}
                <span className="ml-auto self-center text-[10px] text-muted">{extras.narracao.length}/{EXTRAS_STUDIO.narracao.maxCaracteres}</span>
              </div>
            </>
          )}
        </div>
      </div>

      <div className={caixa(extras.musicaOn && !temFala, temFala)}>
        <Music size={15} className={`mt-px shrink-0 ${extras.musicaOn && !temFala ? "text-primary" : "text-muted"}`} />
        <div className="min-w-0 flex-1">
          <button type="button" disabled={temFala} aria-pressed={extras.musicaOn} onClick={() => setExtras({ ...extras, musicaOn: !extras.musicaOn })} className="flex w-full items-start text-left">
            <span><span className="block font-medium">{t.musica}</span><span className="block text-[11px] text-muted">{t.musicaDesc}</span></span>
            {cr(EXTRAS_STUDIO.musica.creditos)}
          </button>
          {extras.musicaOn && !temFala && <input value={extras.musica} onChange={(e) => setExtras({ ...extras, musica: e.target.value.slice(0, 200) })} aria-label={t.musicaEstilo} placeholder={t.musicaEx} className={campo} />}
        </div>
      </div>
      {temFala ? <p className="px-1 text-[11px] text-muted">{t.falaSemExtras}</p> : (extras.narracaoOn || extras.musicaOn) && <p className="px-1 text-[11px] text-muted">{t.somTrocado}</p>}

      <div className={caixa(extras.telaFinal && !!marcaId, limiteMarcas === 0)}>
        <BadgeCheck size={15} className={`mt-px shrink-0 ${extras.telaFinal && marcaId ? "text-primary" : "text-muted"}`} />
        <div className="min-w-0 flex-1">
          <button type="button" disabled={!marcas.length} aria-pressed={extras.telaFinal} onClick={() => setExtras({ ...extras, telaFinal: !extras.telaFinal })} className="block w-full text-left">
            <span className="block font-medium">{t.telaFinal}</span>
            <span className="block text-[11px] text-muted">{limiteMarcas === 0 ? t.marcaPlano : t.telaFinalDesc}</span>
          </button>
          {marcas.length > 0 && extras.telaFinal && (
            <select value={marcaId ?? ""} onChange={(e) => setMarcaId(e.target.value || null)} className={campo} aria-label={t.marcas}>
              {marcas.map((m) => (
                <option key={m.id} value={m.id}>{m.nome}</option>
              ))}
            </select>
          )}
          {limiteMarcas > 0 && !marcas.length && (
            <button type="button" onClick={onMarcas} className="mt-1 text-[11px] text-primary hover:underline">{t.semMarca}</button>
          )}
        </div>
      </div>
    </div>
  );
}
