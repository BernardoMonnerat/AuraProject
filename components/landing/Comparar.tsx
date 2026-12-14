import { destacar } from "@/components/ui/Destaque";
import { AlertTriangle, Sparkles } from "lucide-react";
import ProviderMark from "@/components/ui/ProviderMark";
import Button from "@/components/ui/Button";
import { PROVIDERS } from "@/lib/providers";
import type { Provider } from "@/lib/models";
import type { Copy } from "@/lib/landing-copy";

export default function Comparar({ t }: { t: Copy["compare"] }) {
  return (
    <section id="comparar" className="scroll-mt-20" aria-labelledby="comparar-titulo">
      <div className="mx-auto max-w-content px-5 py-20 sm:py-28">
        <div className="max-w-2xl">
          <p className="text-sm font-medium text-sky">{t.kicker}</p>
          <h2 id="comparar-titulo" className="mt-3 text-3xl font-semibold tracking-tight sm:text-[2.6rem] sm:leading-[1.08]">
            {destacar(t.title)}
          </h2>
          <p className="mt-5 text-[17px] leading-relaxed text-muted">{t.body}</p>
        </div>

        <div className="mt-10 rounded-2xl border border-line bg-surface-2/50 px-4 py-3 text-sm">
          <span className="text-muted">›</span> {t.question}
        </div>

        <ul className="mt-4 grid gap-3 md:grid-cols-3">
          {t.columns.map((c, i) => {
            const info = PROVIDERS[c.provider as Provider];
            return (
              <li key={c.provider} className={`card p-5 ${i === 1 ? "ring-1 ring-sky/30" : ""}`}>
                <div className="flex items-center gap-2 text-sm font-medium">
                  <ProviderMark provider={c.provider} size={22} />
                  {info.family}
                </div>
                <p className="mt-3 text-sm leading-relaxed text-muted">{c.line}</p>
              </li>
            );
          })}
        </ul>

        <div className="mt-3 grid gap-3 lg:grid-cols-[1fr_1.4fr]">
          <div className="rounded-2xl border border-dashed border-sky/50 bg-sky/[0.07] p-5">
            <p className="inline-flex items-center gap-2 text-sm font-semibold text-sky">
              <AlertTriangle size={16} aria-hidden="true" /> {t.divergence.label}
            </p>
            <p className="mt-2 text-sm leading-relaxed text-muted">{t.divergence.body}</p>
            <p className="mt-3 inline-flex rounded-full bg-ink/5 px-2.5 py-1 text-xs text-muted">{t.consensus}</p>
          </div>

          <div className="relative overflow-hidden rounded-2xl border border-primary/30 bg-aura-soft p-5 shadow-glow">
            <p className="inline-flex items-center gap-2 text-sm font-semibold">
              <Sparkles size={16} className="text-sky" aria-hidden="true" /> {t.panelTitle}
              <span className="font-normal text-muted">· {t.panelSub}</span>
            </p>
            <p className="mt-2 text-sm leading-relaxed text-text/90">{t.result}</p>
            <div className="mt-4">
              <Button size="sm" href="/app/compare">
                {t.cta}
              </Button>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
