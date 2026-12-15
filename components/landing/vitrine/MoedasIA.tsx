"use client";

import dynamic from "next/dynamic";
import { useEffect, useRef, useState } from "react";
import type { CoinItem } from "@/components/ui/coin-rack-selector";
import type { Vitrine } from "@/lib/vitrine-copy";

const Espera = () => <div className="min-h-[680px] w-full noite-aura sm:min-h-[740px]" />;

/** O three.js só baixa quando a prateleira está chegando na tela; até lá fica o fundo escuro do mesmo tamanho. */
const CoinRackSelector = dynamic(() => import("@/components/ui/coin-rack-selector").then((m) => m.CoinRackSelector), {
  ssr: false,
  loading: Espera,
});

/** Cor da face de cada moeda; o logo vai em branco por cima (o da Mistral fica nas cores dele). */
const CORES: Record<string, string> = {
  openai: "#10A37F",
  anthropic: "#D97757",
  google: "#3C7BF4",
  xai: "#24242A",
  meta: "#0866FF",
  mistral: "#17171C",
};

/**
 * Prateleira de moedas 3D com as seis famílias de IA (no lugar do antigo carrossel de cartões).
 * A moeda que sobe é a IA em destaque; embaixo aparece o que ela faz de melhor. Arrastar, clicar ou usar as setas troca.
 */
export default function MoedasIA({ t, planos }: { t: Vitrine["modelos"]; planos: string }) {
  const itens: CoinItem[] = t.lista.map((m) => ({
    id: m.id,
    label: m.modelo,
    color: CORES[m.id] ?? "#9f1428",
    icon: `/providers/moeda/${m.id}.svg`,
    href: planos,
  }));
  const [ativo, setAtivo] = useState(1);
  const caixa = useRef<HTMLElement>(null);
  const [perto, setPerto] = useState(false);
  useEffect(() => {
    const el = caixa.current;
    if (!el) return;
    let espera = 0;
    const obs = new IntersectionObserver((es) => {
      if (!es.some((e) => e.isIntersecting)) return;
      obs.disconnect();
      // Um respiro para a página terminar de abrir antes de montar o 3D.
      espera = window.setTimeout(() => setPerto(true), 250);
    }, { rootMargin: "900px 0px" });
    obs.observe(el);
    return () => {
      obs.disconnect();
      window.clearTimeout(espera);
    };
  }, []);
  const atual = t.lista[ativo] ?? t.lista[0];
  return (
    <section ref={caixa} aria-label={`${t.titulo[0]} ${t.titulo[1]}`} className="dark bg-[#0a241c]">
      {!perto ? <Espera /> : <CoinRackSelector
        className="min-h-[680px] bg-[radial-gradient(80%_55%_at_50%_0%,#8f1226_0%,rgba(159,20,40,0.35)_35%,transparent_70%),radial-gradient(60%_45%_at_50%_100%,rgba(227,169,63,0.25),transparent_70%)] sm:min-h-[740px]"
        items={itens}
        defaultIndex={1}
        interval={3200}
        onActiveChange={(_, i) => setAtivo(i)}
        title={
          <>
            <span className="mb-4 block text-xs font-medium uppercase tracking-[0.2em] text-[#f4cf7e]">{t.rotulo}</span>
            {t.titulo[0]} <span className="text-gradient">{t.titulo[1]}</span>
          </>
        }
        footer={
          <div className="mx-5 max-w-xl text-center">
            <p aria-live="polite" className="text-[15px] leading-relaxed text-white/85 sm:text-base">
              <span className="font-semibold text-white">{atual.modelo}:</span> {atual.texto}
            </p>
            <p className="mt-2 text-sm text-white/75">{t.sub}</p>
          </div>
        }
      />}
    </section>
  );
}
