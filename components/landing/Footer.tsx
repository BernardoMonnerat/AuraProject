import { destacar } from "@/components/ui/Destaque";
import Link from "next/link";
import { AuraWordmark } from "@/components/brand/AuraMark";
import type { Copy } from "@/lib/landing-copy";
import type { LinkNav } from "./Nav";
import LogoComGorro from "@/components/natal/LogoComGorro";
import { EMPRESA, emailContato, ou } from "@/lib/empresa";

/** Faixa final noturna, no estilo das artes do designer: símbolo da Aura, chamada e o notebook com a marca. */
export function Final({ t, planos, titulo, texto, gorro = "Aura" }: { gorro?: string; t: Copy["final"]; planos: string; titulo?: string; texto?: string }) {
  return (
    <section className="px-5 pb-20" aria-labelledby="final-titulo">
      <div className="noite-aura relative mx-auto grid max-w-content items-center gap-10 overflow-hidden rounded-4xl border border-white/10 px-6 py-14 text-center sm:px-12 sm:py-16 lg:grid-cols-[1.1fr_0.9fr] lg:text-left">
        <div className="relative">
          <h2 id="final-titulo" className="mx-auto max-w-3xl text-3xl font-semibold tracking-tight sm:text-5xl lg:mx-0">
            {destacar(titulo ?? t.title)}
          </h2>
          <p className="mt-4 text-lg text-blue-100/80">{texto ?? t.body}</p>
          <div className="mt-8 flex flex-col justify-center gap-3 sm:flex-row lg:justify-start">
          <Link href="/app" className="inline-flex h-12 items-center justify-center rounded-xl bg-white px-6 font-medium text-[#0f3a2e] shadow-[0_0_40px_-8px_rgba(28,122,86,0.8)] transition-colors hover:bg-blue-50">
            {t.cta}
          </Link>
          <Link href={planos} className="inline-flex h-12 items-center justify-center rounded-xl border border-white/40 bg-white/10 px-6 font-medium text-white transition-colors hover:bg-white/20">
            {t.secondary}
          </Link>
          </div>
        </div>
        {/* O símbolo da Aura na neve: o gorro cai, inclina com o mouse e voa com o clique. */}
        <div className="relative order-first -mx-6 -mt-14 h-[280px] sm:-mx-12 sm:-mt-16 sm:h-[340px] lg:order-none lg:m-0 lg:h-[420px]">
          <LogoComGorro alt="Aura" acao={gorro} />
        </div>
      </div>
    </section>
  );
}

/** E-mail de contato: lib/empresa.ts ou NEXT_PUBLIC_CONTATO_EMAIL na Vercel. */
const CONTATO = emailContato();

export default function Footer({
  t,
  updated,
  produto,
  perfis,
  tituloPerfis,
}: {
  t: Copy["footer"];
  updated: string;
  produto: LinkNav[];
  perfis: LinkNav[];
  tituloPerfis: string;
}) {
  const colunas: { titulo: string; itens: LinkNav[] }[] = [
    { titulo: t.product, itens: produto },
    { titulo: tituloPerfis, itens: perfis },
    { titulo: t.company, itens: t.legal },
  ];
  return (
    <footer className="relative bg-white dark:bg-[#0b211b]">
      <div className="mx-auto grid max-w-content gap-10 px-5 py-12 sm:grid-cols-2 lg:grid-cols-[1.3fr_1fr_1fr_1fr]">
        <div>
          <AuraWordmark size={12} />
          <p className="mt-3 text-sm text-muted">{t.tagline}</p>
          {CONTATO && (
            <a href={`mailto:${CONTATO}`} className="mt-3 inline-block text-sm text-muted underline-offset-4 hover:text-text hover:underline">
              {CONTATO}
            </a>
          )}
        </div>
        {colunas.map((c) => (
          <nav key={c.titulo} aria-label={c.titulo}>
            <p className="text-sm font-medium">{c.titulo}</p>
            <ul className="mt-3 space-y-2 text-sm text-muted">
              {c.itens.map((l) => (
                <li key={l.href}>
                  <Link href={l.href} className="hover:text-text">
                    {l.label}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
        ))}
      </div>
      <div className="mx-auto max-w-content px-5 pb-10">
        <p className="max-w-3xl text-xs leading-relaxed text-muted/80">{t.disclaimer}</p>
        <p className="mt-2 text-xs text-muted/70">
          © {new Date().getFullYear()} Aura · <time dateTime="2026-12">{updated}</time>
        </p>
        {/* Identificação do fornecedor (Decreto 7.962/2013). Dados em lib/empresa.ts. */}
        <p className="mt-1 text-xs text-muted/70">
          {ou(EMPRESA.razaoSocial, "razão social")} · CNPJ {ou(EMPRESA.documento, "CNPJ")} · {ou(EMPRESA.endereco, "endereço")}
        </p>
      </div>
    </footer>
  );
}
