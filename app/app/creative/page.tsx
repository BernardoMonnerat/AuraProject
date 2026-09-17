import { Globe, LayoutTemplate, Smartphone, Image as ImageIcon, Megaphone, Presentation } from "lucide-react";
import { AuraCore } from "@/components/brand/AuraMark";
import Button from "@/components/ui/Button";

export const metadata = { title: "Creative — Aura" };

const TOOLS = [
  { icon: Globe, title: "Websites", body: "From a brief to a live site." },
  { icon: LayoutTemplate, title: "Landing pages", body: "Structure, copy and design in one pass." },
  { icon: Smartphone, title: "Apps", body: "Prototype flows and screens." },
  { icon: ImageIcon, title: "Images", body: "Specialized image models, routed by Aura." },
  { icon: Megaphone, title: "Marketing creatives", body: "Ads, angles, variations." },
  { icon: Presentation, title: "Presentations", body: "Outline to slides." },
];

/** Aura Creative: designed, not connected. Each tool arrives as its backend is wired. */
export default function CreativePage() {
  return (
    <div className="mx-auto max-w-content px-5 py-10">
      <div className="flex items-center gap-4">
        <AuraCore size={56} />
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-2xl font-semibold tracking-tightest">Aura Creative</h1>
            <span className="rounded-full border border-line px-2 py-0.5 text-[11px] text-muted">Coming soon</span>
          </div>
          <p className="mt-1 text-muted">Not just answers. Things.</p>
        </div>
      </div>
      <p className="mt-6 max-w-2xl text-[15px] leading-relaxed text-muted">
        Aura is built to become a place where the best minds don&rsquo;t only reply — they make. The tools below are designed and will switch on one by one.
        Until then, Aura can already plan the structure and write the copy for any of them in a normal chat.
      </p>
      <ul className="mt-8 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {TOOLS.map((t) => (
          <li key={t.title} className="rounded-2xl border border-dashed border-line-strong p-5">
            <t.icon size={18} className="text-muted" aria-hidden="true" />
            <p className="mt-3 font-medium text-text/80">{t.title}</p>
            <p className="mt-1 text-sm text-muted">{t.body}</p>
          </li>
        ))}
      </ul>
      <Button className="mt-8" variant="secondary" href="/app">
        Start with a chat instead
      </Button>
    </div>
  );
}
