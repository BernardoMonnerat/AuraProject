"use client";

import { useState } from "react";
import { UsersRound, ArrowRight } from "lucide-react";
import { cn } from "@/lib/utils";
import { useT } from "./Idioma";

export type PerguntasPendentes = {
  prompt: string;
  entendi: string;
  perguntas: { pergunta: string; opcoes: string[] }[];
};

/**
 * Equipe de IAs: até 3 perguntas rápidas, com respostas de um toque. "Pular" deixa a Aura decidir sozinha.
 * Devolve o texto das respostas (ou "" ao pular) para o pedido seguir.
 */
export default function PerguntasEquipe({ dados, onResponder }: { dados: PerguntasPendentes; onResponder: (respostas: string) => void }) {
  const t = useT();
  const [escolhas, setEscolhas] = useState<Record<number, string>>({});
  const [outra, setOutra] = useState<Record<number, boolean>>({});

  const respostas = () =>
    dados.perguntas
      .map((q, i) => (escolhas[i]?.trim() ? `${q.pergunta} ${escolhas[i].trim()}` : ""))
      .filter(Boolean)
      .join("\n");
  const algumaResposta = Object.values(escolhas).some((v) => v.trim());

  return (
    <div className="rounded-3xl border border-primary/30 bg-primary/[0.05] p-4 sm:p-5">
      <div className="flex items-center gap-2 text-sm font-medium">
        <UsersRound size={16} className="text-primary" /> {t.equipe.perguntasTitulo}
      </div>
      {dados.entendi && (
        <p className="mt-1.5 text-xs text-muted">
          {t.equipe.entendi} {dados.entendi}
        </p>
      )}
      <div className="mt-4 space-y-4">
        {dados.perguntas.map((q, i) => (
          <div key={i}>
            <p className="text-sm">{q.pergunta}</p>
            <div className="mt-2 flex flex-wrap gap-2">
              {q.opcoes.map((o) => (
                <button
                  key={o}
                  type="button"
                  onClick={() => {
                    setOutra((x) => ({ ...x, [i]: false }));
                    setEscolhas((x) => ({ ...x, [i]: x[i] === o ? "" : o }));
                  }}
                  className={cn(
                    "rounded-full border px-3 py-1.5 text-sm transition-colors",
                    escolhas[i] === o && !outra[i] ? "border-primary bg-primary/15 text-text" : "border-line hover:border-primary/50",
                  )}
                >
                  {o}
                </button>
              ))}
              <button
                type="button"
                onClick={() => {
                  setOutra((x) => ({ ...x, [i]: true }));
                  setEscolhas((x) => ({ ...x, [i]: "" }));
                }}
                className={cn("rounded-full border px-3 py-1.5 text-sm", outra[i] ? "border-primary bg-primary/15" : "border-dashed border-line text-muted hover:text-text")}
              >
                {t.equipe.outra}
              </button>
            </div>
            {outra[i] && (
              <input
                autoFocus
                value={escolhas[i] ?? ""}
                onChange={(e) => setEscolhas((x) => ({ ...x, [i]: e.target.value.slice(0, 200) }))}
                onKeyDown={(e) => e.key === "Enter" && algumaResposta && onResponder(respostas())}
                placeholder={t.equipe.outraPlaceholder}
                className="mt-2 w-full rounded-xl border border-line bg-transparent px-3 py-2 text-sm outline-none focus:border-primary/60"
              />
            )}
          </div>
        ))}
      </div>
      <div className="mt-5 flex flex-col gap-2 sm:flex-row sm:items-center">
        <button
          type="button"
          disabled={!algumaResposta}
          onClick={() => onResponder(respostas())}
          className="inline-flex h-10 items-center justify-center gap-2 rounded-xl bg-aura-gradient px-4 text-sm font-medium text-white disabled:opacity-40"
        >
          {t.equipe.seguir} <ArrowRight size={15} />
        </button>
        <button type="button" onClick={() => onResponder("")} className="h-10 rounded-xl px-3 text-sm text-muted hover:text-text">
          {t.equipe.pular}
        </button>
      </div>
    </div>
  );
}
