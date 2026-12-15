import type { ReactNode } from "react";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { AuraWordmark } from "@/components/brand/AuraMark";
import { TelaEntrada } from "@/components/ui/pro-sign-in-animation";
import { TEXTO_APP } from "@/lib/app-texto";
import { idiomaServidor } from "@/lib/app-idioma-servidor";

/** A mesma moldura nas três telas de entrada: login, confirmar o link do e-mail e segunda etapa. */
export default async function Moldura({ children }: { children: ReactNode }) {
  const idioma = await idiomaServidor();
  const t = TEXTO_APP[idioma].login;
  return (
    <TelaEntrada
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
          <p>{t.aviso}</p>
          <nav className="flex gap-5">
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
