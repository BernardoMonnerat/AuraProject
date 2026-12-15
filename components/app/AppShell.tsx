"use client";

import { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Menu, Plus, X } from "lucide-react";
import { AuraWordmark } from "@/components/brand/AuraMark";
import Sidebar from "./Sidebar";
import LigarAfiliado from "./LigarAfiliado";
import { useT } from "./Idioma";
import type { AppUser } from "@/lib/types";

export default function AppShell({ user, children }: { user: AppUser | null; children: React.ReactNode }) {
  const [open, setOpen] = useState(false);
  const pathname = usePathname();
  const t = useT();

  useEffect(() => {
    setOpen(false);
  }, [pathname]);

  useEffect(() => {
    document.body.style.overflow = open ? "hidden" : "";
    return () => {
      document.body.style.overflow = "";
    };
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open]);

  return (
    <div className="flex h-dvh overflow-hidden bg-bg">
      {user && <LigarAfiliado />}
      {/* Desktop sidebar */}
      <aside className="hidden w-[276px] shrink-0 flex-col border-r border-line bg-elevated md:flex">
        <div className="natal-luzes -mb-3 h-8 shrink-0 bg-[length:180px_33px]" aria-hidden="true" />
        <Sidebar user={user} />
      </aside>

      {/* Mobile drawer */}
      <div className={`fixed inset-0 z-40 md:hidden ${open ? "" : "pointer-events-none"}`} aria-hidden={!open}>
        <div className={`absolute inset-0 bg-black/60 transition-opacity duration-300 ${open ? "opacity-100" : "opacity-0"}`} onClick={() => setOpen(false)} />
        <aside
          className={`absolute inset-y-0 left-0 flex w-[86vw] max-w-[320px] flex-col border-r border-line bg-elevated shadow-elev transition-transform duration-300 ease-out ${
            open ? "translate-x-0" : "-translate-x-full"
          }`}
          aria-label={t.shell.navegacao}
        >
          <button onClick={() => setOpen(false)} aria-label={t.shell.fecharMenu} className="absolute right-2 top-3 rounded-lg p-2 text-muted hover:bg-ink/5 hover:text-text">
            <X size={18} />
          </button>
          <Sidebar user={user} onNavigate={() => setOpen(false)} />
        </aside>
      </div>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="flex h-14 shrink-0 items-center justify-between border-b border-line px-2 md:hidden">
          <button onClick={() => setOpen(true)} aria-label={t.shell.abrirMenu} className="rounded-lg p-2 text-muted hover:bg-ink/5 hover:text-text">
            <Menu size={20} />
          </button>
          <Link href="/app" aria-label="Aura">
            <AuraWordmark size={11} />
          </Link>
          <Link href="/app" aria-label={t.shell.novoChat} className="rounded-lg p-2 text-muted hover:bg-ink/5 hover:text-text">
            <Plus size={20} />
          </Link>
        </header>
        <div className="natal-luzes pointer-events-none relative z-10 -mb-9 h-9 shrink-0 md:hidden" aria-hidden="true" />
        {/*
          Fronteira própria em volta da página: o conteúdo chega em streaming e, raramente (~0,5% das aberturas na
          simulação), o React do Next 15.5 desiste de hidratá-lo (erro #418) e redesenha a partir da fronteira mais
          próxima. Sem esta, era a do Next acima do <html>, que voltava à classe "dark" do servidor (perdia o tema
          claro). Com ela, só a página é redesenhada, igual, e o tema fica.
        */}
        <main className="min-h-0 flex-1">
          <Suspense>{children}</Suspense>
        </main>
      </div>
    </div>
  );
}
