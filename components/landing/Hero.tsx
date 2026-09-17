import Button from "@/components/ui/Button";
import Constellation from "./Constellation";
import { LANDING } from "@/lib/landing-copy";

export default function Hero() {
  const h = LANDING.hero;
  return (
    <section className="mesh relative overflow-hidden">
      <div className="mx-auto grid max-w-content items-center gap-12 px-5 pb-16 pt-14 sm:pt-20 lg:grid-cols-[1.05fr_0.95fr] lg:gap-8 lg:pb-24 lg:pt-24">
        <div className="max-w-xl">
          <span className="fade-up inline-flex items-center gap-2 rounded-full border border-line bg-white/[0.03] py-1 pl-1.5 pr-3 text-xs text-muted">
            <span className="h-1.5 w-1.5 rounded-full bg-success" />
            {h.badge}
          </span>
          <h1 className="fade-up fade-up-1 mt-6 text-[2.75rem] font-semibold leading-[0.98] tracking-tightest sm:text-6xl lg:text-[4.4rem]">
            {h.headline[0]}
            <br />
            {h.headline[1]}
          </h1>
          <p className="fade-up fade-up-2 mt-6 max-w-lg text-[17px] leading-relaxed text-muted sm:text-lg">{h.sub}</p>
          <div className="fade-up fade-up-3 mt-8 flex flex-col gap-3 sm:flex-row">
            <Button size="lg" href="/login">
              {h.cta}
            </Button>
            <Button size="lg" variant="secondary" href="#how">
              {h.secondary}
            </Button>
          </div>
          <p className="fade-up fade-up-3 mt-4 text-xs text-muted/80">{h.note}</p>
        </div>

        <div className="fade-in">
          <Constellation />
          <p className="mt-2 text-center text-sm text-muted">{h.caption}</p>
        </div>
      </div>
    </section>
  );
}
