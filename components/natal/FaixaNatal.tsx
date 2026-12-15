"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Pause, Snowflake } from "lucide-react";
import { NATAL_FIM, natalAtivo } from "@/lib/natal";
import type { NatalTexto } from "@/lib/natal-texto";
import { CHAVE_NEVE, EVENTO_NEVE, neveLigada } from "./Neve";

const dois = (n: number) => String(n).padStart(2, "0");

/**
 * Faixa no alto de todas as páginas: a oferta, o tempo que falta até o fim de verdade (lib/natal.ts) e o botão que para
 * a neve. Some sozinha quando a promoção termina; o botão da neve continua.
 */
export default function FaixaNatal({ t, ofertas }: { t: NatalTexto["faixa"]; ofertas: string }) {
  const [falta, setFalta] = useState<string | null>(null);
  const [vale, setVale] = useState(true);
  const [neve, setNeve] = useState(true);

  useEffect(() => {
    setNeve(neveLigada());
    const contar = () => {
      setVale(natalAtivo());
      const min = Math.max(0, Math.floor((NATAL_FIM - Date.now()) / 60_000));
      setFalta(`${Math.floor(min / 1440)}d ${dois(Math.floor(min / 60) % 24)}h ${dois(min % 60)}min`);
    };
    contar();
    const id = setInterval(contar, 20_000);
    return () => clearInterval(id);
  }, []);

  function trocarNeve() {
    try {
      localStorage.setItem(CHAVE_NEVE, neve ? "nao" : "sim");
    } catch {
      /* sem armazenamento: vale só até recarregar */
    }
    setNeve(!neve);
    window.dispatchEvent(new Event(EVENTO_NEVE));
  }

  return (
    <div className="natal-faixa relative z-[41] text-[#fff6e6]">
      <div className="mx-auto flex min-h-10 max-w-content items-center justify-center gap-x-4 py-1.5 pl-5 pr-14 text-[13px] leading-tight sm:px-14">
        {vale && (
          <>
            <p className="min-w-0">
              <span className="hidden font-destaque text-lg italic leading-none text-[#ffe0a3] md:mr-3 md:inline">{t.nome}</span>
              <span className="font-medium">{t.oferta}</span>
              <span className="text-[#fff6e6]/80"> {t.ate}</span>
            </p>
            <span className="tabular hidden min-w-[104px] rounded-full bg-black/25 px-2.5 py-1 text-center text-xs lg:inline-block" aria-hidden="true">{falta ?? " "}</span>
            <Link href={ofertas} className="hidden shrink-0 rounded-full bg-[#ffe0a3] px-3 py-1 text-xs font-semibold text-[#5c0c18] transition-colors hover:bg-white sm:inline-block">
              {t.botao}
            </Link>
          </>
        )}
      </div>
      <button
        type="button"
        onClick={trocarNeve}
        aria-label={neve ? t.parar : t.voltar}
        title={neve ? t.parar : t.voltar}
        className="absolute right-3 top-1/2 grid h-8 w-8 -translate-y-1/2 place-items-center rounded-full text-[#fff6e6]/85 hover:bg-white/15 hover:text-white motion-reduce:hidden rtl:left-3 rtl:right-auto"
      >
        {neve ? <Pause size={14} aria-hidden="true" /> : <Snowflake size={15} aria-hidden="true" />}
      </button>
    </div>
  );
}
