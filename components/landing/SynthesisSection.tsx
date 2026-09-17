import { AuraCore } from "@/components/brand/AuraMark";
import ProviderMark from "@/components/ui/ProviderMark";
import Button from "@/components/ui/Button";
import { LANDING } from "@/lib/landing-copy";

/** Compare → Synthesis: the flagship. Three minds converge into one Aura answer. */
export default function SynthesisSection() {
  const s = LANDING.synthesis;
  const c = LANDING.council;
  return (
    <section id="compare" className="scroll-mt-20 border-t border-line bg-surface/30">
      <div className="mx-auto max-w-content px-5 py-20 sm:py-28">
        <p className="text-sm text-muted">{s.kicker}</p>
        <h2 className="mt-3 max-w-2xl text-3xl font-semibold tracking-tightest sm:text-4xl">{s.title}</h2>
        <p className="mt-5 max-w-2xl text-[17px] leading-relaxed text-muted">{s.body}</p>

        <div className="mt-12 grid gap-4 md:grid-cols-3">
          {s.columns.map((col) => (
            <div key={col.model} className="rounded-2xl border border-line bg-bg/60 p-4">
              <div className="flex items-center gap-2 text-sm font-medium">
                <ProviderMark provider={col.provider} size={20} />
                {col.model}
              </div>
              <p className="mt-3 text-sm leading-relaxed text-muted">{col.line}</p>
            </div>
          ))}
        </div>

        <div className="relative mx-auto mt-6 flex max-w-3xl flex-col items-center">
          <span className="h-8 w-px bg-gradient-to-b from-white/20 to-primary/60" aria-hidden="true" />
          <div className="w-full rounded-3xl border border-primary/30 bg-aura-soft p-6 sm:p-8">
            <div className="flex items-center gap-3">
              <AuraCore size={44} />
              <div>
                <p className="font-medium">{s.panelTitle}</p>
                <p className="text-xs text-muted">Best of three minds</p>
              </div>
            </div>
            <p className="mt-5 text-[15px] leading-relaxed text-text/90">{s.result}</p>
          </div>
          <Button className="mt-6" size="lg" href="/login">
            {s.cta}
          </Button>
        </div>

        <div className="mx-auto mt-16 flex max-w-3xl flex-col gap-4 rounded-2xl border border-dashed border-line-strong p-5 sm:flex-row sm:items-start">
          <div className="flex-1">
            <div className="flex items-center gap-2">
              <p className="font-medium">{c.title}</p>
              <span className="rounded-full border border-line px-2 py-0.5 text-[11px] text-muted">Coming soon</span>
            </div>
            <p className="mt-2 text-sm leading-relaxed text-muted">{c.body}</p>
          </div>
        </div>
      </div>
    </section>
  );
}
