import { Code2 } from "lucide-react";
import { converter, moedaDe, valorCheio } from "@/lib/moedas";
import { PRECOS } from "@/lib/precos";
import ProviderMark from "@/components/ui/ProviderMark";
import { idioma } from "@/lib/idiomas";
import { COPY, type Lang } from "@/lib/landing-copy";
import { VITRINE } from "@/lib/vitrine-copy";
import { CONSTELLATION } from "@/lib/providers";

const PROVEDOR: Record<string, string> = { gpt: "openai", claude: "anthropic", gemini: "google", grok: "xai" };
const brl = (v: number, lang: Lang) => v.toLocaleString(idioma(lang).tag, { style: "currency", currency: moedaDe(lang), maximumFractionDigits: 0 });

/** "Economize": as assinaturas separadas riscadas, lado a lado com a Aura Pro e todas as IAs dentro dela. */
export default function Economize({ lang }: { lang: Lang }) {
  const t = VITRINE[lang].economize;
  const itens = COPY[lang].calc.items;
  const total = itens.reduce((s, i) => s + i.price, 0);
  // Economia no ano contra o Pro mensal, arredondada para baixo na centena ("mais de R$ 6.300").
  const m = moedaDe(lang);
  const degrau = m === "JPY" ? 10000 : m === "MXN" || m === "CNY" ? 1000 : 100;
  const porAno = Math.floor(((total - valorCheio(converter(PRECOS.pro.mensal, m), m)) * 12) / degrau) * degrau;
  const titulo1 = t.titulo[1].replace("{valor}", brl(porAno, lang));
  return (
    <section className="relative px-5 py-20 sm:py-28" aria-labelledby="economize-titulo">
      <div className="mx-auto max-w-content text-center">
        <h2 id="economize-titulo" className="text-3xl font-semibold tracking-tight sm:text-5xl">
          {t.titulo[0]} <span className="text-gradient">{titulo1}</span>
        </h2>
        <p className="mx-auto mt-4 max-w-xl text-muted sm:text-lg">{t.sub}</p>

        <div className="mx-auto mt-14 grid max-w-4xl items-center gap-6 md:grid-cols-[1fr_auto_1.1fr]">
          {/* Cada IA separada */}
          <div className="card p-5 text-left">
            <ul className="divide-y divide-line">
              {itens.map((i) => (
                <li key={i.id} className="flex items-center justify-between gap-3 py-3">
                  <span className="flex items-center gap-3 text-sm text-text/85">
                    {PROVEDOR[i.id] ? (
                      <ProviderMark provider={PROVEDOR[i.id]} size={26} logo />
                    ) : (
                      <span className="grid h-[26px] w-[26px] place-items-center rounded-full bg-ink/10 text-muted"><Code2 size={14} aria-hidden="true" /></span>
                    )}
                    {i.name}
                  </span>
                  <span className="tabular text-sm text-red-700 line-through decoration-red-500/70 dark:text-red-400">{brl(i.price, lang)}</span>
                </li>
              ))}
              <li className="flex items-center justify-between pt-3 text-sm font-semibold">
                <span>{t.total}</span>
                <span className="tabular text-red-700 line-through decoration-red-500/70 dark:text-red-400">{brl(total, lang)}</span>
              </li>
            </ul>
          </div>

          <span className="mx-auto grid h-10 w-10 place-items-center rounded-full border border-line text-xs font-medium text-muted">vs</span>

          {/* Aura */}
          <div className="relative overflow-hidden rounded-3xl border border-blue-400/40 bg-gradient-to-b from-blue-500/15 via-blue-500/10 to-transparent p-6 shadow-[0_0_70px_-25px_rgba(59,130,246,0.9)]">
            <div className="grid grid-cols-3 gap-3 sm:gap-4">
              {CONSTELLATION.map((p) => (
                <span key={p} className="grid aspect-square place-items-center rounded-2xl border border-ink/10 bg-ink/[0.04]">
                  <ProviderMark provider={p} size={44} logo />
                </span>
              ))}
            </div>
            <div className="mt-6 flex items-center justify-center gap-2">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src="/marca/aura-a-64.png" alt="" width={22} height={22} />
              <span className="text-sm font-medium text-muted">{t.aura}</span>
            </div>
            <p className="mt-1 text-4xl font-semibold tracking-tight sm:text-5xl">
              <span className="text-gradient">{t.precoAura}</span>
              <span className="text-lg font-normal text-muted">{t.porMes}</span>
            </p>
            <p className="mt-1 text-sm text-muted">{t.ouAnual}</p>
          </div>
        </div>
        <p className="mx-auto mt-6 max-w-2xl text-xs text-muted">{t.nota}</p>
      </div>
    </section>
  );
}
