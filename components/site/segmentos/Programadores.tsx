import { tr } from "@/lib/i18n/frases";
import { GitCommitHorizontal, TerminalSquare, TriangleAlert } from "lucide-react";
import { RetroGrid } from "@/components/ui/magicui/retro-grid";
import { HyperText } from "@/components/ui/magicui/hyper-text";
import { destacar } from "@/components/ui/Destaque";
import { Acoes, FotoIlustrativa, Trilha, textos, type PropsSegmento } from "./comum";
import { ProgramadoresTerminal } from "./ProgramadoresTerminal";

/**
 * Programadores: tema terminal (preto esverdeado, verde e ciano, letra mono).
 * Componentes só desta página (Magic UI / 21st.dev): Terminal (pedido passando pela Aura), RetroGrid (chão em
 * perspectiva do topo) e HyperText (letras embaralhando nos títulos).
 */
const TXT = {
  pt: {
    terminal: {
      comando: "aura \"refatore o CarrinhoDeCompras para separar dados e tela\"",
      lendo: "lendo CarrinhoDeCompras.tsx (214 linhas)…",
      escolhida: "IA escolhida: Claude",
      motivo: "motivo: forte em código, explica cada mudança",
      raiox: "Raio-X: 9,2 s · custo baixo · 1 de 3 opções",
      diff: [
        { sinal: "-" as const, texto: "const [itens, setItens] = useState([]) // e mais 40 linhas" },
        { sinal: "+" as const, texto: "const { itens, total } = useCarrinho()" },
        { sinal: "+" as const, texto: "export function useCarrinho() { … }" },
      ],
      fim: "✔ pronto: hook novo + componente limpo",
    },
    avisos: "avisos do dia a dia",
    log: "git log --oneline · uma tarde",
    fotoAlt: "Mesa de programação à noite com monitor de código, teclado mecânico e caneca",
    escolhida: "IA",
    config: "aura.config.ts",
  },
  en: {
    terminal: {
      comando: "aura \"refactor ShoppingCart to split data from the UI\"",
      lendo: "reading ShoppingCart.tsx (214 lines)…",
      escolhida: "AI picked: Claude",
      motivo: "reason: strong at code, explains every change",
      raiox: "X-ray: 9.2 s · low cost · 1 of 3 options",
      diff: [
        { sinal: "-" as const, texto: "const [items, setItems] = useState([]) // plus 40 more lines" },
        { sinal: "+" as const, texto: "const { items, total } = useCart()" },
        { sinal: "+" as const, texto: "export function useCart() { … }" },
      ],
      fim: "✔ done: new hook + clean component",
    },
    avisos: "everyday warnings",
    log: "git log --oneline · one afternoon",
    fotoAlt: "Programming desk at night with a code monitor, mechanical keyboard and mug",
    escolhida: "AI",
    config: "aura.config.ts",
  },
};

const HASHES = ["a3f9c21", "7be04d8", "e12c6f0"];
const HORAS = ["14:02", "15:37", "16:50"];

export default function Programadores({ lang, segmento }: PropsSegmento) {
  const { s } = textos(lang, segmento);
  const t = lang === "pt" ? TXT.pt : tr(lang, TXT.en);

  return (
    <>
      {/* Topo: chão retrô + terminal */}
      <section className="relative overflow-hidden bg-[#030b08]" aria-labelledby="titulo-segmento">
        <RetroGrid className="opacity-70" corFundo="from-[#030b08]" lightLineColor="#22c55e" darkLineColor="#22c55e" opacity={0.35} angle={70} />
        <div aria-hidden className="pointer-events-none absolute left-1/2 top-0 h-72 w-[60rem] -translate-x-1/2 rounded-full bg-[#22d3ee]/10 blur-[120px]" />
        <div className="relative mx-auto grid max-w-content items-center gap-12 px-5 pb-24 pt-10 sm:pt-16 lg:grid-cols-[1fr_1.05fr] lg:pb-32">
          <div className="max-w-xl">
            <Trilha lang={lang} segmento={segmento} />
            <span className="mt-5 inline-flex items-center gap-2 rounded-md border border-[#4ade80]/40 bg-[#4ade80]/10 px-2.5 py-1 font-mono text-xs text-[#86efac]">
              <TerminalSquare size={13} aria-hidden /> {`> ${s.hero.badge}`}
            </span>
            <h1 id="titulo-segmento" className="mt-5 text-[2.6rem] font-semibold leading-[1.04] tracking-tightest sm:text-6xl">
              {s.hero.titulo[0]}
              <br />
              <span className="font-mono text-[0.86em] text-[#4ade80]">
                <HyperText as="span" startOnView duration={900} className="inline">{s.hero.titulo[1]}</HyperText>
                <span aria-hidden className="ml-1 hidden h-[0.9em] sm:inline-block w-[0.5em] translate-y-[0.1em] animate-pulse bg-[#4ade80]" />
              </span>
            </h1>
            <p className="mt-6 text-[17px] leading-relaxed text-muted sm:text-lg">{s.hero.sub}</p>
            <Acoes lang={lang} segmento={segmento} cor="text-[#4ade80]" />
          </div>
          <div className="min-w-0"><ProgramadoresTerminal t={t.terminal} /></div>
        </div>
      </section>

      {/* Dores como avisos de compilação */}
      <section className="max-md:hidden border-t border-[#4ade80]/10 bg-[#04100b]" aria-labelledby="dores-titulo">
        <div className="mx-auto max-w-content px-5 py-20 sm:py-24">
          <p className="font-mono text-xs text-[#4ade80]/80">{`// ${t.avisos}`}</p>
          <h2 id="dores-titulo" className="mt-2 text-3xl font-semibold tracking-tight sm:text-4xl">{destacar(s.dores.titulo)}</h2>
          <div className="mt-10 overflow-hidden rounded-xl border border-white/10 bg-black/40 font-mono text-sm">
            {s.dores.itens.map((d, i) => (
              <div key={d.titulo} className="grid gap-1 border-b border-white/5 px-5 py-5 last:border-0 sm:grid-cols-[auto_1fr] sm:gap-5">
                <span className="flex items-center gap-2 text-[#fbbf24]">
                  <TriangleAlert size={15} aria-hidden /> {`warn[${String(i + 1).padStart(2, "0")}]`}
                </span>
                <div>
                  <p className="font-semibold text-[#e5ffe9]">{d.titulo}</p>
                  <p className="mt-1 font-sans text-[15px] leading-relaxed text-muted">{d.texto}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Uma tarde de código: git log + foto */}
      <section className="border-t border-[#4ade80]/10 bg-[#030b08]" aria-labelledby="casos-titulo">
        <div className="mx-auto grid max-w-content gap-12 px-5 py-20 sm:py-24 lg:grid-cols-[1.15fr_0.85fr]">
          <div>
            <h2 id="casos-titulo" className="text-3xl font-semibold tracking-tight sm:text-4xl">
              <HyperText as="span" startOnView duration={700} className="inline">{s.casos.titulo}</HyperText>
            </h2>
            <p className="mt-4 text-lg text-muted">{s.casos.sub}</p>
            <p className="mt-8 font-mono text-xs text-white/75">{`$ ${t.log}`}</p>
            <ol className="mt-3 grid gap-4">
              {s.casos.itens.map((c, i) => (
                <li key={c.pedido} className="rounded-xl border border-white/10 bg-white/[0.02] p-5">
                  <p className="flex flex-wrap items-center gap-x-3 gap-y-1 font-mono text-xs">
                    <GitCommitHorizontal size={15} className="text-[#22d3ee]" aria-hidden />
                    <span className="text-[#fbbf24]">{HASHES[i % HASHES.length]}</span>
                    <span className="text-white/75">{HORAS[i % HORAS.length]}</span>
                    <span className="rounded bg-[#4ade80]/15 px-1.5 py-0.5 text-[#86efac]">{`${t.escolhida}: ${c.ia}`}</span>
                    <span className="text-white/75">{c.motivo}</span>
                  </p>
                  <p className="mt-3 text-[15px] text-[#e5ffe9]">“{c.pedido}”</p>
                  <p className="mt-2 font-mono text-[13px] text-[#4ade80]">{`→ ${c.resultado}`}</p>
                </li>
              ))}
            </ol>
          </div>
          <div className="lg:pt-20">
            <FotoIlustrativa src="/segmentos/programadores.jpg" alt={t.fotoAlt} lang={lang} className="aspect-[3/4] rounded-2xl border border-[#4ade80]/20 shadow-[0_0_60px_-20px_rgba(34,211,238,0.5)]" />
          </div>
        </div>
      </section>

      {/* Provas como arquivo de configuração */}
      <section className="max-md:hidden border-t border-[#4ade80]/10 bg-[#04100b]" aria-label={lang === "pt" ? "Em números" : tr(lang, "In numbers")}>
        <div className="mx-auto max-w-content px-5 py-16">
          <div className="mx-auto max-w-3xl overflow-hidden rounded-xl border border-white/10 bg-black/50 font-mono text-sm">
            <p className="border-b border-white/10 px-4 py-2 text-xs text-white/75">{t.config}</p>
            <div className="p-5 leading-8">
              <span className="text-[#c084fc]">export const</span> <span className="text-[#e5ffe9]">aura</span> <span className="text-white/75">= {"{"}</span>
              <dl>
                {s.provas.map((p) => (
                  <div key={p.rotulo} className="flex flex-wrap gap-x-3 pl-6">
                    <dt className="order-2 text-white/75">{`// ${p.rotulo}`}</dt>
                    <dd className="order-1 text-[#4ade80]">{`"${p.valor}",`}</dd>
                  </div>
                ))}
              </dl>
              <span className="text-white/75">{"}"}</span>
            </div>
          </div>
        </div>
      </section>
    </>
  );
}
