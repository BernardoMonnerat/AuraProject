"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Menu, X } from "lucide-react";
import { AuraWordmark } from "@/components/brand/AuraMark";
import Button from "@/components/ui/Button";
import { LANDING } from "@/lib/landing-copy";

const LINKS = [
  { href: "#how", label: LANDING.nav.how },
  { href: "#compare", label: LANDING.nav.compare },
  { href: "#capabilities", label: LANDING.nav.capabilities },
  { href: "#pricing", label: LANDING.nav.pricing },
];

export default function Nav() {
  const [open, setOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 8);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  return (
    <header className={`sticky top-0 z-40 transition-colors ${scrolled || open ? "border-b border-line bg-bg/80 backdrop-blur-md" : "bg-transparent"}`}>
      <div className="mx-auto flex h-16 max-w-content items-center justify-between px-5">
        <Link href="/" aria-label="Aura home" className="flex items-center">
          <AuraWordmark size={13} />
        </Link>

        <nav className="hidden items-center gap-7 text-sm text-muted md:flex" aria-label="Main">
          {LINKS.map((l) => (
            <a key={l.href} href={l.href} className="transition-colors hover:text-text">
              {l.label}
            </a>
          ))}
        </nav>

        <div className="hidden items-center gap-2 md:flex">
          <Button variant="ghost" size="sm" href="/login">
            {LANDING.nav.signIn}
          </Button>
          <Button size="sm" href="/login">
            {LANDING.nav.cta}
          </Button>
        </div>

        <button
          type="button"
          onClick={() => setOpen((v) => !v)}
          aria-label={open ? "Close menu" : "Open menu"}
          aria-expanded={open}
          className="rounded-lg p-2 text-muted hover:bg-white/5 hover:text-text md:hidden"
        >
          {open ? <X size={20} /> : <Menu size={20} />}
        </button>
      </div>

      {open && (
        <div className="fade-in border-t border-line px-5 pb-5 pt-3 md:hidden">
          <nav className="grid gap-1" aria-label="Main">
            {LINKS.map((l) => (
              <a key={l.href} href={l.href} onClick={() => setOpen(false)} className="rounded-lg px-2 py-2.5 text-base text-text hover:bg-white/5">
                {l.label}
              </a>
            ))}
          </nav>
          <div className="mt-3 grid grid-cols-2 gap-2">
            <Button variant="secondary" href="/login">
              {LANDING.nav.signIn}
            </Button>
            <Button href="/login">{LANDING.nav.cta}</Button>
          </div>
        </div>
      )}
    </header>
  );
}
