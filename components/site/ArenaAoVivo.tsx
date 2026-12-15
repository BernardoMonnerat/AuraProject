"use client";

import { useTr } from "@/components/site/Frases";
import { useEffect, useState } from "react";
import { AlertTriangle, RotateCcw, Sparkles } from "lucide-react";
import ProviderMark from "@/components/ui/ProviderMark";
import { PROVIDERS } from "@/lib/providers";
import type { Provider } from "@/lib/models";
import type { Copy } from "@/lib/landing-copy";

/**
 * Topo da página "Comparar": a mesma pergunta indo para três IAs ao mesmo tempo, as respostas chegando em ritmos
 * diferentes, a divergência aparecendo e a síntese da Aura no fim. Usa os textos do bloco Comparar (exemplo ilustrativo).
 */
export default function ArenaAoVivo({ t, lang }: { t: Copy["compare"]; lang: "pt" | "en" }) {
  const [tempo, setTempo] = useState(0);
  const [rodada, setRodada] = useState(0);
  const trd = useTr();
  const ilustrativo = lang === "pt" ? "Exemplo ilustrativo" : trd("Illustrative example");
  const pensando = lang === "pt" ? "pensando…" : trd("thinking…");
  const repetir = lang === "pt" ? "Ver de novo" : trd("Replay");

  useEffect(() => {
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) { setTempo(999); return; }
    setTempo(0);
    const ini = performance.now();
    let raf = 0;
    const passo = (agora: number) => {
      const s = (agora - ini) / 1000;
      setTempo(s);
      if (s < 9) raf = requestAnimationFrame(passo);
    };
    raf = requestAnimationFrame(passo);
    return () => cancelAnimationFrame(raf);
  }, [rodada]);

  // Volta a rodar sozinho de tempos em tempos.
  useEffect(() => {
    const id = window.setTimeout(() => setRodada((r) => r + 1), 14000);
    return () => window.clearTimeout(id);
  }, [rodada]);

  const digitar = (texto: string, inicio: number, cps: number) => {
    const n = Math.max(0, Math.floor((tempo - inicio) * cps));
    return texto.slice(0, n);
  };
  const pergunta = digitar(t.question, 0, 40);
  const inicios = [1.6, 2.4, 2.0];

  return (
    <div className="card relative overflow-hidden p-5 shadow-[0_30px_80px_-30px_rgba(192,31,53,.6)]" data-sem-revelar>
      <div className="flex items-center justify-between gap-2">
        <span className="rounded-full bg-primary/15 px-2.5 py-0.5 text-[11px] font-medium text-sky">{ilustrativo}</span>
        <button type="button" onClick={() => setRodada((r) => r + 1)} className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-xs text-muted hover:bg-ink/5 hover:text-text">
          <RotateCcw size={12} aria-hidden="true" /> {repetir}
        </button>
      </div>
      <div className="mt-3 min-h-[3rem] rounded-xl border border-line bg-bg/70 px-3 py-2.5 text-sm">
        <span className="text-muted">› </span>{pergunta}
        {pergunta.length < t.question.length && <span className="ml-0.5 inline-block h-4 w-[2px] animate-pulse bg-sky align-middle" />}
      </div>
      <ul className="mt-3 grid gap-2">
        {t.columns.map((c, i) => {
          const info = PROVIDERS[c.provider as Provider];
          const ini = inicios[i];
          const linha = digitar(c.line, ini + 0.8, 34);
          const chegou = tempo > ini;
          return (
            <li key={c.provider} className={`rounded-xl border p-3 transition-all duration-500 ${chegou ? "border-line bg-surface/70 opacity-100" : "border-transparent opacity-40"}`}>
              <div className="flex items-center gap-2 text-xs font-medium">
                <ProviderMark provider={c.provider} size={18} logo /> {info.family}
                {chegou && linha.length < c.line.length && <span className="text-muted">· {pensando}</span>}
              </div>
              <p className="mt-1.5 min-h-[1.25rem] text-sm text-muted">{linha}</p>
            </li>
          );
        })}
      </ul>
      <div className={`mt-3 flex items-center gap-2 rounded-xl border border-dashed border-sky/50 bg-sky/[0.07] px-3 py-2 text-xs transition-all duration-500 ${tempo > 5.2 ? "opacity-100" : "translate-y-2 opacity-0"}`}>
        <AlertTriangle size={14} className="shrink-0 text-sky" aria-hidden="true" /> <span className="font-semibold text-sky">{t.divergence.label}</span> <span className="text-muted">· {t.consensus}</span>
      </div>
      <div className={`mt-3 rounded-xl border border-primary/40 bg-aura-soft p-3 transition-all duration-700 ${tempo > 6 ? "opacity-100" : "translate-y-2 opacity-0"}`}>
        <p className="flex items-center gap-1.5 text-sm font-semibold"><Sparkles size={14} className="text-sky" aria-hidden="true" /> {t.panelTitle}</p>
        <p className="mt-1 text-sm text-text/90">{digitar(t.result, 6.3, 70)}</p>
      </div>
    </div>
  );
}
