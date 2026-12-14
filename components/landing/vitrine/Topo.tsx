import Link from "next/link";
import { PAGINAS_COPY } from "@/lib/paginas-copy";
import { ChatTopo } from "@/components/site/ChatAura";
import ProviderMark from "@/components/ui/ProviderMark";
import type { Lang } from "@/lib/landing-copy";
import { VITRINE } from "@/lib/vitrine-copy";
import BarraPreco from "./BarraPreco";

/** Ícones das IAs em quadradinhos brancos, inclinados como um leque, com o símbolo da Aura no meio. */
const LEQUE: { id: string; giro: number; y: number }[] = [
  { id: "openai", giro: -18, y: 34 },
  { id: "anthropic", giro: -11, y: 14 },
  { id: "google", giro: -5, y: 2 },
  { id: "aura", giro: 0, y: -6 },
  { id: "xai", giro: 5, y: 2 },
  { id: "meta", giro: 11, y: 14 },
  { id: "mistral", giro: 18, y: 34 },
];

function Louros({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex items-center gap-2">
      <span className="text-3xl font-extralight text-muted/50" aria-hidden="true">(</span>
      <div className="min-w-[84px] text-center">{children}</div>
      <span className="text-3xl font-extralight text-muted/50" aria-hidden="true">)</span>
    </div>
  );
}

/**
 * Primeira dobra em vitrine: leque de IAs, três selos verdadeiros, promessa centralizada, botão grande
 * e o chat da Aura funcionando dentro de uma "janela" de app.
 */
export default function Topo({ lang, planos }: { lang: Lang; planos: string }) {
  const t = VITRINE[lang].topo;
  return (
    <section className="relative overflow-hidden" aria-labelledby="titulo-principal">
      <div className="pointer-events-none absolute inset-x-0 top-0 h-[900px] bg-[radial-gradient(60%_55%_at_50%_0%,rgba(37,99,235,0.28),transparent_70%),radial-gradient(35%_40%_at_85%_30%,rgba(14,165,233,0.14),transparent_70%)]" aria-hidden="true" />
      <div className="grid-bg pointer-events-none absolute inset-0 opacity-60" aria-hidden="true" />

      <div className="relative mx-auto max-w-content px-5 pt-12 text-center sm:pt-16">
        {/* Leque de IAs */}
        <ul className="fade-up mx-auto flex max-w-xl items-end justify-center gap-1.5 sm:gap-4" aria-label="GPT, Claude, Gemini, Grok, Llama, Mistral">
          {LEQUE.map((i) => (
            <li key={i.id} className="shrink-0" style={{ transform: `rotate(${i.giro}deg) translateY(${i.y}px)` }}>
              <div
                className={`aura-flutua grid place-items-center rounded-2xl shadow-[0_18px_40px_-14px_rgba(37,99,235,0.6)] ${
                  i.id === "aura" ? "h-14 w-14 bg-[#06122e] ring-1 ring-blue-400/50 sm:h-20 sm:w-20" : "h-9 w-9 bg-white ring-1 ring-black/5 sm:h-14 sm:w-14"
                }`}
                style={{ animationDelay: `${i.giro * 0.25}s` }}
              >
              {i.id === "aura" ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src="/marca/aura-a-192.png" alt="" width={56} height={56} className="aura-a-brilho h-10 w-10 sm:h-14 sm:w-14" />
              ) : (
                <ProviderMark provider={i.id} size={40} logo className="!bg-transparent !ring-0 scale-[0.8] sm:scale-110" />
              )}
              </div>
            </li>
          ))}
        </ul>

        {/* Selos (só fatos) */}
        <div className="fade-up fade-up-1 mt-10 flex flex-wrap items-center justify-center gap-x-6 gap-y-3 sm:gap-x-10">
          {t.selos.map((s) => (
            <Louros key={s.pequeno}>
              <p className="text-lg font-semibold leading-none text-text">{s.grande}</p>
              <p className="mt-1 text-xs text-muted">{s.pequeno}</p>
            </Louros>
          ))}
        </div>

        <h1 id="titulo-principal" className="fade-up fade-up-2 mx-auto mt-8 max-w-4xl text-[2.4rem] font-semibold leading-[1.05] tracking-tightest sm:text-6xl lg:text-[4.2rem]">
          {t.titulo[0]}
          <br />
          <span className="text-gradient">{t.titulo[1]}</span>
        </h1>
        <p className="fade-up fade-up-3 mx-auto mt-6 max-w-2xl text-[17px] leading-relaxed text-muted sm:text-lg">
          {t.sub}{" "}
          <s className="whitespace-nowrap text-muted decoration-[#f87171] decoration-2">{t.ancora}</s>{" "}
          <span className="whitespace-nowrap font-medium text-text">{t.precoAntes} {t.preco}</span>
        </p>

        <div className="fade-up fade-up-3 mt-9 flex flex-col items-center gap-4">
          <Link
            href="/app"
            className="inline-flex h-14 w-full max-w-md items-center justify-center rounded-full bg-gradient-to-r from-[#1d4ed8] via-[#2563eb] to-[#38bdf8] px-8 text-base font-semibold uppercase tracking-[0.08em] text-white shadow-[0_0_50px_-8px_rgba(37,99,235,0.9)] transition-[filter,transform] hover:-translate-y-0.5 hover:brightness-110"
          >
            {t.cta}
          </Link>
          <p className="text-sm text-muted">{t.abaixo}</p>
        </div>
      </div>

      {/* O app numa janela */}
      <div id="topo-fim" className="relative mx-auto mt-14 max-w-[1000px] px-5 pb-20 sm:mt-16 lg:pb-28">
        <div className="pointer-events-none absolute inset-x-10 -top-10 bottom-10 rounded-[3rem] bg-[radial-gradient(closest-side,rgba(37,99,235,0.45),transparent)] blur-3xl" aria-hidden="true" />
        <div className="relative overflow-hidden rounded-[1.75rem] border border-ink/15 bg-elevated/80 p-2 shadow-elev backdrop-blur-xl sm:p-3">
          <div className="flex items-center gap-2 px-3 pb-2.5 pt-1" aria-hidden="true">
            <span className="h-2.5 w-2.5 rounded-full bg-ink/15" />
            <span className="h-2.5 w-2.5 rounded-full bg-ink/15" />
            <span className="h-2.5 w-2.5 rounded-full bg-ink/15" />
            <span className="ml-3 text-xs text-muted">{t.janela}</span>
          </div>
          <ChatTopo lang={lang} t={PAGINAS_COPY[lang].chat} />
        </div>
      </div>

      <BarraPreco t={VITRINE[lang].barra} planos={planos} />
    </section>
  );
}
