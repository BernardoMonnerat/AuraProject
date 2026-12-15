"use client";

import { useState } from "react";
import { reais } from "@/lib/precos";

/** Quanto dá por mês com N pessoas no Pro mensal. `porPessoa` = comissão em centavos, calculada no servidor. */
export default function SimuladorAfiliado({ porPessoa, lang, rotulo, resultado, nota }: { porPessoa: number; lang: string; rotulo: string; resultado: string; nota: string }) {
  const [n, setN] = useState(10);
  return (
    <div className="card p-6 sm:p-8">
      <label htmlFor="sim-afiliado" className="flex items-baseline justify-between gap-4 text-sm text-muted">
        <span>{rotulo}</span>
        <strong className="text-2xl font-semibold tabular-nums text-text">{n}</strong>
      </label>
      <input id="sim-afiliado" type="range" min={1} max={100} value={n} onChange={(e) => setN(Number(e.target.value))} className="mt-4 w-full accent-primary" />
      <p className="mt-6" aria-live="polite">
        <span className="block text-4xl font-semibold tabular-nums tracking-tight sm:text-5xl">{reais(n * porPessoa, lang)}</span>
        <span className="mt-1 block text-muted">{resultado}</span>
      </p>
      <p className="mt-5 border-t border-line pt-4 text-xs leading-relaxed text-muted">{nota}</p>
    </div>
  );
}
