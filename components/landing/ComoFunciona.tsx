import { Clock, Coins, ScanSearch } from "lucide-react";
import AuraMark from "@/components/brand/AuraMark";
import ProviderMark from "@/components/ui/ProviderMark";
import type { Copy } from "@/lib/landing-copy";

/** "O que é a Aura": resposta direta logo no começo (boa para buscadores e IAs) + exemplo com o Raio-X. */
export default function ComoFunciona({ t }: { t: Copy["what"] }) {
  return (
    <section id="como-funciona" className="scroll-mt-20" aria-labelledby="como-funciona-titulo">
      <div className="mx-auto grid max-w-content gap-12 px-5 py-20 sm:py-28 lg:grid-cols-2 lg:items-start">
        <div>
          <p className="text-sm font-medium text-sky">{t.kicker}</p>
          <h2 id="como-funciona-titulo" className="mt-3 text-3xl font-semibold tracking-tight sm:text-[2.6rem] sm:leading-[1.08]">
            {t.title} <span className="text-gradient">{t.titleAccent}</span>
          </h2>
          <p className="mt-5 text-[17px] leading-relaxed text-muted">{t.answer}</p>

          <ol className="mt-10 grid gap-x-8 gap-y-6 sm:grid-cols-2">
            {t.steps.map((s, i) => (
              <li key={s.title} className="border-t border-line pt-4">
                <span className="font-mono text-xs text-sky">0{i + 1}</span>
                <h3 className="mt-1.5 font-medium">{s.title}</h3>
                <p className="mt-1 text-sm leading-relaxed text-muted">{s.body}</p>
              </li>
            ))}
          </ol>
        </div>

        <div className="space-y-4">
          <div className="card p-5 shadow-elev">
            <div className="ml-auto max-w-[85%] rounded-2xl rounded-br-md bg-primary/15 px-4 py-3 text-sm">{t.demoUser}</div>
            <ul className="mt-5 space-y-2 text-sm text-muted">
              {t.reveal.map((r, i) => (
                <li key={r} className="flex items-center gap-2.5">
                  {i < 2 ? <span className="h-1.5 w-1.5 rounded-full bg-sky/70" /> : <AuraMark size={12} />}
                  <span className={i === 2 ? "font-medium text-text" : ""}>{r}</span>
                  {i === 2 && <ProviderMark provider="anthropic" size={18} />}
                </li>
              ))}
            </ul>
            <p className="mt-4 rounded-2xl border border-line bg-surface-2/60 px-4 py-3 text-sm leading-relaxed">{t.demoAnswer}</p>

            {/* Raio-X: o diferencial que mostra por que aquela IA foi escolhida */}
            <div className="mt-3 flex flex-wrap items-center gap-2 rounded-xl border border-sky/25 bg-sky/[0.07] px-3 py-2 text-xs">
              <span className="inline-flex items-center gap-1 font-semibold text-sky">
                <ScanSearch size={13} /> {t.xray.label}
              </span>
              <span className="text-muted">{t.xray.why}</span>
              <span className="ml-auto inline-flex items-center gap-3 text-muted">
                <span className="inline-flex items-center gap-1">
                  <Clock size={12} /> {t.xray.time}
                </span>
                <span className="inline-flex items-center gap-1">
                  <Coins size={12} /> {t.xray.cost}
                </span>
              </span>
            </div>
          </div>

          <ul className="hidden gap-2 sm:grid sm:grid-cols-2">
            {t.examples.map((e) => (
              <li key={e.task} className="card flex flex-col gap-1 px-4 py-3">
                <span className="text-sm text-text">{e.task}</span>
                <span className="text-xs text-sky">→ {e.route}</span>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </section>
  );
}
