"use client";

import { useEffect, useRef } from "react";

/** Campo do código de 6 números: aceita colar, sugere o código do celular (one-time-code) e envia sozinho ao completar. */
export default function CampoCodigo({ rotulo, valor, mudar, completar, ocupado, erro, max = 6 }: {
  rotulo: string;
  valor: string;
  mudar: (v: string) => void;
  completar: (v: string) => void;
  ocupado?: boolean;
  erro?: string | null;
  max?: number;
}) {
  const campo = useRef<HTMLInputElement>(null);
  useEffect(() => {
    if (!ocupado) campo.current?.focus();
  }, [ocupado]);
  return (
    <div>
      <input
        ref={campo}
        aria-label={rotulo}
        aria-invalid={!!erro}
        aria-describedby={erro ? "erro-codigo" : undefined}
        value={valor}
        onChange={(e) => {
          const v = e.target.value.replace(/\D/g, "").slice(0, max);
          mudar(v);
          if (v.length === 6 && v !== valor) completar(v);
        }}
        inputMode="numeric"
        autoComplete="one-time-code"
        placeholder="000000"
        disabled={ocupado}
        className="h-14 w-full rounded-xl border border-ink/15 bg-bg text-center font-mono text-2xl tracking-[0.35em] text-text placeholder:text-muted/40 focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/30 disabled:opacity-60"
      />
      {erro && (
        <p id="erro-codigo" role="alert" className="mt-2 text-sm text-red-700 dark:text-red-300">
          {erro}
        </p>
      )}
    </div>
  );
}
