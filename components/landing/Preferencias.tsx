"use client";

import { useEffect, useState } from "react";
import { Moon, Sun, Languages } from "lucide-react";
import type { Copy } from "@/lib/landing-copy";

/** Chave do tema no navegador. O script em app/layout.tsx aplica antes da página aparecer (sem piscar). */
export const CHAVE_TEMA = "aura-tema";

export function BotaoTema({ t }: { t: Copy["nav"] }) {
  const [tema, setTema] = useState<"dark" | "light">("dark");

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

/** `href` = a mesma página no outro idioma (lib/rotas.ts). */
export function BotaoIdioma({ t, href }: { t: Copy["nav"]; href?: string }) {
  return (
    // <a> comum (recarrega a página): o idioma do documento e o histórico ficam certos para leitores de tela e robôs.
    <a
      href={href ?? t.lang.href}
      hrefLang={t.lang.otherShort === "EN" ? "en" : "pt-BR"}
      aria-label={`${t.lang.label}: ${t.lang.other}`}
      title={t.lang.other}
      className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-line px-2.5 text-xs font-semibold text-muted transition-colors hover:border-line-strong hover:text-text"
    >
      <Languages size={15} />
      {t.lang.otherShort}
    </a>
  );
}
