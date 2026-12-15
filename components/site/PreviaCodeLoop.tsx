"use client";

import { useEffect, useRef, useState } from "react";
import { Code2 } from "lucide-react";
import { PreviaRolando } from "@/components/landing/vitrine/AuraEmUso";

/**
 * Janela do topo da página do Aura Code: o pedido da pessoa e a prévia do site de exemplo (Casa de Pedra), que rola
 * sozinha em ciclo (13 s rolando, 3 s parada no fim). Só anda quando aparece na tela; com "reduzir movimento", fica
 * parada no último quadro.
 */
export default function PreviaCodeLoop({ lang, pedido, selo, endereco }: { lang: "pt" | "en"; pedido: string; selo: string; endereco: string }) {
  const caixa = useRef<HTMLDivElement>(null);
  const [progresso, setProgresso] = useState(0);
  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      setProgresso(1);
      return;
    }
    const el = caixa.current;
    if (!el) return;
    let visivel = false;
    const obs = new IntersectionObserver(([e]) => (visivel = e.isIntersecting), { threshold: 0.2 });
    obs.observe(el);
    let t = 0;
    const id = window.setInterval(() => {
      if (!visivel) return;
      t = (t + 100) % 17000;
      setProgresso(Math.min(1, Math.max(0, (t - 1000) / 13000)));
    }, 100);
    return () => {
      obs.disconnect();
      window.clearInterval(id);
    };
  }, []);
  return (
    <div ref={caixa} className="overflow-hidden rounded-2xl border border-line bg-surface shadow-elev">
      <div className="flex items-start gap-2.5 border-b border-line px-4 py-3">
        <span className="grid h-7 w-7 shrink-0 place-items-center rounded-lg bg-primary/15 text-primary">
          <Code2 size={14} aria-hidden="true" />
        </span>
        <p className="rounded-2xl rounded-tl-md bg-primary px-3 py-2 text-[13px] leading-snug text-white">{pedido}</p>
      </div>
      <div className="relative">
        <div className="flex items-center gap-1.5 border-b border-black/10 bg-[#f4f1ec] px-3 py-1.5">
          <span className="h-2 w-2 rounded-full bg-[#ff5f57]" />
          <span className="h-2 w-2 rounded-full bg-[#febc2e]" />
          <span className="h-2 w-2 rounded-full bg-[#28c840]" />
          <span className="ml-2 truncate rounded bg-white px-2 py-0.5 text-[10px] text-black/70">{endereco}</span>
        </div>
        <PreviaRolando lang={lang} progresso={progresso} />
        <span className="absolute bottom-1.5 right-1.5 rounded bg-black/45 px-1.5 py-0.5 text-[9px] font-medium text-white/85 backdrop-blur-sm">{selo}</span>
      </div>
    </div>
  );
}
