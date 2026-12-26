"use client";

/**
 * Planos com cobrança mensal/anual.
 * Base: "Pricing" (Prism UI, licença MIT) do 21st.dev: cartões animados, chave mensal/anual com confete
 * e preço animado (NumberFlow). Adaptado para reais, tons de azul, dois temas e checkout dentro do site.
 */
import { CASAS, CASAS_VISIVEIS, converter, dinheiro, moedaDe, mostrar, valorCheio } from "@/lib/moedas";
import { destacar } from "@/components/ui/Destaque";
import ComparaPreco from "./ComparaPreco";
import { PlanosCodeSo, PlanosEmpresasSo, PlanosStudioSo } from "./PlanosProdutos";
import { idioma } from "@/lib/idiomas";
import { useRef, useState } from "react";
import { motion } from "motion/react";
import NumberFlow from "@number-flow/react";
import { Check, ShieldCheck, Star } from "lucide-react";
import Button from "@/components/ui/Button";
import { natalAtivo, desconto } from "@/lib/natal";
import { natalPlanos } from "@/lib/natal-planos";
import { PRECOS, precoNormal, reais, valorCobrado, valorNaMoeda, type Ciclo, type PlanoPago } from "@/lib/precos";
import type { Copy, Lang } from "@/lib/landing-copy";
import dynamic from "next/dynamic";

/** A janela de pagamento só baixa quando a pessoa clica em assinar. */
const Checkout = dynamic(() => import("@/components/landing/Checkout"), { ssr: false });

export default function Planos({ t, tc, calc, lang }: { t: Copy["pricing"]; tc: Copy["checkout"]; calc: Copy["calc"]; lang: Lang }) {
  const [ciclo, setCiclo] = useState<Ciclo>("mensal");
  // 2.16.0: planos separados por produto (Aura, Studio, Code, Empresas). A aba "aura" é a de sempre.
  const [produto, setProduto] = useState<"aura" | "studio" | "code" | "empresas">("aura");
  const [aberto, setAberto] = useState<PlanoPago | null>(null);
  const chave = useRef<HTMLButtonElement>(null);
  const locale = idioma(lang).tag;
  // Âncora de preço real (nada de "preço antigo" inventado): quanto custariam as assinaturas separadas da calculadora.
  // Tudo na moeda do idioma (lib/moedas.ts), na menor unidade dela.
  const moeda = moedaDe(lang);
  const separado = Math.round(calc.items.reduce((soma, i) => soma + i.price, 0) * 10 ** CASAS[moeda]);

  const natal = natalAtivo() ? natalPlanos(lang) : null;

  function trocarCiclo(novo: Ciclo) {
    setCiclo(novo);
    if (novo === "anual" && chave.current && !window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      const r = chave.current.getBoundingClientRect();
      void import("canvas-confetti").then(({ default: confetti }) => confetti({
        particleCount: 50,
        spread: 60,
        origin: { x: (r.left + r.width / 2) / window.innerWidth, y: (r.top + r.height / 2) / window.innerHeight },
        colors: ["#c01f35", "#c01f35", "#d23a48", "#e3a93f", "#e3a93f"],
        ticks: 200,
        gravity: 1.2,
        decay: 0.94,
        startVelocity: 30,
        shapes: ["circle"],
      }));
    }
  }

  return (
    <section id="planos" className="scroll-mt-20" aria-labelledby="planos-titulo">
      <div className="mx-auto max-w-content px-5 py-20 sm:py-28">
        <div className="mb-10 space-y-4 text-center">
          <p className="text-sm font-medium text-sky">{t.kicker}</p>
          <h2 id="planos-titulo" className="text-4xl font-semibold tracking-tight sm:text-5xl">
            {destacar(t.title)}
          </h2>
          <p className="mx-auto max-w-xl text-lg text-muted">{t.body}</p>
        </div>

        <div role="tablist" aria-label={t.produtos.rotulo} className="mx-auto mb-6 grid max-w-3xl grid-cols-2 gap-2 sm:grid-cols-4">
          {t.produtos.abas.map((a) => (
            <button
              key={a.id}
              type="button"
              role="tab"
              aria-selected={produto === a.id}
              onClick={() => setProduto(a.id as typeof produto)}
              className={`rounded-2xl border px-3 py-2.5 text-center transition-colors ${produto === a.id ? "border-primary bg-primary/10 text-text shadow-glow" : "border-line bg-surface/60 text-muted hover:text-text"}`}
            >
              <span className="block text-[15px] font-semibold">{a.nome}</span>
              <span className="block text-xs text-muted">{a.sub}</span>
            </button>
          ))}
        </div>

        <div className={`mb-12 justify-center ${produto === "code" ? "hidden" : "flex"}`}>
          <div role="radiogroup" aria-label={t.kicker} className="inline-flex items-center gap-1 rounded-full border border-line bg-surface/60 p-1">
            {(["mensal", "anual"] as Ciclo[]).map((c) => (
              <button
                key={c}
                ref={c === "anual" ? chave : undefined}
                type="button"
                role="radio"
                aria-checked={ciclo === c}
                onClick={() => trocarCiclo(c)}
                className={`rounded-full px-4 py-1.5 text-sm font-medium transition-colors ${ciclo === c ? "bg-primary text-white" : "text-muted hover:text-text"}`}
              >
                {c === "mensal" ? t.monthly : t.yearly}
                {c === "anual" && produto === "aura" && <span className={`ml-2 text-xs ${ciclo === c ? "text-blue-100" : "text-sky"}`}>{t.save}</span>}
              </button>
            ))}
          </div>
        </div>

        {produto === "studio" && <PlanosStudioSo t={t.produtos.studio} ciclo={ciclo} lang={lang} popular={t.popular} porMes={t.perMonth} />}
        {produto === "code" && <PlanosCodeSo t={t.produtos.code} lang={lang} popular={t.popular} />}
        {produto === "empresas" && <PlanosEmpresasSo t={t.produtos.empresas} ciclo={ciclo} lang={lang} porMes={`${t.perMonth} · ${t.perSeat}`} />}
        {produto === "aura" && (
        <ul className="-mx-5 flex snap-x snap-mandatory items-stretch gap-4 overflow-x-auto px-5 pb-6 pt-3 [scrollbar-width:none] md:mx-0 md:grid md:grid-cols-3 md:overflow-visible md:p-0">
          {t.tiers.map((tier, index) => {
            const pago = tier.id !== "free";
            const popular = tier.id === "pro";
            const plano = tier.id as PlanoPago;
            const precoMin = pago ? converter(ciclo === "mensal" ? PRECOS[plano].mensal : PRECOS[plano].anualPorMes, moeda) : 0;
            const preco = valorCheio(precoMin, moeda);
            return (
              <motion.li
                key={tier.id}
                initial={{ y: 40, opacity: 0 }}
                whileInView={{ y: popular ? -12 : 0, opacity: 1 }}
                viewport={{ once: true }}
                transition={{ duration: 1.2, type: "spring", stiffness: 100, damping: 30, delay: 0.15 * index }}
                className={`relative flex w-[84%] shrink-0 snap-center flex-col rounded-2xl p-6 text-left md:w-auto ${popular ? "max-md:order-first" : ""} ${popular ? "natal-neve-cartao border-2 border-primary bg-surface shadow-glow" : "card"}`}
              >
                {popular && (
                  <div className="absolute right-0 top-0 flex items-center gap-1 rounded-bl-xl rounded-tr-xl bg-primary px-2.5 py-1 text-xs font-semibold text-white">
                    <Star className="h-3.5 w-3.5 fill-current" aria-hidden="true" /> {t.popular}
                  </div>
                )}
                <h3 className="text-base font-semibold text-muted">{tier.name}</h3>
                <p className="mt-1 text-sm text-muted">{tier.desc}</p>

                {pago ? (
                  <div className="mt-5 flex flex-wrap items-center gap-2 text-xs">
                    <span className="text-muted">
                      <s className="decoration-[#f87171] decoration-2">{mostrar(separado, lang)}</s> {t.separado}
                    </span>
                    <span className="rounded-full bg-[#16a34a]/15 px-2 py-0.5 font-semibold text-[#166534] dark:text-[#4ade80]">
                      {t.economiza.replace("{valor}", mostrar(separado - precoMin, lang))}
                    </span>
                  </div>
                ) : (
                  <div className="mt-5 h-5" aria-hidden="true" />
                )}
                {natal && pago && (
                  <p className="natal-etiqueta mt-3 w-fit text-xs font-semibold">{natal.selo(desconto(precoNormal(plano, "mensal"), ciclo === "mensal" ? PRECOS[plano].mensal : PRECOS[plano].anualPorMes))}</p>
                )}
                <div className="mt-2 flex flex-wrap items-baseline gap-x-1.5">
                  {pago && (natal || ciclo === "anual") && (
                    <s className="w-full text-lg font-medium text-muted decoration-[#f87171] decoration-2">{dinheiro(natal ? precoNormal(plano, "mensal") : PRECOS[plano].mensal, lang)}</s>
                  )}
                  <span className="text-5xl font-semibold tracking-tight text-text">
                    <NumberFlow value={preco} locales={locale} format={{ style: "currency", currency: moeda, minimumFractionDigits: pago ? CASAS_VISIVEIS[moeda] : 0, maximumFractionDigits: CASAS_VISIVEIS[moeda] }} />
                  </span>
                  <span className="text-sm font-medium text-muted">
                    {t.perMonth}
                    {tier.id === "business" && ` · ${t.perSeat}`}
                  </span>
                </div>
                <p className="mt-1 h-5 text-xs text-muted">
                  {pago && (ciclo === "mensal" ? t.billedMonthly : `${mostrar(valorNaMoeda(plano, "anual", 1, moeda), lang)} ${t.billedYearly}`)}
                </p>

                <ul className="mt-6 flex flex-1 flex-col gap-2.5 text-sm">
                  {tier.items.map((f) => (
                    <li key={f} className="flex items-start gap-2">
                      <Check className="mt-0.5 h-4 w-4 flex-shrink-0 text-sky" aria-hidden="true" />
                      <span>{f}</span>
                    </li>
                  ))}
                </ul>

                <hr className="my-6 border-line" />
                {pago ? (
                  <Button variant={popular ? "primary" : "secondary"} onClick={() => setAberto(plano)} className="w-full">
                    {tier.cta}
                  </Button>
                ) : (
                  <Button variant="secondary" href="/app" className="w-full">
                    {tier.cta}
                  </Button>
                )}
              </motion.li>
            );
          })}
        </ul>
        )}

        <p className="mt-8 flex items-center justify-center gap-2 text-sm text-muted">
          <ShieldCheck size={16} className="text-sky" aria-hidden="true" /> {t.guarantee}
        </p>
        {natal && (
          <p className="mx-auto mt-3 max-w-xl text-center text-xs leading-relaxed text-muted">
            {natal.ate} {natal.renova}
          </p>
        )}
      </div>

      {produto === "aura" && <ComparaPreco itens={calc.items} precoAura={ciclo === "anual" ? PRECOS.pro.anualPorMes : PRECOS.pro.mensal} t={t.compara} nota={calc.note} lang={lang} />}

      {aberto && <Checkout plano={aberto} cicloInicial={ciclo} t={tc} tp={t} calc={calc} lang={lang} onClose={() => setAberto(null)} />}
    </section>
  );
}
