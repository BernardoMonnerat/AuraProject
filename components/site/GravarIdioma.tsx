"use client";

import { useEffect } from "react";
import { gravarIdiomaNoNavegador } from "@/lib/app-idioma";

/** Lembra o idioma do site para a área logada abrir no mesmo idioma. */
export default function GravarIdioma({ lang }: { lang: "pt" | "en" }) {
  useEffect(() => gravarIdiomaNoNavegador(lang), [lang]);
  return null;
}
