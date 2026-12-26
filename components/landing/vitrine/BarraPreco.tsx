"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import type { Vitrine } from "@/lib/vitrine-copy";

/**
 * Faixa com o preço que aparece presa no rodapé da tela depois que a pessoa passa do botão principal
 * e some quando chega nos planos (para não ficar em cima deles).
 */
export default function BarraPreco({ t, planos }: { t: Vitrine["barra"]; planos: string }) {
  const [ver, setVer] = useState(false);

  useEffect(() => {
    const topo = document.getElementById("titulo-principal");
    const precos = document.getElementById("planos");
    function olhar() {
      const passouTopo = topo ? topo.getBoundingClientRect().bottom < 0 : window.scrollY > 600;
      // Some nos planos, na chamada final e no rodapé: nunca fica em cima de um botão ou de um link.
      const visivel = (el: Element | null) => {
        const r = el?.getBoundingClientRect();
        return r ? r.top < window.innerHeight && r.bottom > 0 : false;
      };
      setVer(passouTopo && !visivel(precos) && !visivel(document.getElementById("chamada-final")) && !visivel(document.getElementById("rodape")));
    }
    olhar();
    window.addEventListener("scroll", olhar, { passive: true });
    window.addEventListener("resize", olhar);
    return () => {
      window.removeEventListener("scroll", olhar);
      window.removeEventListener("resize", olhar);
    };
  }, []);

  return (
    <div
      className={`fixed inset-x-0 bottom-0 z-40 border-t border-ink/10 bg-bg/85 backdrop-blur-xl transition-transform duration-300 ${ver ? "translate-y-0" : "translate-y-full"}`}
      aria-hidden={!ver}
    >
      <div className="mx-auto flex max-w-content items-center justify-between gap-4 px-5 py-3 pr-20 sm:pr-[250px]">
        <p className="min-w-0 text-sm text-muted">
          <s className="mr-2 hidden text-xs decoration-[#f87171] decoration-2 md:inline">{t.ancora}</s>
          <span className="hidden sm:inline">{t.antes} </span>
          <span className="text-xl font-semibold text-text">{t.preco}</span>
          <span className="text-xs">{t.depois}</span>
        </p>
        <Link
          href={planos}
          tabIndex={ver ? 0 : -1}
          className="inline-flex h-11 shrink-0 items-center whitespace-nowrap rounded-full bg-gradient-to-r from-[#1d4ed8] via-[#2563eb] to-[#38bdf8] px-5 text-sm font-semibold text-white sm:px-7 shadow-[0_0_30px_-8px_rgba(37,99,235,0.9)] hover:brightness-110"
        >
          {t.cta}
        </Link>
      </div>
    </div>
  );
}
