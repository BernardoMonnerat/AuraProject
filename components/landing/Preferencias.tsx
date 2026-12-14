"use client";

import { useEffect, useState } from "react";
import { Moon, Sun } from "lucide-react";
import type { Copy } from "@/lib/landing-copy";

/** Chave do tema no navegador. O script em app/layout.tsx aplica antes da página aparecer (sem piscar). */
export const CHAVE_TEMA = "aura-tema";

export function BotaoTema({ t }: { t: Copy["nav"] }) {
  const [tema, setTema] = useState<"dark" | "light">("light");

  useEffect(() => {
    setTema(document.documentElement.classList.contains("light") ? "light" : "dark");
  }, []);

  function trocar() {
    const novo = tema === "dark" ? "light" : "dark";
    const html = document.documentElement;
    html.classList.remove("dark", "light");
    html.classList.add(novo);
    try {
      localStorage.setItem(CHAVE_TEMA, novo);
    } catch {
      /* navegador sem armazenamento: o tema vale só nesta visita */
    }
    setTema(novo);
  }

  const proximo = tema === "dark" ? t.theme.light : t.theme.dark;
  return (
    <button
      type="button"
      onClick={trocar}
      aria-label={`${t.theme.label}: ${proximo}`}
      title={proximo}
      className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-line text-muted transition-colors hover:border-line-strong hover:text-text"
    >
      {tema === "dark" ? <Sun size={16} /> : <Moon size={16} />}
    </button>
  );
}
