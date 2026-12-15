"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { Check, ChevronDown, Coins, Plus, RectangleHorizontal, Sparkles } from "lucide-react";
import type { Demo } from "@/lib/demo-copy";
import { FotoExemplo } from "./AuraEmUso";

/**
 * "Qualquer imagem. É só descrever.": texto à esquerda e, à direita, o gerador de imagens da Aura se usando sozinho:
 * o pedido é digitado, o botão Gerar acende e as 4 fotos aparecem. Repete enquanto estiver na tela.
 * Créditos: Nano Banana Pro gasta 2 por imagem (lib/studio.ts), então 4 imagens = 8.
 */
export default function Imagens({ t, fotos, href }: { t: Demo["imagens"]; fotos: string[] | null; href: string }) {
  const [ms, setMs] = useState(0);
  const [naTela, setNaTela] = useState(false);
  const [parado, setParado] = useState(false);
  const caixa = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setParado(window.matchMedia("(prefers-reduced-motion: reduce)").matches);
    const el = caixa.current;
    if (!el) return;
    const obs = new IntersectionObserver(([e]) => setNaTela(e.isIntersecting), { threshold: 0.3 });
    obs.observe(el);
    return () => obs.disconnect();
  }, []);

  const digitar = Math.min(2600, t.pedido.length * 30);
  const gerar = digitar + 700;
  const fotosEm = gerar + 1400;
  const total = fotosEm + 4 * 400 + 6000;

  useEffect(() => {
    if (!naTela || parado) return;
    const id = setInterval(() => setMs((v) => (v + 100 >= total ? 0 : v + 100)), 100);
    return () => clearInterval(id);
  }, [naTela, parado, total]);

  const agora = parado ? total : ms;
  const texto = t.pedido.slice(0, Math.floor(Math.min(1, agora / digitar) * t.pedido.length));
  const gerando = agora >= gerar && agora < fotosEm;

  return (
    <section className="relative overflow-hidden px-5 py-20 sm:py-28" aria-labelledby="imagens-titulo">
      <div className="mx-auto grid max-w-content items-center gap-12 lg:grid-cols-[0.85fr_1.15fr]">
        <div>
          <p className="text-xs font-medium uppercase tracking-[0.2em] text-sky">{t.rotulo}</p>
          <h2 id="imagens-titulo" className="mt-3 text-4xl font-semibold leading-[1.08] tracking-tight sm:text-5xl">
            {t.titulo[0]}
            <br />
            <span className="text-gradient">{t.titulo[1]}</span>
          </h2>
          <p className="mt-5 max-w-md text-lg leading-relaxed text-muted">{t.sub}</p>
          <ul className="mt-6 space-y-3">
            {t.pontos.map((p) => (
              <li key={p} className="flex items-center gap-3 text-[15px]">
                <span className="grid h-6 w-6 place-items-center rounded-full bg-primary/15 text-primary">
                  <Check size={14} aria-hidden="true" />
                </span>
                {p}
              </li>
            ))}
          </ul>
          <Link href={href} className="mt-8 inline-flex h-12 items-center rounded-full bg-aura-gradient px-7 font-medium text-white shadow-glow hover:brightness-110">
            {t.cta}
          </Link>
        </div>

        <div ref={caixa} className="relative">
          <div className="pointer-events-none absolute -inset-6 rounded-[3rem] bg-[radial-gradient(closest-side,rgba(227,169,63,0.25),transparent)] blur-3xl" aria-hidden="true" />
          <div className="noite-aura relative rounded-3xl border border-white/10 p-3 shadow-elev sm:p-4">
            <div className="grid grid-cols-2 gap-2.5">
              {t.itens.map((r, i) => (
                <div key={r} className="relative aspect-[16/10] overflow-hidden rounded-xl bg-white/[0.04]">
                  {gerando && <div className="absolute inset-0 animate-pulse bg-[linear-gradient(110deg,transparent,rgba(255,255,255,0.08),transparent)]" aria-hidden="true" />}
                  <FotoExemplo i={i} src={fotos?.[i]} rotulo={r} selo={t.ilustrativa} visivel={agora >= fotosEm + i * 400} className="absolute inset-0" />
                </div>
              ))}
            </div>
            {/* Caixa do pedido */}
            <div className="mt-3 rounded-2xl border border-white/10 bg-white/[0.05] p-3.5">
              <p className="flex min-h-[1.5rem] items-start gap-2 text-sm text-white/90">
                <Sparkles size={16} className="mt-0.5 shrink-0 text-sky" aria-hidden="true" />
                <span>
                  {texto}
                  {agora < gerar && <span className="ml-0.5 inline-block h-4 w-px translate-y-0.5 animate-pulse bg-white" />}
                </span>
              </p>
              <div className="mt-3 flex flex-wrap items-center gap-2">
                <span className="grid h-8 w-8 place-items-center rounded-full border border-white/15 text-white/80">
                  <Plus size={14} aria-hidden="true" />
                </span>
                <span className="inline-flex h-8 items-center gap-1.5 rounded-full border border-white/15 bg-white/5 px-3 text-xs text-white/85">
                  <span className="h-3.5 w-3.5 rounded-full bg-[conic-gradient(#facc15,#fde68a,#facc15)]" aria-hidden="true" />
                  {t.modelo}
                  <ChevronDown size={13} className="text-white/75" aria-hidden="true" />
                </span>
                <span className="inline-flex h-8 items-center gap-1.5 rounded-full border border-white/15 bg-white/5 px-3 text-xs text-white/85">
                  <RectangleHorizontal size={13} aria-hidden="true" /> {t.formato}
                </span>
                <span
                  className={`ml-auto inline-flex h-9 items-center gap-2 rounded-full px-4 text-sm font-semibold transition-all ${
                    gerando ? "scale-95 bg-sky text-[#0c251c]" : "bg-white text-[#133629]"
                  }`}
                >
                  {t.gerar}
                  <span className="inline-flex items-center gap-1 text-xs font-medium opacity-70">
                    <Coins size={12} aria-hidden="true" /> 8
                  </span>
                </span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
