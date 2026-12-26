import { destacar } from "@/components/ui/Destaque";
import { ChevronDown } from "lucide-react";
import type { Copy } from "@/lib/landing-copy";

/**
 * Dúvidas em <details>: a resposta fica no HTML mesmo fechada (buscadores e IAs leem).
 * As mesmas perguntas viram FAQPage no JSON-LD (components/landing/JsonLd.tsx).
 */
const VER_TODAS: Record<string, string> = {
  pt: "Ver todas as dúvidas", en: "See all questions", es: "Ver todas las preguntas", fr: "Voir toutes les questions",
  de: "Alle Fragen anzeigen", it: "Vedi tutte le domande", ru: "Все вопросы", ar: "عرض كل الأسئلة", zh: "查看全部问题", ja: "すべての質問を見る",
};
/** No celular mostra 5 dúvidas e um botão para abrir as outras (sem JavaScript: caixa marcada + group-has). */
const NO_CELULAR = 5;

export default function Faq({ t, lang = "pt" }: { t: Copy["faq"]; lang?: string }) {
  return (
    <section id="duvidas" className="scroll-mt-20 border-t border-line" aria-labelledby="duvidas-titulo">
      <div className="mx-auto grid max-w-content gap-10 px-5 py-20 sm:py-28 lg:grid-cols-[0.8fr_1.2fr]">
        <div>
          <p className="text-sm font-medium text-sky">{t.kicker}</p>
          <h2 id="duvidas-titulo" className="mt-3 text-3xl font-semibold tracking-tight sm:text-4xl">
            {destacar(t.title)}
          </h2>
        </div>
        <div className="group/faq">
        <input type="checkbox" id="faq-todas" className="peer sr-only" aria-hidden="true" tabIndex={-1} />
        <div className="divide-y divide-line rounded-2xl border border-line">
          {t.items.map((item, i) => (
            <details key={item.q} className={`group px-5 py-4 ${i >= NO_CELULAR ? "hidden group-has-[:checked]/faq:block md:block" : ""}`} open={i === 0}>
              <summary className="flex cursor-pointer list-none items-center justify-between gap-4 font-medium [&::-webkit-details-marker]:hidden">
                <h3 className="text-base">{item.q}</h3>
                <ChevronDown size={18} className="shrink-0 text-muted transition-transform group-open:rotate-180" aria-hidden="true" />
              </summary>
              <p className="mt-3 text-[15px] leading-relaxed text-muted">{item.a}</p>
            </details>
          ))}
        </div>
        {t.items.length > NO_CELULAR && (
          <label
            htmlFor="faq-todas"
            className="mt-4 flex h-11 cursor-pointer items-center justify-center rounded-xl border border-line text-sm font-medium text-text transition-colors hover:border-primary/50 group-has-[:checked]/faq:hidden md:hidden"
          >
            {VER_TODAS[lang.slice(0, 2)] ?? VER_TODAS.en}
          </label>
        )}
        </div>
      </div>
    </section>
  );
}
