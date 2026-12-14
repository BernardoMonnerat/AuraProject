import { destacar } from "@/components/ui/Destaque";
import { ChevronDown } from "lucide-react";
import type { Copy } from "@/lib/landing-copy";

/**
 * Dúvidas em <details>: a resposta fica no HTML mesmo fechada (buscadores e IAs leem).
 * As mesmas perguntas viram FAQPage no JSON-LD (components/landing/JsonLd.tsx).
 */
export default function Faq({ t }: { t: Copy["faq"] }) {
  return (
    <section id="duvidas" className="scroll-mt-20 border-t border-line" aria-labelledby="duvidas-titulo">
      <div className="mx-auto grid max-w-content gap-10 px-5 py-20 sm:py-28 lg:grid-cols-[0.8fr_1.2fr]">
        <div>
          <p className="text-sm font-medium text-sky">{t.kicker}</p>
          <h2 id="duvidas-titulo" className="mt-3 text-3xl font-semibold tracking-tight sm:text-4xl">
            {destacar(t.title)}
          </h2>
        </div>
        <div className="divide-y divide-line rounded-2xl border border-line">
          {t.items.map((item, i) => (
            <details key={item.q} className="group px-5 py-4" open={i === 0}>
              <summary className="flex cursor-pointer list-none items-center justify-between gap-4 font-medium [&::-webkit-details-marker]:hidden">
                <h3 className="text-base">{item.q}</h3>
                <ChevronDown size={18} className="shrink-0 text-muted transition-transform group-open:rotate-180" aria-hidden="true" />
              </summary>
              <p className="mt-3 text-[15px] leading-relaxed text-muted">{item.a}</p>
            </details>
          ))}
        </div>
      </div>
    </section>
  );
}
