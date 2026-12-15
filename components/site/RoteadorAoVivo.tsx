"use client";

import { useTr } from "@/components/site/Frases";
import { useEffect, useMemo, useRef, useState } from "react";
import { Sparkles, Zap } from "lucide-react";
import ProviderMark from "@/components/ui/ProviderMark";
import { routeTask, type TaskCategory } from "@/lib/router";
import { CONSTELLATION } from "@/lib/providers";

const TXT = {
  pt: {
    rotulo: "Teste o roteador da Aura",
    ph: "Escreva um pedido qualquer…",
    escolhe: "A Aura escolheria",
    nota: "São as mesmas regras do app, rodando aqui no seu navegador. Nada é enviado.",
    exemplos: ["Escreva um slogan para uma padaria", "Analise os prós e contras de abrir uma filial", "Corrija este erro no meu código Python", "Quais as notícias de hoje sobre energia solar?", "Bom dia! Tudo bem?"],
    tipo: { simple: "Pedido rápido", reasoning: "Raciocínio em etapas", coding: "Programação", research: "Informação atual", creative: "Texto criativo", long_context: "Texto muito longo", synthesis: "Resumo final" } as Record<TaskCategory, string>,
    porque: { simple: "Curto e direto: vai para uma IA rápida e barata.", reasoning: "Pede análise e decisão: vai para a IA mais forte em raciocínio.", coding: "Tem código: vai para a IA mais forte em programação.", research: "Pede algo recente: vai para uma IA de conhecimento amplo.", creative: "Pede escrita criativa: vai para a IA de texto mais natural.", long_context: "Muito texto: vai para a IA que lê documentos longos.", synthesis: "Junta respostas: usa a IA juíza." } as Record<TaskCategory, string>,
  },
  en: {
    rotulo: "Try Aura's router",
    ph: "Type any request…",
    escolhe: "Aura would pick",
    nota: "Same rules as the app, running in your browser. Nothing is sent.",
    exemplos: ["Write a slogan for a bakery", "Analyze the pros and cons of opening a branch", "Fix this error in my Python code", "What's the news today about solar energy?", "Good morning! How are you?"],
    tipo: { simple: "Quick request", reasoning: "Step-by-step reasoning", coding: "Coding", research: "Current info", creative: "Creative writing", long_context: "Very long text", synthesis: "Final synthesis" } as Record<TaskCategory, string>,
    porque: { simple: "Short and direct: goes to a fast, cheap AI.", reasoning: "Asks for analysis and decisions: goes to the strongest reasoning AI.", coding: "Contains code: goes to the strongest coding AI.", research: "Asks for something recent: goes to a broad-knowledge AI.", creative: "Creative writing: goes to the most natural writer.", long_context: "Lots of text: goes to the long-document AI.", synthesis: "Merges answers: uses the judge AI." } as Record<TaskCategory, string>,
  },
};

/**
 * Demonstração interativa do topo de "Como funciona": a pessoa escreve (ou escolhe) um pedido e vê, ao vivo,
 * qual IA o roteador real da Aura (lib/router.ts) escolheria e por quê. Os exemplos se alternam sozinhos até a pessoa mexer.
 */
export default function RoteadorAoVivo({ lang }: { lang: "pt" | "en" }) {
  const trd = useTr();
  const t = lang === "pt" ? TXT.pt : trd(TXT.en);
  const [texto, setTexto] = useState(t.exemplos[0]);
  const [mexeu, setMexeu] = useState(false);
  const i = useRef(0);

  useEffect(() => {
    if (mexeu || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const id = window.setInterval(() => {
      i.current = (i.current + 1) % t.exemplos.length;
      setTexto(t.exemplos[i.current]);
    }, 3200);
    return () => window.clearInterval(id);
  }, [mexeu, t.exemplos]);

  const d = useMemo(() => routeTask({ prompt: (t.exemplos.indexOf(texto) >= 0 && lang !== "pt" ? TXT.en.exemplos[t.exemplos.indexOf(texto)] : texto) || " ", requestedMode: "auto" }), [texto, t, lang]);

  return (
    <div className="card relative overflow-hidden p-5 shadow-[0_30px_80px_-30px_rgba(37,99,235,.6)] sm:p-6" data-sem-revelar>
      <p className="flex items-center gap-2 text-sm font-medium text-sky"><Zap size={15} aria-hidden="true" /> {t.rotulo}</p>
      <label className="sr-only" htmlFor="roteador-pedido">{t.ph}</label>
      <textarea
        id="roteador-pedido"
        value={texto}
        onChange={(e) => { setMexeu(true); setTexto(e.target.value.slice(0, 400)); }}
        onFocus={() => setMexeu(true)}
        rows={2}
        placeholder={t.ph}
        className="mt-3 w-full resize-none rounded-xl border border-line bg-bg/70 p-3 text-[15px] outline-none focus:border-primary"
      />
      <div className="mt-2 flex flex-wrap gap-1.5">
        {t.exemplos.map((x) => (
          <button key={x} type="button" onClick={() => { setMexeu(true); setTexto(x); }} className={`rounded-full border px-2.5 py-1 text-xs transition-colors ${texto === x ? "border-primary/60 bg-primary/15 text-text" : "border-line text-muted hover:text-text"}`}>
            {x.length > 34 ? x.slice(0, 32) + "…" : x}
          </button>
        ))}
      </div>

      <div className="mt-6 grid grid-cols-6 gap-2" aria-hidden="true">
        {CONSTELLATION.map((p) => {
          const ativo = d.model.provider === p;
          return (
            <div key={p} className={`grid place-items-center rounded-2xl border py-3 transition-all duration-500 ${ativo ? "scale-110 border-primary/70 bg-primary/15 shadow-[0_0_30px_-6px_rgba(56,189,248,.8)]" : "border-line opacity-40 grayscale"}`}>
              <ProviderMark provider={p} size={30} logo />
            </div>
          );
        })}
      </div>

      <div className="mt-5 rounded-2xl border border-line bg-bg/60 p-4" aria-live="polite">
        <p className="text-xs text-muted">{t.escolhe}</p>
        <p key={d.model.id} className="fade-up mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-xl font-semibold">
          <Sparkles size={18} className="text-sky" aria-hidden="true" /> {d.model.label}
          <span className="whitespace-nowrap rounded-full bg-primary/15 px-2 py-0.5 text-xs font-medium text-sky">{t.tipo[d.category]}</span>
        </p>
        <p className="mt-1.5 text-sm text-muted">{t.porque[d.category]}</p>
      </div>
      <p className="mt-3 text-xs text-muted">{t.nota}</p>
    </div>
  );
}
