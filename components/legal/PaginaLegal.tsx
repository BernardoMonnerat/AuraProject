import Link from "next/link";
import { AuraWordmark } from "@/components/brand/AuraMark";

/** Moldura simples das páginas legais. O texto é um modelo inicial: revise com um advogado antes de vender. */
export default function PaginaLegal({ titulo, atualizado, children }: { titulo: string; atualizado: string; children: React.ReactNode }) {
  return (
    <>
      <header className="border-b border-line">
        <div className="mx-auto flex h-16 max-w-3xl items-center justify-between px-5">
          <Link href="/" aria-label="Aura">
            <AuraWordmark size={13} />
          </Link>
          <Link href="/" className="text-sm text-muted hover:text-text">
            ← Voltar ao site
          </Link>
        </div>
      </header>
      <main className="mx-auto max-w-3xl px-5 py-14">
        <h1 className="text-3xl font-semibold tracking-tight">{titulo}</h1>
        <p className="mt-2 text-sm text-muted">Última atualização: {atualizado}</p>
        <div className="md mt-8 text-[15px] text-text/90">{children}</div>
      </main>
    </>
  );
}
