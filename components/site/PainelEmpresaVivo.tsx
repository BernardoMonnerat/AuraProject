"use client";

import { useTr } from "@/components/site/Frases";
import { useEffect, useState } from "react";
import { ListChecks, Megaphone, Sparkles, TrendingUp } from "lucide-react";

const TXT = {
  pt: {
    selo: "Exemplo ilustrativo",
    quadro: "Tarefas da equipe",
    colunas: ["A fazer", "Fazendo", "Feito"],
    tarefas: ["Revisar anúncio de dezembro", "Responder proposta do cliente", "Post do lançamento", "Planilha de custos", "Roteiro do vídeo"],
    campanha: "Campanha analisada pela Aura",
    canais: ["Instagram", "Google", "E-mail"],
    dica: "A Aura sugere: mover verba do e-mail para o Instagram, que trouxe mais contatos pelo mesmo valor.",
  },
  en: {
    selo: "Illustrative example",
    quadro: "Team tasks",
    colunas: ["To do", "Doing", "Done"],
    tarefas: ["Review December ad", "Reply to client proposal", "Launch post", "Cost spreadsheet", "Video script"],
    campanha: "Campaign reviewed by Aura",
    canais: ["Instagram", "Google", "Email"],
    dica: "Aura suggests: move budget from email to Instagram, which brought more leads for the same spend.",
  },
};

const PESSOAS = ["A", "B", "C", "D", "E"];
const CORES = ["bg-sky-500", "bg-blue-600", "bg-indigo-500", "bg-cyan-500", "bg-blue-400"];

/**
 * Visual do topo de "Aura para Empresas": um quadro de tarefas em que os cartões andam de coluna sozinhos
 * e uma campanha com barras que crescem e a sugestão da Aura. É uma demonstração, sem dados reais.
 */
export default function PainelEmpresaVivo({ lang }: { lang: "pt" | "en" }) {
  const trd = useTr();
  const t = lang === "pt" ? TXT.pt : trd(TXT.en);
  const [passo, setPasso] = useState(0);
  useEffect(() => {
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) { setPasso(4); return; }
    const id = window.setInterval(() => setPasso((p) => (p + 1) % 9), 1500);
    return () => window.clearInterval(id);
  }, []);

  // Coluna de cada tarefa conforme o passo: cada uma avança em momentos diferentes.
  const coluna = (i: number) => Math.max(0, Math.min(2, Math.floor((passo - i + 1) / 2)));
  const barras = [72, 48, 26].map((v, i) => (passo >= 2 ? v : 8 + i * 4));

  return (
    <div className="card relative overflow-hidden p-5 shadow-[0_30px_80px_-30px_rgba(37,99,235,.6)]" data-sem-revelar aria-hidden="true">
      <div className="flex items-center justify-between">
        <p className="flex items-center gap-2 text-sm font-medium"><ListChecks size={15} className="text-sky" /> {t.quadro}</p>
        <span className="rounded-full bg-primary/15 px-2.5 py-0.5 text-[11px] font-medium text-sky">{t.selo}</span>
      </div>
      <div className="mt-3 grid grid-cols-3 gap-2">
        {t.colunas.map((nome, c) => (
          <div key={nome} className="min-h-[150px] rounded-xl border border-line bg-bg/60 p-2">
            <p className="mb-2 flex items-center justify-between text-[11px] font-medium text-muted">
              {nome} <span className="rounded-full bg-ink/10 px-1.5">{t.tarefas.filter((_, i) => coluna(i) === c).length}</span>
            </p>
            <div className="grid gap-1.5">
              {t.tarefas.map((tarefa, i) =>
                coluna(i) === c ? (
                  <div key={tarefa} className={`fade-up rounded-lg border px-2 py-1.5 text-[11px] leading-snug ${c === 2 ? "border-emerald-400/30 bg-emerald-400/10 text-muted line-through" : "border-line bg-surface"}`}>
                    {tarefa}
                    <span className={`ml-1 inline-grid h-4 w-4 place-items-center rounded-full align-middle text-[9px] font-semibold text-white ${CORES[i]}`}>{PESSOAS[i]}</span>
                  </div>
                ) : null,
              )}
            </div>
          </div>
        ))}
      </div>

      <div className="mt-4 rounded-xl border border-line bg-bg/60 p-3">
        <p className="flex items-center gap-2 text-xs font-medium"><Megaphone size={13} className="text-sky" /> {t.campanha}</p>
        <div className="mt-3 grid gap-2">
          {t.canais.map((canal, i) => (
            <div key={canal} className="flex items-center gap-2 text-[11px]">
              <span className="w-16 shrink-0 text-muted">{canal}</span>
              <span className="h-2.5 flex-1 overflow-hidden rounded-full bg-ink/10">
                <span className="block h-full rounded-full bg-gradient-to-r from-[#38bdf8] to-[#2563eb] transition-[width] duration-1000 ease-out" style={{ width: `${barras[i]}%` }} />
              </span>
              {i === 0 && <TrendingUp size={12} className="text-sky" />}
            </div>
          ))}
        </div>
        <p className={`mt-3 flex gap-1.5 rounded-lg bg-primary/10 p-2 text-[11px] leading-snug transition-opacity duration-700 ${passo >= 3 ? "opacity-100" : "opacity-0"}`}>
          <Sparkles size={12} className="mt-0.5 shrink-0 text-sky" /> {t.dica}
        </p>
      </div>
    </div>
  );
}
