"use client";

import { createContext, useContext, type ReactNode } from "react";
import type { IdiomaApp } from "@/lib/app-idioma";
import { TEXTO_APP, type TextoApp } from "@/lib/app-texto";

const Ctx = createContext<IdiomaApp>("pt");

/** Envolve a área logada; o idioma vem do cookie lido no servidor (app/app/layout.tsx). */
export function ProvedorIdioma({ idioma, children }: { idioma: IdiomaApp; children: ReactNode }) {
  return <Ctx.Provider value={idioma}>{children}</Ctx.Provider>;
}

/** Textos da área logada no idioma atual. Ex.: const t = useT(); t.chat.placeholder */
export function useT(): TextoApp {
  return TEXTO_APP[useContext(Ctx)];
}
export function useIdioma(): IdiomaApp {
  return useContext(Ctx);
}
