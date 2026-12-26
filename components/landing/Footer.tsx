import { destacar } from "@/components/ui/Destaque";
import Link from "next/link";
import { AuraWordmark } from "@/components/brand/AuraMark";
import type { Copy } from "@/lib/landing-copy";
import type { LinkNav } from "./Nav";
import { EMPRESA, emailContato } from "@/lib/empresa";

/** Faixa final noturna, no estilo das artes do designer: símbolo da Aura, chamada e o notebook com a marca (recortado sem os créditos da arte). */
export function Final({ t, planos, titulo, texto }: { t: Copy["final"]; planos: string; titulo?: string; texto?: string }) {
  return (
    <section id="chamada-final" className="px-5 pb-20 pt-4" aria-labelledby="final-titulo">
      <div className="noite-aura relative mx-auto grid max-w-content items-center gap-10 overflow-hidden rounded-4xl border border-white/10 px-6 py-14 text-center sm:px-12 sm:py-16 lg:grid-cols-[1.1fr_0.9fr] lg:text-left">
        <div className="relative">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/marca/aura-a-192.webp" alt="" width={72} height={72} className="aura-a-brilho mx-auto mb-6 h-16 w-16 lg:mx-0" />
          <h2 id="final-titulo" className="mx-auto max-w-3xl text-3xl font-semibold tracking-tight sm:text-5xl lg:mx-0">
            {destacar(titulo ?? t.title)}
          </h2>
          <p className="mt-4 text-lg text-blue-100/80">{texto ?? t.body}</p>
          <div className="mt-8 flex flex-col justify-center gap-3 sm:flex-row lg:justify-start">
          <Link href="/app" className="inline-flex h-12 items-center justify-center rounded-xl bg-white px-6 font-medium text-[#0b1b45] shadow-[0_0_40px_-8px_rgba(59,130,246,0.8)] transition-colors hover:bg-blue-50">
            {t.cta}
          </Link>
          <Link href={planos} className="inline-flex h-12 items-center justify-center rounded-xl border border-white/40 bg-white/10 px-6 font-medium text-white transition-colors hover:bg-white/20">
            {t.secondary}
          </Link>
          </div>
        </div>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src="/marca/vitrine-notebook-limpo.webp"
          alt=""
          width={900}
          height={720}
          loading="lazy"
          className="relative mx-auto hidden w-full max-w-md lg:block [mask-image:radial-gradient(ellipse_62%_58%_at_50%_48%,#000_45%,transparent_100%)]"
        />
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
    <footer id="rodape" className="border-t border-line bg-surface/40">
      <div className="mx-auto grid max-w-content gap-10 px-5 pb-10 pt-14 sm:grid-cols-2 lg:grid-cols-[1.4fr_1fr_1fr_1fr]">
        <div>
          <AuraWordmark size={13} />
          <p className="mt-4 max-w-xs text-sm leading-relaxed text-muted">{t.tagline}</p>
          {CONTATO && (
            <a href={`mailto:${CONTATO}`} className="mt-3 inline-block text-sm text-muted underline-offset-4 hover:text-text hover:underline">
              {CONTATO}
            </a>
          )}
        </div>
        {colunas.map((c) => (
          <nav key={c.titulo} aria-label={c.titulo}>
            <p className="text-xs font-semibold uppercase tracking-[0.14em] text-text/80">{c.titulo}</p>
            <ul className="mt-4 space-y-2.5 text-sm text-muted">
              {c.itens.map((l) => (
                <li key={l.href}>
                  <Link href={l.href} className="transition-colors hover:text-text">
                    {l.label}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
        ))}
      </div>
      <div className="mx-auto max-w-content px-5 pb-28 sm:pb-12 lg:pr-[260px]">
        <div className="flex flex-col gap-3 border-t border-line pt-6 text-xs text-muted sm:flex-row sm:items-start sm:justify-between">
          <div className="space-y-1">
            <p>
              © {new Date().getFullYear()} Aura · <time dateTime="2026-12">{updated}</time>
            </p>
            {/* Identificação do fornecedor (Decreto 7.962/2013), em lib/empresa.ts. Só aparece com os dados preenchidos:
                um "[a preencher]" no rodapé de todas as páginas passa a impressão de site inacabado. */}
            {EMPRESA.razaoSocial && EMPRESA.documento && (
              <p>
                {EMPRESA.razaoSocial} · CNPJ {EMPRESA.documento}
                {EMPRESA.endereco ? ` · ${EMPRESA.endereco}` : ""}
              </p>
            )}
          </div>
          <p className="max-w-xl leading-relaxed sm:text-right">{t.disclaimer}</p>
        </div>
      </div>
    </footer>
  );
}
