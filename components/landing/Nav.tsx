"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { ChevronDown, Menu, X } from "lucide-react";
import { AuraWordmark } from "@/components/brand/AuraMark";
import Button from "@/components/ui/Button";
import type { Copy } from "@/lib/landing-copy";
import type { PaginasCopy } from "@/lib/paginas-copy";
import { BotaoTema } from "./Preferencias";
import SeletorIdioma, { type OpcaoIdioma } from "./SeletorIdioma";

export interface LinkNav {
  href: string;
  label: string;
  desc?: string;
}

/**
 * Menu do site: páginas principais + lista "Para quem" (landing pages por perfil).
 * `atual` marca a página aberta (aria-current); `idiomas` = a mesma página em cada idioma (seletor com bandeiras).
 */
export default function Nav({
  t,
  tp,
  home,
  lang,
  idiomas,
  atual,
  links,
  perfis,
}: {
  t: Copy["nav"];
  tp: PaginasCopy["nav"];
  home: string;
  lang: string;
  idiomas: OpcaoIdioma[];
  atual: string;
  links: { como: string; precos: string; comparar: string; studio: string; code: string; empresas: string };
  perfis: LinkNav[];
}) {
  const [open, setOpen] = useState(false);
  const [lista, setLista] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const caixa = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 8);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  // Fecha a lista "Para quem" com Esc ou clique fora
  useEffect(() => {
    if (!lista) return;
    const fora = (e: MouseEvent) => !caixa.current?.contains(e.target as Node) && setLista(false);
    const esc = (e: KeyboardEvent) => e.key === "Escape" && setLista(false);
    document.addEventListener("mousedown", fora);
    document.addEventListener("keydown", esc);
    return () => {
      document.removeEventListener("mousedown", fora);
      document.removeEventListener("keydown", esc);
    };
  }, [lista]);

  const principais: LinkNav[] = [
    { href: links.como, label: tp.produto },
    { href: links.precos, label: tp.precos },
    { href: links.comparar, label: tp.comparar },
    { href: links.studio, label: tp.studio },
    { href: links.code, label: tp.code },
    { href: links.empresas, label: tp.empresas },
  ];
  const ehAtual = (href: string) => (href === atual ? "page" : undefined);
  const perfilAtivo = perfis.some((p) => p.href === atual);

  return (
    <header className={`sticky top-0 z-40 transition-colors ${scrolled || open ? "border-b border-line bg-bg/80 backdrop-blur-md" : "bg-transparent"}`}>
      <div className="mx-auto flex h-16 max-w-content items-center justify-between gap-4 px-5">
        <Link href={home} aria-label="Aura" className="flex items-center">
          <AuraWordmark size={13} />
        </Link>

        <nav className="hidden items-center gap-3 whitespace-nowrap text-[13px] text-muted lg:flex xl:gap-6 xl:text-sm" aria-label="Principal">
          <Link href={links.como} aria-current={ehAtual(links.como)} className="transition-colors hover:text-text aria-[current=page]:text-text">
            {tp.produto}
          </Link>
          <div ref={caixa} className="relative">
            <button
              type="button"
              aria-expanded={lista}
              aria-controls="lista-perfis"
              onClick={() => setLista((v) => !v)}
              className={`inline-flex items-center gap-1 transition-colors hover:text-text ${perfilAtivo ? "text-text" : ""}`}
            >
              {tp.paraQuem}
              <ChevronDown size={14} className={`transition-transform ${lista ? "rotate-180" : ""}`} aria-hidden="true" />
            </button>
            {lista && (
              <div id="lista-perfis" className="fade-in absolute left-1/2 top-full z-50 mt-3 w-[22rem] -translate-x-1/2 rounded-2xl border border-line bg-surface p-2 shadow-elev">
                <ul className="grid gap-0.5">
                  {perfis.map((p) => (
                    <li key={p.href}>
                      <Link
                        href={p.href}
                        aria-current={ehAtual(p.href)}
                        onClick={() => setLista(false)}
                        className="block rounded-xl px-3 py-2.5 transition-colors hover:bg-ink/5 aria-[current=page]:bg-primary/10"
                      >
                        <span className="block text-sm font-medium text-text">{p.label}</span>
                        {p.desc && <span className="block text-xs text-muted">{p.desc}</span>}
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>
          {principais.slice(1).map((l) => (
            <Link key={l.href} href={l.href} aria-current={ehAtual(l.href)} className="transition-colors hover:text-text aria-[current=page]:text-text">
              {l.label}
            </Link>
          ))}
        </nav>

        <div className="hidden shrink-0 items-center gap-2 whitespace-nowrap md:flex lg:max-xl:gap-1.5">
          <SeletorIdioma t={t} atual={lang} opcoes={idiomas} />
          <BotaoTema t={t} />
          <Button variant="ghost" size="sm" href="/login" className="lg:max-xl:px-2">
            {t.signIn}
          </Button>
          <Button size="sm" href="/app" className="lg:max-xl:px-3">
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
        <div className="fade-in max-h-[calc(100svh-4rem)] overflow-y-auto border-t border-line px-5 pb-5 pt-3 md:hidden">
          <nav className="grid gap-1" aria-label="Principal">
            {principais.map((l) => (
              <Link key={l.href} href={l.href} onClick={() => setOpen(false)} className="rounded-lg px-2 py-2.5 text-base text-text hover:bg-ink/5">
                {l.label}
              </Link>
            ))}
            <p className="mt-2 px-2 text-xs font-medium uppercase tracking-wider text-muted">{tp.paraQuem}</p>
            {perfis.map((p) => (
              <Link key={p.href} href={p.href} onClick={() => setOpen(false)} className="rounded-lg px-2 py-2 text-base text-text hover:bg-ink/5">
                {p.label}
              </Link>
            ))}
          </nav>
          <div className="mt-3 flex items-center gap-2">
            <SeletorIdioma t={t} atual={lang} opcoes={idiomas} compacto />
            <Button variant="secondary" href="/login" className="flex-1">
              {t.signIn}
            </Button>
            <Button href="/app" className="flex-1">
              {t.cta}
            </Button>
          </div>
        </div>
      )}
      <div className="natal-luzes pointer-events-none absolute inset-x-0 top-full -z-10 h-11" aria-hidden="true" />
    </header>
  );
}
