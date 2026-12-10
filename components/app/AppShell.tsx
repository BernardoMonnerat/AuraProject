"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Menu, Plus, X } from "lucide-react";
import { AuraWordmark } from "@/components/brand/AuraMark";
import Sidebar from "./Sidebar";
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
      {/* Desktop sidebar */}
      <aside className="hidden w-[276px] shrink-0 flex-col border-r border-line bg-[#090F1D] md:flex">
        <Sidebar user={user} />
      </aside>

      {/* Mobile drawer */}
      <div className={`fixed inset-0 z-40 md:hidden ${open ? "" : "pointer-events-none"}`} aria-hidden={!open}>
        <div className={`absolute inset-0 bg-black/60 transition-opacity duration-300 ${open ? "opacity-100" : "opacity-0"}`} onClick={() => setOpen(false)} />
        <aside
          className={`absolute inset-y-0 left-0 flex w-[86vw] max-w-[320px] flex-col border-r border-line bg-[#090F1D] shadow-elev transition-transform duration-300 ease-out ${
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
        <main className="min-h-0 flex-1">{children}</main>
      </div>
    </div>
  );
}
