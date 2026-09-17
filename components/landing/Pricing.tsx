import { Check } from "lucide-react";
import Button from "@/components/ui/Button";
import { LANDING } from "@/lib/landing-copy";

export default function Pricing() {
  const p = LANDING.pricing;
  return (
    <section id="pricing" className="scroll-mt-20 border-t border-line">
      <div className="mx-auto max-w-content px-5 py-20 sm:py-28">
        <div className="max-w-2xl">
          <h2 className="text-3xl font-semibold tracking-tightest sm:text-4xl">{p.title}</h2>
          <p className="mt-4 text-[17px] text-muted">{p.body}</p>
        </div>
        <div className="mt-10 grid gap-4 lg:grid-cols-3">
          {p.tiers.map((t) => (
            <div key={t.name} className={t.highlight ? "rounded-3xl border border-primary/40 bg-surface p-6 shadow-glow" : "rounded-3xl border border-line bg-surface/40 p-6"}>
              <div className="flex items-baseline justify-between gap-3">
                <h3 className="text-lg font-medium">{t.name}</h3>
                <span className={t.price === "Coming soon" ? "text-sm text-muted" : "text-2xl font-semibold tracking-tight"}>{t.price}</span>
              </div>
              {t.note && <p className="mt-1 text-xs text-muted">{t.note}</p>}
              <ul className="mt-6 space-y-2.5 text-sm">
                {t.items.map((i) => (
                  <li key={i} className="flex items-center gap-2">
                    <Check size={15} className="text-primary" aria-hidden="true" /> {i}
                  </li>
                ))}
              </ul>
              <Button variant={t.highlight ? "primary" : "secondary"} className="mt-8 w-full" href={t.href}>
                {t.cta}
              </Button>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
