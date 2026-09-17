import { Check } from "lucide-react";
import { LANDING } from "@/lib/landing-copy";

/** "What you can do with Aura" — one honest list, not a wall of cards. */
export default function Capabilities() {
  const c = LANDING.capabilities;
  return (
    <section id="capabilities" className="scroll-mt-20 border-t border-line">
      <div className="mx-auto max-w-content px-5 py-20 sm:py-28">
        <div className="max-w-2xl">
          <h2 className="text-3xl font-semibold tracking-tightest sm:text-4xl">{c.title}</h2>
          <p className="mt-5 text-[17px] leading-relaxed text-muted">{c.body}</p>
        </div>

        <ul className="mt-12 grid gap-x-8 sm:grid-cols-2 lg:grid-cols-3">
          {c.items.map((item) => {
            const soon = item.status === "soon";
            return (
              <li key={item.title} className="flex items-start gap-3 border-t border-line py-4">
                <span
                  className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full ${soon ? "border border-dashed border-line-strong" : "bg-primary/15 text-primary"}`}
                  aria-hidden="true"
                >
                  {!soon && <Check size={12} />}
                </span>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <p className={`font-medium ${soon ? "text-text/70" : ""}`}>{item.title}</p>
                    {soon && <span className="rounded-full border border-line px-1.5 py-0.5 text-[10px] text-muted">Soon</span>}
                  </div>
                  <p className="mt-0.5 text-sm text-muted">{item.body}</p>
                </div>
              </li>
            );
          })}
        </ul>
      </div>
    </section>
  );
}
