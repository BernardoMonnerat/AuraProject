"use client";

import { createContext, useContext, useMemo, type ReactNode } from "react";
import { aplicar, formatar, type Frases } from "@/lib/i18n/frases-base";

type Ctx = { lang: string; frases: Frases };
const C = createContext<Ctx>({ lang: "pt", frases: {} });

/** Dá aos componentes do navegador as frases do idioma da página (só as que eles usam). */
export function FrasesProvider({ lang, frases, children }: { lang: string; frases: Frases; children: ReactNode }) {
  const v = useMemo(() => ({ lang, frases }), [lang, frases]);
  return <C.Provider value={v}>{children}</C.Provider>;
}

/** tr(textoEmIngles) traduz; tr.f("Remove {0}", n) preenche lacunas; tr.lang é o idioma da página. */
export function useTr() {
  const { lang, frases } = useContext(C);
  return useMemo(() => {
    const tr = <T,>(x: T): T => aplicar(frases, x);
    return Object.assign(tr, { f: (chave: string, ...v: (string | number)[]) => formatar(frases, chave, ...v), lang });
  }, [lang, frases]);
}
