"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Check, Globe, Search, X } from "lucide-react";
import type { Copy } from "@/lib/landing-copy";

/** Uma opção do seletor: o idioma, o endereço da mesma página nele e os países (bandeiras) que falam essa língua. */
export type OpcaoIdioma = { codigo: string; nome: string; tag: string; href: string; paises: readonly string[]; pronto: boolean };

const Bandeira = ({ pais, className = "h-4 w-6" }: { pais: string; className?: string }) => (
  // eslint-disable-next-line @next/next/no-img-element
  <img src={`/bandeiras/${pais}.svg`} alt="" width={24} height={16} loading="lazy" className={`${className} shrink-0 rounded-[3px] object-cover ring-1 ring-ink/10`} />
);

/** Tira acentos para a busca ("portugues" acha "Português"). */
const simples = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();

/**
 * Botão de idioma com bandeiras: abre uma janela com todos os idiomas, cada um com as bandeiras dos países que o falam,
 * e uma busca que acha tanto o idioma ("Deutsch", "alemão") quanto o país ("Áustria", "Mexico").
 * Os nomes dos países saem do próprio navegador (Intl.DisplayNames), no idioma da página.
 * A janela é aberta direto no <body> (portal): o menu tem desfoque de fundo, que prenderia a posição dela.
 * Os links são <a> comuns (recarregam a página): idioma do documento, direção (árabe, hebraico) e histórico ficam certos.
 */
export default function SeletorIdioma({ t, atual, opcoes, compacto }: { t: Copy["nav"]; atual: string; opcoes: OpcaoIdioma[]; compacto?: boolean }) {
  const [aberto, setAberto] = useState(false);
  const [busca, setBusca] = useState("");
  const campo = useRef<HTMLInputElement>(null);
  const eu = opcoes.find((o) => o.codigo === atual) ?? opcoes[0];

  useEffect(() => {
    if (!aberto) return;
    const esc = (e: KeyboardEvent) => e.key === "Escape" && setAberto(false);
    document.addEventListener("keydown", esc);
    const rolagem = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    setTimeout(() => campo.current?.focus(), 30);
    return () => {
      document.removeEventListener("keydown", esc);
      document.body.style.overflow = rolagem;
    };
  }, [aberto]);

  // Nome dos países e dos idiomas no idioma da página e no próprio idioma, para a busca achar de qualquer jeito.
  const indice = useMemo(() => {
    if (!aberto) return new Map<string, string>();
    let paises: Intl.DisplayNames | null = null;
    let linguas: Intl.DisplayNames | null = null;
    try {
      paises = new Intl.DisplayNames([eu.tag, "en"], { type: "region" });
      linguas = new Intl.DisplayNames([eu.tag, "en"], { type: "language" });
    } catch {
      /* navegador antigo: busca só pelo nome do idioma */
    }
    return new Map(
      opcoes.map((o) => [
        o.codigo,
        simples([o.nome, o.codigo, linguas?.of(o.tag) ?? "", ...o.paises.map((p) => `${p} ${paises?.of(p) ?? ""}`)].join(" ")),
      ]),
    );
  }, [aberto, opcoes, eu.tag]);

  const nomePais = useMemo(() => {
    try {
      const d = new Intl.DisplayNames([eu.tag, "en"], { type: "region" });
      return (p: string) => d.of(p) ?? p;
    } catch {
      return (p: string) => p;
    }
  }, [eu.tag]);

  const q = simples(busca.trim());
  const lista = q ? opcoes.filter((o) => indice.get(o.codigo)?.includes(q)) : opcoes;

  return (
    <>
      <button
        type="button"
        onClick={() => setAberto(true)}
        aria-haspopup="dialog"
        aria-label={`${t.lang.label}: ${eu.nome}`}
        title={t.lang.escolher}
        className="inline-flex h-9 items-center gap-2 rounded-xl border border-line px-2.5 text-xs font-semibold text-muted transition-colors hover:border-line-strong hover:text-text"
      >
        <Bandeira pais={eu.paises[0]} className="h-3.5 w-5" />
        {compacto ? eu.nome : eu.codigo.toUpperCase().slice(0, 2)}
      </button>

      {aberto &&
        createPortal(
        <div className="fixed inset-0 z-[70] flex items-end justify-center sm:items-center sm:p-6" role="dialog" aria-modal="true" aria-label={t.lang.escolher}>
          <button type="button" aria-label={t.menuClose} onClick={() => setAberto(false)} className="absolute inset-0 bg-bg/70 backdrop-blur-sm" />
          <div className="fade-in relative flex max-h-[85svh] w-full max-w-3xl flex-col overflow-hidden rounded-t-3xl border border-line bg-surface shadow-2xl sm:rounded-3xl">
            <div className="flex items-center gap-3 border-b border-line px-5 py-4">
              <Globe size={18} className="text-primary" />
              <h2 className="flex-1 text-base font-semibold text-text">{t.lang.escolher}</h2>
              <button type="button" onClick={() => setAberto(false)} aria-label={t.menuClose} className="rounded-lg p-1.5 text-muted hover:bg-ink/5 hover:text-text">
                <X size={18} />
              </button>
            </div>
            <div className="border-b border-line px-5 py-3">
              <label className="flex items-center gap-2 rounded-xl border border-line bg-bg/60 px-3 focus-within:border-primary">
                <Search size={16} className="text-muted" />
                <input
                  ref={campo}
                  value={busca}
                  onChange={(e) => setBusca(e.target.value)}
                  placeholder={t.lang.busca}
                  aria-label={t.lang.busca}
                  className="h-10 w-full bg-transparent text-sm text-text outline-none placeholder:text-muted"
                />
              </label>
            </div>
            <ul className="grid flex-1 gap-1.5 overflow-y-auto p-3 sm:grid-cols-2 sm:p-4">
              {lista.map((o) => {
                const esse = o.codigo === atual;
                return (
                  <li key={o.codigo}>
                    <a
                      href={o.href}
                      hrefLang={o.tag}
                      lang={o.tag}
                      aria-current={esse ? "true" : undefined}
                      className="group flex items-start gap-3 rounded-2xl border border-transparent px-3 py-2.5 transition-colors hover:border-line hover:bg-ink/5 aria-[current=true]:border-primary/40 aria-[current=true]:bg-primary/10"
                    >
                      <Bandeira pais={o.paises[0]} className="mt-0.5 h-5 w-7" />
                      <span className="min-w-0 flex-1">
                        <span className="flex items-center gap-2 text-sm font-medium text-text">
                          {o.nome}
                          {esse && <Check size={14} className="text-primary" />}
                          {!o.pronto && <span className="rounded-full bg-ink/5 px-1.5 py-0.5 text-[10px] font-normal text-muted">{t.lang.emIngles}</span>}
                        </span>
                        {o.paises.length > 1 && (
                          <span className="mt-1.5 flex flex-wrap gap-1" aria-hidden>
                            {o.paises.slice(1).map((p) => (
                              <span key={p} title={nomePais(p)}>
                                <Bandeira pais={p} className="h-3 w-[18px] opacity-80 group-hover:opacity-100" />
                              </span>
                            ))}
                          </span>
                        )}
                      </span>
                    </a>
                  </li>
                );
              })}
              {lista.length === 0 && <li className="col-span-full px-3 py-10 text-center text-sm text-muted">{t.lang.nada}</li>}
            </ul>
          </div>
        </div>,
          document.body,
        )}
    </>
  );
}
