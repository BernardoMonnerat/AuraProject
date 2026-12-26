import { tr } from "@/lib/i18n/frases";
import { Clock3, FileSearch, Gavel, Scale, ScrollText } from "lucide-react";
import ContratoEmRevisao from "./AdvogadosContrato";
import { NumberTicker } from "@/components/ui/magicui/number-ticker";
import { destacar } from "@/components/ui/Destaque";
import { Acoes, FotoIlustrativa, Trilha, textos, type PropsSegmento } from "./comum";

/**
 * Advogados: tema de escritório (papel, azul-marinho e dourado).
 * Componentes só desta página (Magic UI / 21st.dev): Highlighter (marca as cláusulas do contrato), BorderBeam (feixe
 * em volta do contrato em revisão) e NumberTicker (números das provas).
 */
export const TXT = {
  pt: {
    contrato: "CONTRATO DE PRESTAÇÃO DE SERVIÇOS",
    revisando: "Em revisão por 3 IAs",
    clausulas: [
      { n: "Cláusula 4ª", antes: "O CONTRATANTE pagará ", marca: "multa de 30% sobre o valor total", depois: " em caso de rescisão antecipada.", acao: "highlight" as const },
      { n: "Cláusula 7ª", antes: "Este contrato será ", marca: "renovado automaticamente por 12 meses", depois: ", salvo aviso com 90 dias de antecedência.", acao: "underline" as const },
      { n: "Cláusula 9ª", antes: "Os valores serão reajustados ", marca: "anualmente, por índice a definir", depois: " pela CONTRATADA.", acao: "box" as const },
    ],
    divergencia: "2 de 3 IAs veem risco na cláusula 7ª. Olhe com cuidado.",
    fotoAlt: "Mesa de escritório de advocacia com contrato marcado, caneta e balança da justiça",
    agenda: "Um dia de escritório com a Aura",
    horas: ["09h", "11h30", "16h"],
    escolheu: "IA escolhida",
    provasTitulo: "O que muda no seu escritório",
  },
  en: {
    contrato: "SERVICES AGREEMENT",
    revisando: "Being reviewed by 3 AIs",
    clausulas: [
      { n: "Clause 4", antes: "The CLIENT shall pay ", marca: "a 30% fee on the total amount", depois: " in case of early termination.", acao: "highlight" as const },
      { n: "Clause 7", antes: "This agreement shall be ", marca: "automatically renewed for 12 months", depois: " unless notice is given 90 days in advance.", acao: "underline" as const },
      { n: "Clause 9", antes: "Prices shall be adjusted ", marca: "yearly, by an index to be defined", depois: " by the PROVIDER.", acao: "box" as const },
    ],
    divergencia: "2 of 3 AIs see risk in clause 7. Look at it carefully.",
    fotoAlt: "Law office desk with a marked contract, a pen and the scales of justice",
    agenda: "A day at the office with Aura",
    horas: ["9am", "11:30am", "4pm"],
    escolheu: "AI chosen",
    provasTitulo: "What changes in your office",
  },
};

export default function Advogados({ lang, segmento }: PropsSegmento) {
  const { s } = textos(lang, segmento);
  const t = lang === "pt" ? TXT.pt : tr(lang, TXT.en);
  const icones = [Scale, ScrollText, Gavel];

  return (
    <>
      {/* Promessa: contrato sendo revisado */}
      <section className="relative overflow-hidden bg-[#070e1c]" aria-labelledby="titulo-segmento">
        <div aria-hidden className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_top_right,rgba(217,179,108,0.14),transparent_55%),radial-gradient(ellipse_at_bottom_left,rgba(56,120,220,0.18),transparent_60%)]" />
        <div className="relative mx-auto grid max-w-content items-center gap-14 px-5 pb-20 pt-10 sm:pt-16 lg:grid-cols-[1fr_0.95fr] lg:pb-28">
          <div className="max-w-xl">
            <Trilha lang={lang} segmento={segmento} />
            <span className="mt-5 inline-flex items-center gap-2 rounded-full border border-[#d9b36c]/40 bg-[#d9b36c]/10 px-3 py-1 text-xs font-medium text-[#f0dcb0]">
              <Scale size={13} aria-hidden /> {s.hero.badge}
            </span>
            <h1 id="titulo-segmento" className="mt-5 text-[2.6rem] font-semibold leading-[1.04] tracking-tightest sm:text-6xl">
              {s.hero.titulo[0]}
              <br />
              <span className="text-gradient">{s.hero.titulo[1]}</span>
            </h1>
            <p className="mt-6 text-[17px] leading-relaxed text-muted sm:text-lg">{s.hero.sub}</p>
            <Acoes lang={lang} segmento={segmento} cor="text-[#d9b36c]" />
          </div>
          <ContratoEmRevisao t={{ contrato: t.contrato, revisando: t.revisando, clausulas: t.clausulas, divergencia: t.divergencia }} />
        </div>
      </section>

      {/* Dor: foto + "autos" com as três travas */}
      <section className="max-md:hidden border-t border-[#d9b36c]/15 bg-[#0a1324]" aria-labelledby="dores-titulo">
        <div className="mx-auto grid max-w-content items-center gap-12 px-5 py-20 sm:py-24 lg:grid-cols-2">
          <FotoIlustrativa src="/segmentos/advogados.jpg" alt={t.fotoAlt} lang={lang} className="aspect-[4/3] rounded-3xl border border-[#d9b36c]/20 shadow-2xl" />
          <div>
            <h2 id="dores-titulo" className="text-3xl font-semibold tracking-tight sm:text-4xl">{destacar(s.dores.titulo)}</h2>
            <ol className="mt-8 grid gap-3">
              {s.dores.itens.map((d, i) => {
                const Icone = icones[i] ?? Scale;
                return (
                  <li key={d.titulo} className="group relative rounded-2xl border border-white/10 bg-white/[0.03] p-5 pl-16 transition-colors hover:border-[#d9b36c]/40">
                    <span className="absolute left-5 top-5 grid size-8 place-items-center rounded-lg bg-[#d9b36c]/15 text-[#e8c98a]"><Icone size={16} aria-hidden /></span>
                    <span className="absolute right-5 top-5 font-mono text-[10px] text-muted">FLS. {String(i + 1).padStart(2, "0")}</span>
                    <h3 className="font-semibold">{d.titulo}</h3>
                    <p className="mt-1 text-sm leading-relaxed text-muted">{d.texto}</p>
                  </li>
                );
              })}
            </ol>
          </div>
        </div>
      </section>

      {/* Como resolve: agenda de um dia de escritório */}
      <section className="border-t border-white/5 bg-[#070e1c]" aria-labelledby="casos-titulo">
        <div className="mx-auto max-w-content px-5 py-20 sm:py-24">
          <div className="max-w-2xl">
            <p className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.2em] text-[#d9b36c]"><Clock3 size={14} aria-hidden /> {t.agenda}</p>
            <h2 id="casos-titulo" className="mt-3 text-3xl font-semibold tracking-tight sm:text-4xl">{destacar(s.casos.titulo)}</h2>
            <p className="mt-4 text-lg text-muted">{s.casos.sub}</p>
          </div>
          <ol className="relative mt-12 border-l border-[#d9b36c]/25 pl-8 sm:ml-16">
            {s.casos.itens.map((c, i) => (
              <li key={c.pedido} className="relative pb-10 last:pb-0">
                <span className="absolute -left-[41px] top-1 grid size-5 place-items-center rounded-full border border-[#d9b36c]/60 bg-[#070e1c]">
                  <span className="size-2 rounded-full bg-[#d9b36c]" />
                </span>
                <span className="absolute -left-[118px] top-0.5 hidden w-16 text-right font-mono text-sm text-[#e8c98a] sm:block">{t.horas[i]}</span>
                <div className="grid gap-4 rounded-2xl border border-white/10 bg-white/[0.03] p-6 md:grid-cols-[1.3fr_1fr]">
                  <div>
                    <p className="font-mono text-xs text-[#e8c98a] sm:hidden">{t.horas[i]}</p>
                    <p className="flex items-start gap-2 text-[15px] leading-relaxed"><FileSearch className="mt-1 size-4 shrink-0 text-muted" aria-hidden />“{c.pedido}”</p>
                  </div>
                  <div className="border-t border-white/10 pt-4 text-sm md:border-l md:border-t-0 md:pl-5 md:pt-0">
                    <p className="text-muted">
                      {t.escolheu}: <strong className="text-[#f0dcb0]">{c.ia}</strong> · {c.motivo}
                    </p>
                    <p className="mt-2 font-medium">{c.resultado}</p>
                  </div>
                </div>
              </li>
            ))}
          </ol>
          {s.cuidado && (
            <p className="mt-10 max-w-3xl rounded-2xl border border-dashed border-[#d9b36c]/40 bg-[#d9b36c]/5 p-4 text-sm leading-relaxed text-muted">{s.cuidado}</p>
          )}
        </div>
      </section>

      {/* Provas com contadores */}
      <section className="max-md:hidden border-t border-white/5 bg-[#0a1324]" aria-label={t.provasTitulo}>
        <dl className="mx-auto grid max-w-content gap-6 px-5 py-16 sm:grid-cols-3">
          {s.provas.map((p) => {
            const numero = Number.parseInt(p.valor, 10);
            const resto = p.valor.replace(/^\d+/, "");
            return (
              <div key={p.rotulo} className="rounded-2xl border border-[#d9b36c]/15 p-6 text-center">
                <dt className="sr-only">{p.rotulo}</dt>
                <dd className="text-5xl font-semibold tracking-tight text-[#f0dcb0]">
                  {Number.isFinite(numero) ? <NumberTicker value={numero} className="text-[#f0dcb0]" /> : p.valor}
                  {Number.isFinite(numero) && resto}
                </dd>
                <dd className="mx-auto mt-2 max-w-[16rem] text-sm text-muted">{p.rotulo}</dd>
              </div>
            );
          })}
        </dl>
      </section>
    </>
  );
}
