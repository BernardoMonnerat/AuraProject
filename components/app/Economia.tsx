"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { Leaf, X } from "lucide-react";
import AuraMark from "@/components/brand/AuraMark";
import { usePlano } from "./Plano";
import { useIdioma } from "./Idioma";
import { cn } from "@/lib/utils";

/**
 * Modo economia: a Aura continua escolhendo a IA de cada resposta, mas um degrau abaixo (a top só para o que é difícil
 * de verdade, lib/router.ts → economizar). Fica salvo neste navegador e vale no chat e no Aura Code.
 */
const CHAVE = "aura-economia";
const EVENTO = "aura:economia";

export function lerEconomia(): boolean {
  try {
    return localStorage.getItem(CHAVE) === "1";
  } catch {
    return false;
  }
}

export function useEconomia() {
  const [ligado, setLigado] = useState(false);
  useEffect(() => {
    setLigado(lerEconomia());
    const f = () => setLigado(lerEconomia());
    window.addEventListener(EVENTO, f);
    window.addEventListener("storage", f);
    return () => {
      window.removeEventListener(EVENTO, f);
      window.removeEventListener("storage", f);
    };
  }, []);
  const mudar = useCallback((v: boolean) => {
    try {
      localStorage.setItem(CHAVE, v ? "1" : "0");
    } catch {
      /* navegador sem armazenamento: vale só nesta tela */
    }
    setLigado(v);
    window.dispatchEvent(new CustomEvent(EVENTO));
  }, []);
  return { economia: ligado, mudarEconomia: mudar };
}

const TXT = {
  pt: {
    avisa: "A Aura avisa",
    usou: (p: number) => `Você já usou ${p}% das IAs top deste mês.`,
    ritmo: (d: number) => `No seu ritmo, elas acabam por volta do dia ${d}.`,
    pergunta: "Quer ligar o modo economia?",
    explica: "A Aura continua escolhendo a IA de cada resposta, mas deixa as mais caras só para o que é difícil de verdade. Sua cota rende bem mais, sem você precisar escolher nada.",
    ligar: "Ligar modo economia",
    pacote: "Comprar pacote extra",
    depois: "Agora não",
    fechar: "Fechar aviso",
    quaseFim: (p: number) => `Você já usou ${p}% das IAs top deste mês, mesmo no modo economia.`,
    quaseFimTexto: "Quando acabarem, a Aura segue com as IAs leves até o dia 1º. Se precisar de mais, o pacote extra libera mais IAs top neste mês.",
    ligadoOk: "Modo economia ligado. Dá para desligar quando quiser no menu da Aura Auto.",
    nomeModo: "Modo economia",
    descModo: "A Aura escolhe a IA de cada resposta gastando menos: a top só no que é difícil.",
    chip: "Economia",
    chipDica: "Modo economia ligado. Clique para desligar.",
    cotaTop: (p: number) => `IAs top: ${p}% usadas`,
    renova: "renova dia 1º",
  },
  en: {
    avisa: "Aura heads-up",
    usou: (p: number) => `You've used ${p}% of this month's top AIs.`,
    ritmo: (d: number) => `At your pace, they run out around day ${d}.`,
    pergunta: "Turn on saver mode?",
    explica: "Aura keeps choosing the AI for each answer, but saves the expensive ones for what is truly hard. Your allowance lasts much longer, with nothing to pick.",
    ligar: "Turn on saver mode",
    pacote: "Buy extra pack",
    depois: "Not now",
    fechar: "Close",
    quaseFim: (p: number) => `You've used ${p}% of this month's top AIs, even in saver mode.`,
    quaseFimTexto: "When they run out, Aura keeps going with the light AIs until the 1st. Need more? The extra pack unlocks more top AIs this month.",
    ligadoOk: "Saver mode is on. Turn it off anytime in the Aura Auto menu.",
    nomeModo: "Saver mode",
    descModo: "Aura picks each answer's AI spending less: top AIs only for hard work.",
    chip: "Saver",
    chipDica: "Saver mode is on. Click to turn it off.",
    cotaTop: (p: number) => `Top AIs: ${p}% used`,
    renova: "resets on the 1st",
  },
};
export const textoEconomia = (lang: string) => (lang === "pt" ? TXT.pt : TXT.en);

/** Em que dia do mês a cota acaba no ritmo atual (null se dura o mês todo). */
function diaQueAcaba(pct: number, agora = new Date()): number | null {
  const dia = agora.getUTCDate();
  const total = new Date(Date.UTC(agora.getUTCFullYear(), agora.getUTCMonth() + 1, 0)).getUTCDate();
  if (pct <= 0 || dia < 3) return null; // começo do mês: ainda não dá para medir o ritmo
  const d = Math.ceil((dia * 100) / pct);
  return d < total ? Math.max(d, dia) : null;
}

/**
 * Aviso da Aura quando a cota das IAs top está acabando (Pro e Business): oferece o modo economia (e o pacote extra).
 * Aparece com 80% usados, ou antes (a partir de 50%) se no ritmo atual a cota acabaria 5 dias antes do fim do mês.
 * Com a economia ligada, só volta com 95%. Fechar esconde até a próxima faixa (80 → 95) ou o mês seguinte.
 */
export function AvisoAura({ className, extra }: { className?: string; extra?: React.ReactNode }) {
  const { uso } = usePlano();
  const lang = useIdioma();
  const t = textoEconomia(lang);
  const { economia, mudarEconomia } = useEconomia();
  const [fechado, setFechado] = useState<string | null>(null);
  const [ok, setOk] = useState(false);

  const pct = uso?.premiumPct ?? 0;
  const pago = uso?.plano === "pro" || uso?.plano === "business";
  const fim = diaQueAcaba(pct);
  const total = new Date(Date.UTC(new Date().getUTCFullYear(), new Date().getUTCMonth() + 1, 0)).getUTCDate();
  const faixa = economia ? (pct >= 95 ? "95e" : null) : pct >= 95 ? "95" : pct >= 80 ? "80" : pct >= 50 && fim !== null && fim <= total - 5 ? "ritmo" : null;
  const chave = `aura-aviso-cota:${new Date().toISOString().slice(0, 7)}:${faixa}`;

  useEffect(() => {
    try {
      setFechado(localStorage.getItem(chave) ? chave : null);
    } catch {
      setFechado(null);
    }
  }, [chave]);

  if (ok)
    return (
      <div role="status" className={cn("flex items-center gap-2 rounded-2xl border border-primary/30 bg-aura-soft px-3.5 py-2.5 text-sm", className)}>
        <Leaf size={15} className="shrink-0 text-primary" /> {t.ligadoOk}
        <button type="button" aria-label={t.fechar} onClick={() => setOk(false)} className="ml-auto rounded-md p-1 text-muted hover:text-text">
          <X size={14} />
        </button>
      </div>
    );
  if (!uso?.logado || !pago || !faixa || uso.premiumEsgotado || fechado === chave) return null;

  const esconder = () => {
    try {
      localStorage.setItem(chave, "1");
    } catch {
      /* sem armazenamento */
    }
    setFechado(chave);
  };

  return (
    <div role="alert" className={cn("relative overflow-hidden rounded-2xl border border-amber-400/40 bg-amber-400/[0.08] p-3.5 text-sm shadow-sm", className)}>
      <button type="button" aria-label={t.fechar} onClick={esconder} className="absolute right-2 top-2 rounded-md p-1 text-muted hover:text-text">
        <X size={14} />
      </button>
      <p className="flex items-center gap-2 pr-6 text-[13px] font-semibold">
        <AuraMark size={18} /> {t.avisa}
      </p>
      {economia ? (
        <>
          <p className="mt-1.5">{t.quaseFim(pct)}</p>
          <p className="mt-1 text-muted">{t.quaseFimTexto}</p>
        </>
      ) : (
        <>
          <p className="mt-1.5">
            {t.usou(pct)} {fim ? t.ritmo(fim) : ""} <strong className="font-medium">{t.pergunta}</strong>
          </p>
          <p className="mt-1 text-muted">{t.explica}</p>
        </>
      )}
      <div className="mt-3 flex flex-wrap items-center gap-2">
        {!economia && (
          <button
            type="button"
            onClick={() => {
              mudarEconomia(true);
              esconder();
              setOk(true);
            }}
            className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-aura-gradient px-3.5 text-[13px] font-medium text-white hover:brightness-110"
          >
            <Leaf size={14} /> {t.ligar}
          </button>
        )}
        <Link href="/app/settings#pacote" className="inline-flex h-9 items-center rounded-xl border border-ink/15 px-3.5 text-[13px] hover:bg-ink/[0.06]">
          {t.pacote}
        </Link>
        {extra}
        <button type="button" onClick={esconder} className="h-9 px-2 text-[13px] text-muted hover:text-text">
          {t.depois}
        </button>
      </div>
    </div>
  );
}

/** Linha do modo economia no menu de IAs (logo abaixo da Aura Auto). Ligar também volta para a Aura Auto. */
export function OpcaoEconomia({ aoLigar }: { aoLigar?: () => void }) {
  const lang = useIdioma();
  const t = textoEconomia(lang);
  const { economia, mudarEconomia } = useEconomia();
  return (
    <button
      type="button"
      role="menuitemcheckbox"
      aria-checked={economia}
      onClick={() => {
        mudarEconomia(!economia);
        if (!economia) aoLigar?.();
      }}
      className={cn("mt-1 flex w-full items-center gap-2.5 rounded-xl px-3 py-2.5 text-left transition-colors hover:bg-ink/[0.05]", economia && "bg-primary/[0.07]")}
    >
      <Leaf size={15} className="shrink-0 text-primary" />
      <span className="min-w-0 flex-1">
        <span className="block text-sm font-medium">{t.nomeModo}</span>
        <span className="block text-[11px] leading-snug text-muted">{t.descModo}</span>
      </span>
      <span aria-hidden="true" className={cn("relative h-5 w-9 shrink-0 rounded-full transition-colors", economia ? "bg-primary" : "bg-ink/15")}>
        <span className={cn("absolute top-0.5 h-4 w-4 rounded-full bg-white shadow transition-all", economia ? "left-[18px]" : "left-0.5")} />
      </span>
    </button>
  );
}

/** Selo "Economia" (quando ligado) e medidor da cota das IAs top, para a linha embaixo da caixa de mensagem. */
export function SeloEconomia() {
  const lang = useIdioma();
  const t = textoEconomia(lang);
  const { economia, mudarEconomia } = useEconomia();
  if (!economia) return null;
  return (
    <button type="button" title={t.chipDica} onClick={() => mudarEconomia(false)} className="inline-flex items-center gap-1 rounded-full border border-primary/30 bg-primary/[0.08] px-2 py-0.5 text-[11px] text-primary hover:bg-primary/[0.14]">
      <Leaf size={11} /> {t.chip}
    </button>
  );
}

export function MedidorCotaTop({ pct }: { pct: number }) {
  const lang = useIdioma();
  const t = textoEconomia(lang);
  const p = Math.min(100, Math.max(0, pct));
  return (
    <span className="inline-flex items-center gap-1.5" title={t.renova}>
      <span className="h-1.5 w-14 overflow-hidden rounded-full bg-ink/10" role="progressbar" aria-valuenow={p} aria-valuemin={0} aria-valuemax={100} aria-label={t.cotaTop(p)}>
        <span className={cn("block h-full rounded-full", p >= 80 ? "bg-amber-400" : "bg-aura-gradient")} style={{ width: `${p}%` }} />
      </span>
      <span className={p >= 80 ? "text-amber-700 dark:text-amber-300" : undefined}>{t.cotaTop(p)}</span>
    </span>
  );
}
