import Link from "next/link";
import { AuraWordmark } from "@/components/brand/AuraMark";
import type { Copy } from "@/lib/landing-copy";

export function Final({ t }: { t: Copy["final"] }) {
  return (
    <section className="px-5 pb-20" aria-labelledby="final-titulo">
      <div className="relative mx-auto max-w-content overflow-hidden rounded-4xl bg-aura-gradient px-6 py-16 text-center text-white sm:py-20">
        <div className="grid-bg pointer-events-none absolute inset-0 opacity-40" aria-hidden="true" />
        <h2 id="final-titulo" className="relative text-3xl font-semibold tracking-tight sm:text-5xl">
          {t.title}
        </h2>
        <p className="relative mt-4 text-lg text-blue-100">{t.body}</p>
        <div className="relative mt-8 flex flex-col justify-center gap-3 sm:flex-row">
          <Link href="/login" className="inline-flex h-12 items-center justify-center rounded-xl bg-white px-6 font-medium text-[#1E3A8A] transition-colors hover:bg-blue-50">
            {t.cta}
          </Link>
          <a href="#planos" className="inline-flex h-12 items-center justify-center rounded-xl border border-white/40 bg-white/10 px-6 font-medium text-white transition-colors hover:bg-white/20">
            {t.secondary}
          </a>
        </div>
      </div>
    </section>
  );
}

export default function Footer({ t, updated }: { t: Copy["footer"]; updated: string }) {
  return (
    <footer className="border-t border-line">
      <div className="mx-auto grid max-w-content gap-10 px-5 py-12 sm:grid-cols-[1.4fr_1fr_1fr]">
        <div>
          <AuraWordmark size={12} />
          <p className="mt-3 text-sm text-muted">{t.tagline}</p>
        </div>
        <nav aria-label={t.product}>
          <p className="text-sm font-medium">{t.product}</p>
          <ul className="mt-3 space-y-2 text-sm text-muted">
            {t.links.map((l) => (
              <li key={l.href}>
                <a href={l.href} className="hover:text-text">
                  {l.label}
                </a>
              </li>
            ))}
          </ul>
        </nav>
        <nav aria-label={t.company}>
          <p className="text-sm font-medium">{t.company}</p>
          <ul className="mt-3 space-y-2 text-sm text-muted">
            {t.legal.map((l) => (
              <li key={l.href}>
                <Link href={l.href} className="hover:text-text">
                  {l.label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
      </div>
      <div className="mx-auto max-w-content px-5 pb-10">
        <p className="max-w-3xl text-xs leading-relaxed text-muted/80">{t.disclaimer}</p>
        <p className="mt-2 text-xs text-muted/70">
          © {new Date().getFullYear()} Aura · <time dateTime="2026-12">{updated}</time>
        </p>
      </div>
    </footer>
  );
}
