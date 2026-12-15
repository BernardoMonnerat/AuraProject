"use client";

import { useSyncExternalStore } from "react";

const CONSULTA = "(prefers-reduced-motion: reduce)";

function assinar(avisar: () => void) {
  const m = window.matchMedia(CONSULTA);
  m.addEventListener("change", avisar);
  return () => m.removeEventListener("change", avisar);
}

/**
 * Quem pediu menos movimento no aparelho. No primeiro desenho responde sempre "não", igual ao servidor:
 * se a resposta mudasse ali, o React remontava a página inteira e o tema escolhido se perdia.
 */
export function useMovimentoReduzido(): boolean {
  return useSyncExternalStore(assinar, () => window.matchMedia(CONSULTA).matches, () => false);
}
