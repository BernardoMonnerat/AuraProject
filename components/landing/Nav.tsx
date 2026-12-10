"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Menu, X } from "lucide-react";
import { AuraWordmark } from "@/components/brand/AuraMark";
import Button from "@/components/ui/Button";
import type { Copy } from "@/lib/landing-copy";
import { BotaoIdioma, BotaoTema } from "./Preferencias";

export default function Nav({ t, home }: { t: Copy["nav"]; home: string }) {
  const [open, setOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 8);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  const links = [
    { href: "#como-funciona", label: t.how },
    { href: "#diferenciais", label: t.diff },
    { href: "#comparar", label: t.compare },
    { href: "#planos", label: t.pricing },
    { href: "#duvidas", label: t.faq },
  ];

  return (
    <header className={`sticky top-0 z-40 transition-colors ${scrolled || open ? "border-b border-line bg-bg/80 backdrop-blur-md" : "bg-transparent"}`}>
      <div className="mx-auto flex h-16 max-w-content items-center justify-between gap-4 px-5">
        <Link href={home} aria-label="Aura" className="flex items-center">
          <AuraWordmark size={13} />
        </Link>

        <nav className="hidden items-center gap-6 text-sm text-muted lg:flex" aria-label="Principal">
          {links.map((l) => (
            <a key={l.href} href={l.href} className="transition-colors hover:text-text">
              {l.label}
            </a>
          ))}
        </nav>

        <div className="hidden items-center gap-2 md:flex">
          <BotaoIdioma t={t} />
          <BotaoTema t={t} />
          <Button variant="ghost" size="sm" href="/login">
            {t.signIn}
          </Button>
          <Button size="sm" href="/login">
            {t.cta}
          </Button>
        </div>

        <div className="flex items-center gap-2 md:hidden">
          <BotaoTema t={t} />
          <button
            type="button"
            onClick={() => setOpen((v) => !v)}
            aria-label={open ? t.menuClose : t.menuOpen}
            aria-expanded={open}
            className="rounded-lg p-2 text-muted hover:bg-ink/5 hover:text-text"
          >
            {open ? <X size={20} /> : <Menu size={20} />}
          </button>
        </div>
      </div>

      {open && (
        <div className="fade-in border-t border-line px-5 pb-5 pt-3 md:hidden">
          <nav className="grid gap-1" aria-label="Principal">
            {links.map((l) => (
              <a key={l.href} href={l.href} onClick={() => setOpen(false)} className="rounded-lg px-2 py-2.5 text-base text-text hover:bg-ink/5">
                {l.label}
              </a>
            ))}
          </nav>
          <div className="mt-3 flex items-center gap-2">
            <BotaoIdioma t={t} />
            <Button variant="secondary" href="/login" className="flex-1">
              {t.signIn}
            </Button>
            <Button href="/login" className="flex-1">
              {t.cta}
            </Button>
          </div>
        </div>
      )}
    </header>
  );
}
