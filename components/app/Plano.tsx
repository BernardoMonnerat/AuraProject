"use client";

import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from "react";
import Link from "next/link";
import { Sparkles } from "lucide-react";
import type { UsoPlano } from "@/app/api/uso/route";
import { useT } from "./Idioma";
import { cn } from "@/lib/utils";
import { MedidorCotaTop, SeloEconomia } from "./Economia";

/** Plano e uso de quem está na tela (com conta ou visitante). Atualiza ao abrir e depois de cada resposta. */
type Ctx = { uso: UsoPlano | null; logado: boolean; atualizar: () => void };
const PlanoCtx = createContext<Ctx>({ uso: null, logado: false, atualizar: () => undefined });

/** Avisa a tela para reler o uso (ex.: depois de uma resposta). */
export const avisarUso = () => window.dispatchEvent(new CustomEvent("aura:uso"));

export function ProvedorPlano({ logado, children }: { logado: boolean; children: ReactNode }) {
  const [uso, setUso] = useState<UsoPlano | null>(null);
  const atualizar = useCallback(() => {
    fetch("/api/uso", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((j: UsoPlano | null) => j && setUso(j))
      .catch(() => undefined);
  }, []);
  useEffect(() => {
    atualizar();
    const f = () => setTimeout(atualizar, 400); // o servidor grava o custo logo depois da resposta
    window.addEventListener("aura:uso", f);
    window.addEventListener("focus", atualizar);
    return () => {
      window.removeEventListener("aura:uso", f);
      window.removeEventListener("focus", atualizar);
    };
  }, [atualizar]);
  return <PlanoCtx.Provider value={{ uso, logado, atualizar }}>{children}</PlanoCtx.Provider>;
}

export const usePlano = () => useContext(PlanoCtx);

const linkCta = "font-medium text-primary hover:underline";

/** Linha discreta embaixo da caixa de mensagem: plano, quanto resta e o próximo passo. */
export function BarraPlano({ className }: { className?: string }) {
  const { uso } = usePlano();
  const t = useT().novo;
  if (!uso) return <p className={cn("h-4", className)} />;
  const nome = t.planos[uso.plano] ?? uso.plano;
  const pouco = uso.hoje.restantes <= Math.max(2, Math.round(uso.hoje.limite * 0.2));
  const next = typeof window !== "undefined" ? encodeURIComponent(window.location.pathname) : "%2Fapp";

  return (
    <p className={cn("flex flex-wrap items-center justify-center gap-x-2 gap-y-1 text-center text-[11.5px] text-muted", className)}>
      <span className="inline-flex items-center gap-1 rounded-full border border-line px-2 py-0.5 text-[11px] text-text/90">
        <Sparkles size={11} className="text-primary" /> {nome}
      </span>
      {uso.plano === "visitante" || uso.plano === "free" ? (
        <span className={pouco ? "text-amber-700 dark:text-amber-300" : undefined}>{t.barra.hoje(uso.hoje.restantes, uso.hoje.limite)}</span>
      ) : uso.plano === "pro" || uso.plano === "business" ? (
        <MedidorCotaTop pct={uso.premiumPct ?? 0} />
      ) : (
        <span className={uso.mesPct >= 80 ? "text-amber-700 dark:text-amber-300" : undefined}>{t.barra.mes(uso.mesPct)}</span>
      )}
      <SeloEconomia />
      {uso.plano === "visitante" && (
        <>
          <span aria-hidden="true">·</span>
          <Link href={`/login?next=${next}`} className={linkCta}>
            {t.barra.criarConta}
          </Link>
        </>
      )}
      {uso.plano === "free" && (
        <>
          <span aria-hidden="true">·</span>
          <Link href="/app/upgrade" className={linkCta}>
            {t.barra.assinar}
          </Link>
        </>
      )}
      {(uso.plano === "pro" || uso.plano === "business") && (uso.premiumEsgotado || uso.mesPct >= 80) && (
        <>
          <span aria-hidden="true">·</span>
          {uso.premiumEsgotado && <span>{t.barra.premiumEsgotado}</span>}
          <Link href="/app/settings#pacote" className={linkCta}>
            {t.barra.pacote}
          </Link>
        </>
      )}
    </p>
  );
}
