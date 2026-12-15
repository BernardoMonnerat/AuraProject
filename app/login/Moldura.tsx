import type { ReactNode } from "react";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { AuraWordmark } from "@/components/brand/AuraMark";
import Neve from "@/components/natal/Neve";
import Paisagem from "@/components/natal/Paisagem";
import { TelaEntrada } from "@/components/ui/pro-sign-in-animation";
import { TEXTO_APP } from "@/lib/app-texto";
import { idiomaServidor } from "@/lib/app-idioma-servidor";

/** A mesma moldura nas três telas de entrada: login, confirmar o link do e-mail e segunda etapa. */
export default async function Moldura({ children }: { children: ReactNode }) {
  const idioma = await idiomaServidor();
  const t = TEXTO_APP[idioma].login;
  return (
    <TelaEntrada
      enfeite={
        <>
          <div className="natal-luzes absolute inset-x-0 top-0 hidden h-11 md:block" />
          <div className="absolute inset-x-0 -bottom-10 md:bottom-0"><Paisagem arvore={false} /></div>
          <Neve />
        </>
      }
      topo={
        <>
          <Link href="/" aria-label={t.inicio}>
            <AuraWordmark size={13} />
          </Link>
          <Link href="/" className="inline-flex items-center gap-1.5 text-sm text-muted transition-colors hover:text-text">
            {t.voltarInicio}
            <ArrowRight size={15} aria-hidden="true" />
          </Link>
        </>
      }
      rodape={
        <>
          <p className="text-text/80">{t.aviso}</p>
          <nav className="flex gap-5 text-text/80">
            <Link href="/termos" className="hover:text-text">{idioma === "en" ? "Terms" : "Termos"}</Link>
            <Link href="/privacidade" className="hover:text-text">{idioma === "en" ? "Privacy" : "Privacidade"}</Link>
          </nav>
        </>
      }
    >
      {children}
    </TelaEntrada>
  );
}
