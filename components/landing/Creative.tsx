import { Globe, LayoutTemplate, Smartphone, Image as ImageIcon, Megaphone, Presentation } from "lucide-react";
import { LANDING } from "@/lib/landing-copy";

const ICONS = [Globe, LayoutTemplate, Smartphone, ImageIcon, Megaphone, Presentation];

/** Aura Creative: the direction of the product, marked honestly as coming soon. */
export default function Creative() {
  const c = LANDING.creative;
  return (
    <section className="border-t border-line bg-surface/30">
      <div className="mx-auto max-w-content px-5 py-20 sm:py-28">
        <div className="grid gap-10 lg:grid-cols-[0.9fr_1.1fr] lg:gap-16">
          <div>
            <div className="flex items-center gap-2">
              <p className="text-sm text-muted">{c.kicker}</p>
              <span className="rounded-full border border-line px-2 py-0.5 text-[11px] text-muted">Coming soon</span>
            </div>
            <h2 className="mt-3 text-3xl font-semibold tracking-tightest sm:text-4xl">{c.title}</h2>
            <p className="mt-5 max-w-md text-[17px] leading-relaxed text-muted">{c.body}</p>
          </div>
          <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3">
            {c.items.map((item, i) => {
              const Icon = ICONS[i];
              return (
                <li key={item} className="flex flex-col gap-3 rounded-2xl border border-dashed border-line-strong p-4 text-sm">
                  <Icon size={18} className="text-muted" aria-hidden="true" />
                  <span className="text-text/80">{item}</span>
                </li>
              );
            })}
          </ul>
        </div>
      </div>
    </section>
  );
}
