import AuraMark from "@/components/brand/AuraMark";
import ProviderMark from "@/components/ui/ProviderMark";
import { LANDING } from "@/lib/landing-copy";

/** "You ask. Aura chooses." — the routing story with a static picture of the reveal. */
export default function AutoSection() {
  const a = LANDING.auto;
  return (
    <section id="how" className="scroll-mt-20 border-t border-line">
      <div className="mx-auto max-w-content px-5 py-20 sm:py-28">
        <div className="grid gap-12 lg:grid-cols-[1fr_1fr] lg:gap-16">
          <div>
            <h2 className="text-3xl font-semibold tracking-tightest sm:text-4xl">
              {a.title} <span className="text-muted">{a.titleAccent}</span>
            </h2>
            <p className="mt-5 max-w-lg text-[17px] leading-relaxed text-muted">{a.body}</p>

            <ol className="mt-10 grid gap-0 sm:grid-cols-2">
              {a.steps.map((s, i) => (
                <li key={s.title} className="relative border-t border-line py-5 pr-6">
                  <span className="text-xs tabular text-muted">0{i + 1}</span>
                  <p className="mt-2 font-medium">{s.title}</p>
                  <p className="mt-1 text-sm text-muted">{s.body}</p>
                </li>
              ))}
            </ol>
          </div>

          <div className="lg:pt-2">
            <div className="rounded-3xl border border-line bg-surface/50 p-5 sm:p-6">
              <div className="rounded-2xl border border-line bg-bg px-4 py-3 text-[15px]">
                <span className="text-muted">You: </span>Review this contract clause and tell me what I&rsquo;m giving up.
              </div>
              <div className="mt-5 space-y-3 pl-1">
                {a.reveal.map((line, i) => {
                  const last = i === a.reveal.length - 1;
                  return (
                    <div key={line} className={`flex items-center gap-3 text-sm ${last ? "text-text" : "text-muted"}`}>
                      <AuraMark size={16} spinning={last} />
                      <span>{line}{last ? "" : "…"}</span>
                      {last && <ProviderMark provider="anthropic" size={18} />}
                    </div>
                  );
                })}
              </div>
              <div className="mt-5 rounded-2xl border border-line bg-white/[0.02] p-4 text-sm leading-relaxed text-muted">
                Clause 4.2 waives your right to consequential damages and clause 7 lets them assign the contract without notice. The rest is standard…
              </div>
            </div>

            <ul className="mt-6 grid gap-2 sm:grid-cols-2">
              {a.examples.map((e) => (
                <li key={e.task} className="flex items-center justify-between gap-3 rounded-xl border border-line px-3.5 py-2.5 text-sm">
                  <span className="truncate text-text/90">{e.task}</span>
                  <span className="shrink-0 text-xs text-muted">{e.route}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </div>
    </section>
  );
}
