import { Check, Code2 } from "lucide-react";
import { CASAS, converter, moedaDe, valorCheio } from "@/lib/moedas";
import ProviderMark from "@/components/ui/ProviderMark";
import { idioma } from "@/lib/idiomas";
import type { Copy, Lang } from "@/lib/landing-copy";

const PROVEDOR: Record<string, string> = { gpt: "openai", claude: "anthropic", gemini: "google", grok: "xai" };

/**
 * Comparação de preço no estilo das vitrines de IA: cada assinatura separada (riscada) contra o preço da Aura.
 * Usada embaixo dos planos (completa) e dentro da compra (`compacto`). `precoAura` em centavos, por mês.
 * Os preços de cada empresa ficam em COPY.calc.items (lib/landing-copy.ts), com a data em que foram conferidos.
 */
export default function ComparaPreco({
  itens,
  precoAura,
  t,
  nota,
  lang,
  compacto = false,
}: {
  itens: Copy["calc"]["items"];
  precoAura: number;
  t: Copy["pricing"]["compara"];
  nota: string;
  lang: Lang;
  compacto?: boolean;
}) {
  const moeda = moedaDe(lang);
  const brl = (v: number, casas = 0) => v.toLocaleString(idioma(lang).tag, { style: "currency", currency: moeda, minimumFractionDigits: Number.isInteger(v) ? 0 : Math.min(casas, CASAS[moeda]), maximumFractionDigits: Math.min(casas, CASAS[moeda]) });
  const total = itens.reduce((s, i) => s + i.price, 0);
  const aura = valorCheio(converter(precoAura, moeda), moeda);
  const economia = Math.max(0, total - aura);
  const pct = Math.round((economia / total) * 100);

  const logo = (id: string, size: number) =>
    PROVEDOR[id] ? (
      <ProviderMark provider={PROVEDOR[id]} size={size} logo />
    ) : (
      <span className="grid place-items-center rounded-full bg-ink/10 text-muted" style={{ width: size, height: size }}>
        <Code2 size={Math.round(size * 0.55)} aria-hidden="true" />
      </span>
    );

  if (compacto) {
    return (
      <div className="rounded-2xl border border-primary/30 bg-primary/[0.06] p-4">
        <p className="text-xs font-medium text-text">{t.titulo}</p>
        <ul className="mt-2.5 space-y-1.5">
          {itens.map((i) => (
            <li key={i.id} className="flex items-center justify-between gap-2 text-xs">
              <span className="flex items-center gap-2 text-muted">
                {logo(i.id, 18)} {i.name}
              </span>
              <span className="tabular-nums text-red-700 line-through decoration-red-500/70 dark:text-red-400">{brl(i.price)}</span>
            </li>
          ))}
        </ul>
        <div className="mt-3 flex items-center justify-between border-t border-line pt-2.5 text-xs">
          <span className="text-muted">{t.separado}</span>
          <span className="tabular-nums font-semibold text-red-700 line-through decoration-red-500/70 dark:text-red-400">{brl(total)}</span>
        </div>
        <div className="mt-1.5 flex items-center justify-between text-sm">
          <span className="font-medium">{t.comAura}</span>
          <span className="tabular-nums font-semibold text-primary">{brl(aura, 2)}</span>
        </div>
        <p className="mt-2 rounded-lg bg-primary/10 px-2.5 py-1.5 text-center text-xs font-medium text-text">
          {t.economia.replace("{valor}", brl(economia)).replace("{pct}", String(pct))}
        </p>
      </div>
    );
  }

  return (
    <div className="mx-auto mt-14 max-w-4xl">
      <h3 className="text-center text-2xl font-semibold tracking-tight sm:text-3xl">{t.titulo}</h3>
      <div className="mt-8 grid items-stretch gap-4 md:grid-cols-[1.2fr_1fr]">
        <div className="rounded-3xl border border-line bg-surface p-6">
          <p className="text-sm text-muted">{t.separado}</p>
          <ul className="mt-3 divide-y divide-line">
            {itens.map((i) => (
              <li key={i.id} className="flex items-center justify-between gap-3 py-2.5">
                <span className="flex items-center gap-3 text-sm">
                  {logo(i.id, 24)} {i.name}
                </span>
                <span className="tabular-nums text-sm text-red-700 line-through decoration-red-500/70 dark:text-red-400">{brl(i.price)}</span>
              </li>
            ))}
          </ul>
          <div className="mt-2 flex items-center justify-between border-t border-line pt-3 font-semibold">
            <span>{t.total}</span>
            <span className="tabular-nums text-red-700 line-through decoration-red-500/70 dark:text-red-400">{brl(total)}</span>
          </div>
        </div>
        <div className="noite-aura flex flex-col justify-between rounded-3xl border border-primary/40 p-6 text-white">
          <div>
            <p className="text-sm text-white/80">{t.comAura}</p>
            <p className="mt-2">
              <span className="text-5xl font-semibold tracking-tight">{brl(aura, 2)}</span>
              <span className="text-white/75">{t.porMes}</span>
            </p>
            <ul className="mt-5 space-y-2 text-sm text-white/85">
              {t.inclui.map((x) => (
                <li key={x} className="flex items-start gap-2">
                  <Check size={15} className="mt-0.5 shrink-0 text-sky" aria-hidden="true" /> {x}
                </li>
              ))}
            </ul>
          </div>
          <p className="mt-6 rounded-xl bg-white/10 px-3 py-2 text-center text-sm font-medium">
            {t.economia.replace("{valor}", brl(economia)).replace("{pct}", String(pct))}
          </p>
        </div>
      </div>
      <p className="mx-auto mt-4 max-w-2xl text-center text-xs leading-relaxed text-muted">{nota}</p>
    </div>
  );
}
