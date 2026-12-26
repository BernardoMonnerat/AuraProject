import { tr } from "@/lib/i18n/frases";
import { BookOpenCheck, CalendarDays, GraduationCap } from "lucide-react";
import { SparklesText } from "@/components/ui/magicui/sparkles-text";
import { destacar } from "@/components/ui/Destaque";
import { Acoes, FotoIlustrativa, Trilha, textos, type PropsSegmento } from "./comum";
import { EstudantesPainel } from "./EstudantesPainel";

/**
 * Estudantes e concurseiros: tema caderno à noite (roxo profundo, âmbar de luminária, linhas de caderno).
 * Componentes só desta página (Magic UI / 21st.dev): SparklesText (título com brilhos), AnimatedList (avisos da
 * semana chegando) e AnimatedCircularProgressBar (anel do plano de estudos).
 */
const TXT = {
  pt: {
    painel: {
      titulo: "Plano da semana",
      meta: "Matemática, Redação e Biologia",
      exemplo: "Exemplo ilustrativo",
      avisos: [
        { icone: "✍️", titulo: "Redação corrigida", texto: "Nota por competência e o que mudar no 2º parágrafo.", cor: "#f5b14c" },
        { icone: "⚖️", titulo: "Duas IAs discordaram", texto: "Na questão 14 as respostas não batem. Confira no livro.", cor: "#f87171" },
        { icone: "🧮", titulo: "Juros compostos explicados", texto: "Passo a passo, com uma conta resolvida.", cor: "#8b5cf6" },
        { icone: "🗂️", titulo: "20 flashcards de Biologia", texto: "Feitos a partir do seu resumo de Citologia.", cor: "#22d3ee" },
        { icone: "📅", titulo: "Cronograma do edital", texto: "8 semanas, organizado por matéria e peso.", cor: "#34d399" },
      ],
    },
    pegadinha: "Pegadinha",
    semana: ["Segunda", "Quarta", "Sexta"],
    fotoAlt: "Mesa de estudos à noite com cadernos, canetas marca-texto, notebook, luminária e uma xícara de chá",
    escolhida: "IA escolhida",
    resultado: "Resultado",
  },
  en: {
    painel: {
      titulo: "This week's plan",
      meta: "Math, Essay and Biology",
      exemplo: "Illustrative example",
      avisos: [
        { icone: "✍️", titulo: "Essay graded", texto: "Score per criterion and what to change in paragraph 2.", cor: "#f5b14c" },
        { icone: "⚖️", titulo: "Two AIs disagreed", texto: "Answers for question 14 don't match. Check the book.", cor: "#f87171" },
        { icone: "🧮", titulo: "Compound interest explained", texto: "Step by step, with a worked example.", cor: "#8b5cf6" },
        { icone: "🗂️", titulo: "20 Biology flashcards", texto: "Made from your Cell Biology summary.", cor: "#22d3ee" },
        { icone: "📅", titulo: "Exam study schedule", texto: "8 weeks, organized by subject and weight.", cor: "#34d399" },
      ],
    },
    pegadinha: "Trap",
    semana: ["Monday", "Wednesday", "Friday"],
    fotoAlt: "Study desk at night with notebooks, highlighters, a laptop, a lamp and a cup of tea",
    escolhida: "AI picked",
    resultado: "Result",
  },
};

/** Linhas de caderno como fundo. */
const PAUTA = "bg-[repeating-linear-gradient(to_bottom,transparent_0,transparent_31px,rgba(139,92,246,0.14)_31px,rgba(139,92,246,0.14)_32px)]";

export default function Estudantes({ lang, segmento }: PropsSegmento) {
  const { s } = textos(lang, segmento);
  const t = lang === "pt" ? TXT.pt : tr(lang, TXT.en);
  const giros = ["-rotate-2", "rotate-1", "-rotate-1"];
  const cores = ["bg-[#fde68a]", "bg-[#fbcfe8]", "bg-[#c7d2fe]"];

  return (
    <>
      {/* Topo: título com brilhos + painel da semana */}
      <section className="relative overflow-hidden bg-[#120c22]" aria-labelledby="titulo-segmento">
        <div aria-hidden className="pointer-events-none absolute -right-32 -top-32 size-[520px] rounded-full bg-[#f5b14c]/15 blur-[130px]" />
        <div aria-hidden className="pointer-events-none absolute -left-40 bottom-0 size-[480px] rounded-full bg-[#8b5cf6]/25 blur-[130px]" />
        <div className="relative mx-auto grid max-w-content items-center gap-14 px-5 pb-20 pt-10 sm:pt-16 lg:grid-cols-[1.1fr_0.9fr] lg:pb-28">
          <div className="max-w-xl">
            <Trilha lang={lang} segmento={segmento} />
            <span className="mt-5 inline-flex items-center gap-2 rounded-full bg-[#f5b14c]/15 px-3 py-1 text-xs font-medium text-[#fde7c2] ring-1 ring-[#f5b14c]/40">
              <GraduationCap size={14} aria-hidden /> {s.hero.badge}
            </span>
            <h1 id="titulo-segmento" className="mt-5 text-[2.6rem] font-semibold leading-[1.05] tracking-tightest sm:text-6xl">
              {s.hero.titulo[0]}
              <br />
              <SparklesText colors={{ first: "#f5b14c", second: "#a78bfa" }} sparklesCount={12} className="text-[#fde7c2]">
                {s.hero.titulo[1]}
              </SparklesText>
            </h1>
            <p className="mt-6 text-[17px] leading-relaxed text-muted sm:text-lg">{s.hero.sub}</p>
            <Acoes lang={lang} segmento={segmento} cor="text-[#f5b14c]" />
          </div>
          <EstudantesPainel t={t.painel} />
        </div>
      </section>

      {/* Pegadinhas em post-its */}
      <section className={`max-md:hidden border-t border-white/5 bg-[#0f0a1c] ${PAUTA}`} aria-labelledby="dores-titulo">
        <div className="mx-auto max-w-content px-5 py-20 sm:py-24">
          <h2 id="dores-titulo" className="max-w-2xl text-3xl font-semibold tracking-tight sm:text-4xl">{destacar(s.dores.titulo)}</h2>
          <ul className="mt-12 grid gap-8 md:grid-cols-3">
            {s.dores.itens.map((d, i) => (
              <li key={d.titulo} className={`relative rounded-sm p-6 pt-8 text-[#1f1633] shadow-[0_18px_40px_-18px_rgba(0,0,0,0.7)] transition-transform duration-300 hover:rotate-0 hover:scale-[1.02] ${cores[i % 3]} ${giros[i % 3]}`}>
                <span aria-hidden className="absolute -top-3 left-1/2 h-6 w-20 -translate-x-1/2 rotate-2 bg-white/50 backdrop-blur-sm" />
                <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-[#1f1633]/80">{`${t.pegadinha} ${i + 1}`}</p>
                <h3 className="mt-2 text-xl font-bold leading-tight">{d.titulo}</h3>
                <p className="mt-3 leading-relaxed text-[#1f1633]/80">{d.texto}</p>
              </li>
            ))}
          </ul>
        </div>
      </section>

      {/* Uma semana de estudos: agenda + foto */}
      <section className="border-t border-white/5 bg-[#120c22]" aria-labelledby="casos-titulo">
        <div className="mx-auto grid max-w-content gap-12 px-5 py-20 sm:py-24 lg:grid-cols-[0.95fr_1.05fr]">
          <div>
            <h2 id="casos-titulo" className="text-3xl font-semibold tracking-tight sm:text-4xl">{destacar(s.casos.titulo)}</h2>
            <p className="mt-4 text-lg text-muted">{s.casos.sub}</p>
            <FotoIlustrativa src="/segmentos/estudantes.jpg" alt={t.fotoAlt} lang={lang} className="mt-8 aspect-[4/3] rounded-3xl ring-1 ring-[#f5b14c]/25" />
          </div>
          <ol className="grid content-center gap-5">
            {s.casos.itens.map((c, i) => (
              <li key={c.pedido} className={`overflow-hidden rounded-2xl border border-white/10 bg-[#1a1230] ${PAUTA}`}>
                <p className="flex items-center gap-2 border-b border-[#f87171]/40 bg-[#f5b14c]/10 px-5 py-2 text-xs font-semibold uppercase tracking-[0.16em] text-[#fde7c2]">
                  <CalendarDays size={14} aria-hidden /> {t.semana[i % 3]}
                </p>
                <div className="px-5 py-4">
                  <p className="text-[15px] leading-8 text-white">“{c.pedido}”</p>
                  <p className="mt-1 text-sm leading-8 text-white/75">
                    <span className="font-semibold text-[#c4b5fd]">{t.escolhida}: {c.ia}</span> · {c.motivo}
                  </p>
                  <p className="flex items-start gap-2 text-sm leading-8 text-[#fde7c2]">
                    <BookOpenCheck size={15} className="mt-2 shrink-0" aria-hidden /> {c.resultado}
                  </p>
                </div>
              </li>
            ))}
          </ol>
        </div>
      </section>

      {/* Provas em fichas com carimbo */}
      <section className="max-md:hidden border-t border-white/5 bg-[#0f0a1c]" aria-label={lang === "pt" ? "Em números" : tr(lang, "In numbers")}>
        <dl className="mx-auto grid max-w-content gap-5 px-5 py-16 sm:grid-cols-3">
          {s.provas.map((p) => (
            <div key={p.rotulo} className="relative overflow-hidden rounded-2xl border border-dashed border-[#f5b14c]/40 bg-[#1a1230] p-6 text-center">
              <dt className="sr-only">{p.rotulo}</dt>
              <dd className={`mx-auto grid size-28 rotate-[-8deg] place-items-center rounded-full border-4 border-double border-[#f5b14c] px-2 text-center font-black leading-none text-[#f5b14c] ${p.valor.length > 8 ? "text-base" : p.valor.length > 6 ? "text-lg" : "text-2xl"}`}>
                {p.valor}
              </dd>
              <dd className="mt-4 text-sm text-white/75">{p.rotulo}</dd>
            </div>
          ))}
        </dl>
      </section>
    </>
  );
}
