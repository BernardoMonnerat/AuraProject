import ProviderMark from "@/components/ui/ProviderMark";
import { PROVIDERS } from "@/lib/providers";
import type { Provider } from "@/lib/models";
import type { Copy } from "@/lib/landing-copy";

const LISTA: Provider[] = ["openai", "anthropic", "google", "xai"];

/** Cada bloco repete a lista 6 vezes (~4460px) para ser mais largo que a tela, até monitores 4K; senão sobra vazio antes da volta. */
const BLOCO: Provider[] = [...LISTA, ...LISTA, ...LISTA, ...LISTA, ...LISTA, ...LISTA];

/**
 * Faixa infinita com as IAs disponíveis. São dois blocos idênticos e a faixa anda exatamente a largura de um
 * (translateX -50%). O espaço entre os itens é padding à direita de cada item, não `gap` no flex: com `gap`, o
 * espaço entre os dois blocos ficava fora da conta da metade e a faixa dava um pulo ("piscava") a cada volta.
 */
export default function Modelos({ t }: { t: Copy["models"] }) {
  return (
    <section className="border-y border-line bg-surface/40 py-8" aria-label={t.title}>
      <p className="mb-5 text-center text-xs font-medium uppercase tracking-[0.2em] text-muted">{t.title}</p>
      <div className="relative overflow-hidden [mask-image:linear-gradient(90deg,transparent,#000_12%,#000_88%,transparent)]">
        <div className="marquee flex w-max">
          {[0, 1].map((b) => (
            <ul key={b} className="flex shrink-0" aria-hidden={b === 1 || undefined}>
              {BLOCO.map((p, i) => (
                <li
                  key={`${p}-${i}`}
                  className="flex shrink-0 items-center gap-3 pr-10 text-lg font-medium text-text/80"
                  aria-hidden={(b === 0 && i >= LISTA.length) || undefined}
                >
                  <ProviderMark provider={p} size={34} logo />
                  <span className="whitespace-nowrap">
                    {PROVIDERS[p].family} <span className="text-sm font-normal text-muted">· {PROVIDERS[p].label}</span>
                  </span>
                </li>
              ))}
            </ul>
          ))}
        </div>
      </div>
    </section>
  );
}
