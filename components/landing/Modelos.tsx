import ProviderMark from "@/components/ui/ProviderMark";
import { PROVIDERS } from "@/lib/providers";
import type { Provider } from "@/lib/models";
import type { Copy } from "@/lib/landing-copy";

const LISTA: Provider[] = ["openai", "anthropic", "google", "xai", "meta", "mistral"];

/** Faixa que corre com as IAs disponíveis. A lista é duplicada para o movimento não ter emenda. */
export default function Modelos({ t }: { t: Copy["models"] }) {
  const itens = [...LISTA, ...LISTA];
  return (
    <section className="border-y border-line bg-surface/40 py-8" aria-label={t.title}>
      <p className="mb-5 text-center text-xs font-medium uppercase tracking-[0.2em] text-muted">{t.title}</p>
      <div className="relative overflow-hidden [mask-image:linear-gradient(90deg,transparent,#000_12%,#000_88%,transparent)]">
        <ul className="marquee flex w-max gap-10">
          {itens.map((p, i) => (
            <li key={`${p}-${i}`} className="flex items-center gap-3 text-lg font-medium text-text/80" aria-hidden={i >= LISTA.length}>
              <ProviderMark provider={p} size={28} />
              <span>
                {PROVIDERS[p].family} <span className="text-sm font-normal text-muted">· {PROVIDERS[p].label}</span>
              </span>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
