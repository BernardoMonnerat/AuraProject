"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import Link from "next/link";
import { ArrowUp, Braces, Camera, FileSpreadsheet, Globe, MessageCircle, Plus } from "lucide-react";
import type { Demo } from "@/lib/demo-copy";

type Chave = keyof Demo["conexoes"]["itens"];

/** A seção é sempre noturna, então o destaque usa azuis claros nos dois temas (o .text-gradient escurece no tema claro). */
const DESTAQUE = "bg-gradient-to-r from-[#7dd3fc] via-[#38bdf8] to-[#60a5fa] bg-clip-text text-transparent";

/** Ladrilho de um tipo de arquivo: folha com a dobra no canto e a sigla, na cor do programa. */
function Folha({ sigla, cor }: { sigla: string; cor: string }) {
  return (
    <svg viewBox="0 0 40 48" className="h-9 w-8" aria-hidden="true">
      <path d="M4 4a4 4 0 0 1 4-4h18l10 10v34a4 4 0 0 1-4 4H8a4 4 0 0 1-4-4z" fill={cor} />
      <path d="M26 0v8a2 2 0 0 0 2 2h8z" fill="#fff" fillOpacity=".45" />
      <text x="20" y="36" textAnchor="middle" fontSize={sigla.length > 3 ? 8.5 : 10} fontWeight="700" fill="#fff" fontFamily="system-ui, sans-serif">
        {sigla}
      </text>
    </svg>
  );
}

const ICONE: Record<Chave, ReactNode> = {
  whatsapp: (
    <span className="grid h-10 w-10 place-items-center rounded-full bg-[#25D366] text-white">
      <MessageCircle size={22} strokeWidth={2.4} aria-hidden="true" />
    </span>
  ),
  pdf: <Folha sigla="PDF" cor="#e5484d" />,
  word: <Folha sigla="DOC" cor="#2b6cdf" />,
  excel: <Folha sigla="XLS" cor="#1f9d55" />,
  csv: <FileSpreadsheet size={32} className="text-emerald-300" aria-hidden="true" />,
  codigo: <Braces size={30} className="text-sky" aria-hidden="true" />,
  web: <Globe size={30} className="text-[#7dd3fc]" aria-hidden="true" />,
  foto: <Camera size={30} className="text-amber-300" aria-hidden="true" />,
};

/** Posição de cada ladrilho (em % da área) e o atraso da flutuação, para não subirem todos juntos. */
const ESQUERDA: { k: Chave; top: string; left: string; atraso: string }[] = [
  { k: "pdf", top: "4%", left: "16%", atraso: "0s" },
  { k: "word", top: "8%", left: "48%", atraso: "-2s" },
  { k: "whatsapp", top: "40%", left: "2%", atraso: "-4s" },
  { k: "csv", top: "50%", left: "38%", atraso: "-1s" },
  { k: "foto", top: "80%", left: "14%", atraso: "-3s" },
];
const DIREITA: { k: Chave; top: string; left: string; atraso: string }[] = [
  { k: "excel", top: "6%", left: "24%", atraso: "-1.5s" },
  { k: "whatsapp", top: "2%", left: "66%", atraso: "-3.5s" },
  { k: "web", top: "40%", left: "12%", atraso: "-5s" },
  { k: "codigo", top: "44%", left: "62%", atraso: "-2.5s" },
  { k: "pdf", top: "78%", left: "42%", atraso: "-0.5s" },
];

function Ladrilho({ k, rotulo, top, left, atraso }: { k: Chave; rotulo: string; top: string; left: string; atraso: string }) {
  return (
    <div className="aura-flutua absolute" style={{ top, left, animationDelay: atraso }}>
      <div title={rotulo} className="grid h-[72px] w-[72px] place-items-center rounded-2xl border border-white/10 bg-[#0b1226]/90 shadow-[0_10px_30px_-12px_rgba(0,0,0,.8)] backdrop-blur">
        {ICONE[k]}
        <span className="sr-only">{rotulo}</span>
      </div>
    </div>
  );
}

/**
 * "Integrações": ladrilhos flutuando dos dois lados do título e, embaixo, a caixa de conversa da Aura
 * digitando um pedido sozinha com uma planilha anexada. Só mostra o que a Aura já faz de verdade:
 * arquivos aceitos no chat (lib/arquivos.ts), busca na internet, fotos no Studio e a Aura no WhatsApp.
 */
export default function Conexoes({ t, href }: { t: Demo["conexoes"]; href: string }) {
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

  const anexo = 700;
  const digitar = anexo + t.pedido.length * 38;
  const envia = digitar + 900;
  const total = envia + 2600;

  useEffect(() => {
    if (!naTela || parado) return;
    const id = setInterval(() => setMs((v) => (v + 100 >= total ? 0 : v + 100)), 100);
    return () => clearInterval(id);
  }, [naTela, parado, total]);

  const agora = parado ? digitar : ms;
  const texto = t.pedido.slice(0, Math.max(0, Math.floor(((agora - anexo) / (digitar - anexo)) * t.pedido.length)));
  const enviando = agora >= envia;

  return (
    <section className="noite-aura relative overflow-hidden px-5 py-20 text-white sm:py-28" aria-labelledby="conexoes-titulo">
      <div className="relative mx-auto max-w-content">
        {/* Ladrilhos: só em telas largas, para não cobrir o texto no celular */}
        <div className="pointer-events-none absolute inset-y-0 left-0 hidden w-[26%] lg:block" aria-hidden="true">
          {ESQUERDA.map((l) => (
            <Ladrilho key={`e-${l.k}`} {...l} rotulo={t.itens[l.k]} />
          ))}
        </div>
        <div className="pointer-events-none absolute inset-y-0 right-0 hidden w-[26%] lg:block" aria-hidden="true">
          {DIREITA.map((l) => (
            <Ladrilho key={`d-${l.k}`} {...l} rotulo={t.itens[l.k]} />
          ))}
        </div>

        <div className="relative mx-auto max-w-3xl text-center">
          <p className="text-xs font-medium uppercase tracking-[0.25em] text-sky">{t.rotulo}</p>
          <h2 id="conexoes-titulo" className="mt-5 text-4xl font-semibold leading-[1.12] tracking-tight sm:text-5xl">
            {t.titulo[0]} <span className={DESTAQUE}>{t.titulo[1]}</span>
            <br className="hidden sm:block" /> {t.titulo[2]} <span className={DESTAQUE}>{t.titulo[3]}</span>
          </h2>
          <p className="mx-auto mt-6 max-w-xl text-lg leading-relaxed text-white/70">{t.sub}</p>

          {/* No celular os ladrilhos viram uma fileira */}
          <ul className="mt-8 flex flex-wrap justify-center gap-2.5 lg:hidden">
            {(Object.keys(ICONE) as Chave[]).map((k) => (
              <li key={k} className="grid h-14 w-14 place-items-center rounded-xl border border-white/10 bg-[#0b1226]/90" title={t.itens[k]}>
                <span className="scale-[.8]">{ICONE[k]}</span>
                <span className="sr-only">{t.itens[k]}</span>
              </li>
            ))}
          </ul>
        </div>

        {/* Caixa de conversa */}
        <div ref={caixa} className="relative mx-auto mt-12 max-w-2xl">
          <div className="pointer-events-none absolute -bottom-16 left-1/2 h-40 w-3/4 -translate-x-1/2 rounded-full bg-[radial-gradient(closest-side,rgba(56,189,248,0.45),rgba(37,99,235,0.2),transparent)] blur-2xl" aria-hidden="true" />
          <div className="relative rounded-3xl border border-white/15 bg-[#101a33]/95 p-4 text-left shadow-elev sm:p-5" aria-hidden="true">
            <p className="min-h-[3.5rem] text-[15px] leading-relaxed text-white/90">
              {texto}
              {!enviando && <span className="ml-0.5 inline-block h-4 w-px translate-y-0.5 animate-pulse bg-white" />}
            </p>
            <div className="mt-3 flex items-center gap-2">
              <span className="grid h-8 w-8 place-items-center rounded-full border border-white/15 text-white/70">
                <Plus size={15} />
              </span>
              <span
                className={`inline-flex h-8 items-center gap-1.5 rounded-full border border-emerald-400/30 bg-emerald-400/10 px-3 text-xs text-emerald-100 transition-all duration-500 ${
                  agora >= anexo ? "translate-y-0 opacity-100" : "translate-y-1 opacity-0"
                }`}
              >
                <FileSpreadsheet size={14} className="text-emerald-300" /> {t.anexo}
              </span>
              <span className="hidden h-8 items-center gap-1.5 rounded-full border border-sky/30 bg-sky/10 px-3 text-xs text-[#e0f2fe] sm:inline-flex">
                <Globe size={13} className="text-sky" /> {t.internet}
              </span>
              <span
                className={`ml-auto grid h-9 w-9 place-items-center rounded-full transition-all ${enviando ? "scale-90 bg-sky text-[#03122e]" : "bg-white text-[#0b1b45]"}`}
                title={t.enviar}
              >
                <ArrowUp size={17} />
              </span>
            </div>
          </div>
        </div>

        <div className="relative mt-14 text-center">
          <Link href={href} className="inline-flex h-12 items-center rounded-full bg-aura-gradient px-8 font-medium uppercase tracking-wide text-white shadow-glow hover:brightness-110">
            {t.cta}
          </Link>
        </div>
      </div>
    </section>
  );
}
