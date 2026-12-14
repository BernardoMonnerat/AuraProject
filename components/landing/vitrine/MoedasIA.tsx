"use client";

import dynamic from "next/dynamic";
import { useState } from "react";
import type { CoinItem } from "@/components/ui/coin-rack-selector";
import type { Vitrine } from "@/lib/vitrine-copy";

/** O three.js só baixa no navegador, depois que a página já abriu; até lá fica o fundo escuro do mesmo tamanho. */
const CoinRackSelector = dynamic(() => import("@/components/ui/coin-rack-selector").then((m) => m.CoinRackSelector), {
  ssr: false,
  loading: () => <div className="min-h-[680px] w-full bg-[#081a40] sm:min-h-[740px]" />,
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
    color: CORES[m.id] ?? "#1d4ed8",
    icon: `/providers/moeda/${m.id}.svg`,
    href: planos,
  }));
  const [ativo, setAtivo] = useState(1);
  const atual = t.lista[ativo] ?? t.lista[0];
  return (
    <section aria-label={`${t.titulo[0]} ${t.titulo[1]}`} className="bg-[#081a40]">
      <CoinRackSelector
        className="min-h-[680px] bg-[radial-gradient(80%_55%_at_50%_0%,#1d4ed8_0%,rgba(29,78,216,0.35)_35%,transparent_70%),radial-gradient(60%_45%_at_50%_100%,rgba(56,189,248,0.25),transparent_70%)] sm:min-h-[740px]"
        items={itens}
        defaultIndex={1}
        interval={3200}
        onActiveChange={(_, i) => setAtivo(i)}
        title={
          <>
            <span className="mb-4 block text-xs font-medium uppercase tracking-[0.2em] text-[#7dd3fc]">{t.rotulo}</span>
            {t.titulo[0]} <span className="bg-gradient-to-r from-[#60a5fa] to-[#7dd3fc] bg-clip-text text-transparent">{t.titulo[1]}</span>
          </>
        }
        footer={
          <div className="mx-5 max-w-xl text-center">
            <p aria-live="polite" className="text-[15px] leading-relaxed text-white/85 sm:text-base">
              <span className="font-semibold text-white">{atual.modelo}:</span> {atual.texto}
            </p>
            <p className="mt-2 text-sm text-white/45">{t.sub}</p>
          </div>
        }
      />
    </section>
  );
}
