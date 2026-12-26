import { tr } from "@/lib/i18n/frases";
import { Building2, CheckCircle2, Headphones, Landmark, ShoppingBag, XCircle } from "lucide-react";
import { AnimatedGridPattern } from "@/components/ui/magicui/animated-grid-pattern";
import { ShineBorder } from "@/components/ui/magicui/shine-border";
import { destacar } from "@/components/ui/Destaque";
import { Acoes, Trilha, textos, type PropsSegmento } from "./comum";
import { EmpresasFluxo } from "./EmpresasFluxo";

/**
 * Empresas e equipes: tema sala de operações (verde-azulado escuro, turquesa e azul).
 * Componentes só desta página (Magic UI / 21st.dev): AnimatedBeam (equipe → Aura → IAs), AnimatedGridPattern
 * (grade viva no topo) e ShineBorder (brilho na borda dos números).
 */
const TXT = {
  pt: {
    fluxo: {
      equipe: ["Atendimento", "Financeiro", "Marketing", "Diretoria"],
      ias: ["Claude", "GPT", "Gemini"],
      centro: "AURA",
      legenda: "Cada pedido da equipe vai para a IA mais indicada.",
    },
    hoje: "Hoje",
    comAura: "Com a Aura",
    solucoes: [
      "Uma assinatura para a equipe, e a Aura escolhe a IA certa em cada pedido.",
      "Um pagamento em reais, no Pix ou no cartão da empresa.",
      "O Raio-X mostra a IA e o custo de cada resposta, e o gestor acompanha o uso no painel.",
    ],
    setores: ["Atendimento", "Compras", "Diretoria"],
    escolhida: "IA escolhida",
  },
  en: {
    fluxo: {
      equipe: ["Support", "Finance", "Marketing", "Leadership"],
      ias: ["Claude", "GPT", "Gemini"],
      centro: "AURA",
      legenda: "Every request from the team goes to the best-suited AI.",
    },
    hoje: "Today",
    comAura: "With Aura",
    solucoes: [
      "One subscription for the team, and Aura picks the right AI for each request.",
      "One payment in your currency, on the company card.",
      "The X-ray shows the AI and the cost of each answer, and managers see usage in the dashboard.",
    ],
    setores: ["Support", "Purchasing", "Leadership"],
    escolhida: "AI picked",
  },
};

const ICONES_SETOR = [Headphones, ShoppingBag, Landmark];

export default function Empresas({ lang, segmento }: PropsSegmento) {
  const { s } = textos(lang, segmento);
  const t = lang === "pt" ? TXT.pt : tr(lang, TXT.en);

  return (
    <>
      {/* Topo: grade viva + fluxo equipe → Aura → IAs */}
      <section className="relative overflow-hidden bg-[#071510]" aria-labelledby="titulo-segmento">
        <AnimatedGridPattern
          numSquares={36}
          maxOpacity={0.18}
          duration={3}
          className="fill-[#3fae7c]/30 stroke-[#3fae7c]/10 [mask-image:radial-gradient(700px_circle_at_70%_40%,white,transparent)]"
        />
        <div className="relative mx-auto grid max-w-content items-center gap-14 px-5 pb-20 pt-10 sm:pt-16 lg:grid-cols-[1fr_1fr] lg:pb-28">
          <div className="max-w-xl">
            <Trilha lang={lang} segmento={segmento} />
            <span className="mt-5 inline-flex items-center gap-2 rounded-lg bg-[#3fae7c]/10 px-3 py-1 text-xs font-semibold uppercase tracking-[0.14em] text-[#edd3a2] ring-1 ring-[#3fae7c]/40">
              <Building2 size={13} aria-hidden /> {s.hero.badge}
            </span>
            <h1 id="titulo-segmento" className="mt-5 text-[2.6rem] font-semibold leading-[1.05] tracking-tightest sm:text-6xl">
              {s.hero.titulo[0]}
              <br />
              <span className="text-gradient">{s.hero.titulo[1]}</span>
            </h1>
            <p className="mt-6 text-[17px] leading-relaxed text-muted sm:text-lg">{s.hero.sub}</p>
            <Acoes lang={lang} segmento={segmento} cor="text-[#8fd6ae]" />
          </div>
          <EmpresasFluxo t={t.fluxo} />
        </div>
      </section>

      {/* Antes e depois */}
      <section className="max-md:hidden border-t border-white/5 bg-[#091b15]" aria-labelledby="dores-titulo">
        <div className="mx-auto max-w-content px-5 py-20 sm:py-24">
          <h2 id="dores-titulo" className="max-w-2xl text-3xl font-semibold tracking-tight sm:text-4xl">{destacar(s.dores.titulo)}</h2>
          <div className="mt-10 grid gap-4">
            <div className="hidden grid-cols-2 gap-4 px-6 text-xs font-semibold uppercase tracking-[0.18em] md:grid">
              <span className="text-[#fca5a5]">{t.hoje}</span>
              <span className="text-[#8fd6ae]">{t.comAura}</span>
            </div>
            {s.dores.itens.map((d, i) => (
              <div key={d.titulo} className="grid overflow-hidden rounded-2xl border border-white/10 md:grid-cols-2">
                <div className="flex gap-3 bg-[#1a0f12]/60 p-6">
                  <XCircle size={20} className="mt-0.5 shrink-0 text-[#f87171]" aria-hidden />
                  <div>
                    <h3 className="font-semibold">{d.titulo}</h3>
                    <p className="mt-1.5 leading-relaxed text-muted">{d.texto}</p>
                  </div>
                </div>
                <div className="flex gap-3 border-t border-white/10 bg-[#0e291f]/60 p-6 md:border-l md:border-t-0">
                  <CheckCircle2 size={20} className="mt-0.5 shrink-0 text-[#3fae7c]" aria-hidden />
                  <p className="leading-relaxed text-white/90">{t.solucoes[i]}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Um dia na empresa: pedidos por setor */}
      <section className="border-t border-white/5 bg-[#071510]" aria-labelledby="casos-titulo">
        <div className="mx-auto max-w-content px-5 py-20 sm:py-24">
          <h2 id="casos-titulo" className="text-3xl font-semibold tracking-tight sm:text-4xl">{destacar(s.casos.titulo)}</h2>
          <p className="mt-4 max-w-2xl text-lg text-muted">{s.casos.sub}</p>
          <ol className="mt-10 grid gap-4 md:grid-cols-3">
            {s.casos.itens.map((c, i) => {
              const Icone = ICONES_SETOR[i % 3];
              return (
                <li key={c.pedido} className="flex flex-col rounded-2xl border border-white/10 bg-[#0c1e18] p-5">
                  <p className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.16em] text-[#8fd6ae]">
                    <Icone size={14} aria-hidden /> {t.setores[i % 3]}
                  </p>
                  <p className="mt-4 flex-1 text-[15px] leading-relaxed text-white">“{c.pedido}”</p>
                  <div className="mt-5 rounded-xl bg-black/25 p-3 text-sm">
                    <p className="text-white/75">
                      {t.escolhida}: <span className="font-semibold text-[#edd3a2]">{c.ia}</span> · {c.motivo}
                    </p>
                    <p className="mt-1.5 text-white/90">{c.resultado}</p>
                  </div>
                </li>
              );
            })}
          </ol>
        </div>
      </section>

      {/* Números com brilho na borda */}
      <section className="max-md:hidden border-t border-white/5 bg-[#091b15]" aria-label={lang === "pt" ? "Em números" : tr(lang, "In numbers")}>
        <dl className="mx-auto grid max-w-content gap-5 px-5 py-16 sm:grid-cols-3">
          {s.provas.map((p, i) => (
            <div key={p.rotulo} className="relative overflow-hidden rounded-2xl bg-[#0c1e18] p-7">
              <ShineBorder shineColor={["#3fae7c", "#e3a93f", "#a7f3d0"]} duration={10 + i * 2} borderWidth={1.5} />
              <dt className="sr-only">{p.rotulo}</dt>
              <dd className="text-4xl font-bold tracking-tight text-[#f6ead1]">{p.valor}</dd>
              <dd className="mt-2 text-sm text-white/80">{p.rotulo}</dd>
            </div>
          ))}
        </dl>
      </section>
    </>
  );
}
