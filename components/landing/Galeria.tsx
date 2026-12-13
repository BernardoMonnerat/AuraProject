"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import type { Lang } from "@/lib/landing-copy";

/**
 * "Por dentro da Aura": as artes do designer do Guilherme (public/posts) contando uma história, não uma vitrine.
 * 1) Passo a passo em formato de stories: a arte troca sozinha, com barrinhas de progresso, e cada passo tem
 *    um texto curto que diz o que a Aura faz de verdade naquele momento.
 * 2) Antes e depois: "Sem a Aura" (uma IA para cada tarefa) x "Com a Aura" (uma IA, múltiplas mentes).
 * Artes com texto em inglês (post-2327 e post-2328) só aparecem na versão em inglês.
 */

type Passo = { arte: string; titulo: string; texto: string };

const PASSOS: Record<Lang, Passo[]> = {
  pt: [
    { arte: "post-2322", titulo: "Entende a sua tarefa", texto: "Lê o pedido e percebe o que ele exige: texto, código, contas, pesquisa ou um documento longo." },
    { arte: "post-2323", titulo: "Analisa as IAs disponíveis", texto: "GPT, Claude, Gemini, Grok, Llama e Mistral. Cada uma é melhor em um tipo de trabalho." },
    { arte: "post-2324", titulo: "Escolhe a mais adequada", texto: "A que tem mais chance de acertar aquele pedido, pelo menor custo." },
    { arte: "post-2325", titulo: "Devolve a resposta para você", texto: "Dentro da Aura, com o Raio-X: qual IA respondeu, por que foi escolhida e quanto tempo levou." },
    { arte: "post-2326", titulo: "Você só pergunta", texto: "Não precisa saber qual IA usar. E, se quiser, escolhe uma na mão a qualquer momento." },
  ],
  en: [
    { arte: "post-2322", titulo: "Understands your task", texto: "Reads the request and works out what it needs: writing, code, math, research or a long document." },
    { arte: "post-2323", titulo: "Reviews the available AIs", texto: "GPT, Claude, Gemini, Grok, Llama and Mistral. Each one is best at a different kind of work." },
    { arte: "post-2327", titulo: "Picks the best fit", texto: "The one most likely to get that request right, at the lowest cost." },
    { arte: "post-2325", titulo: "Brings the answer back to you", texto: "Inside Aura, with X-ray: which AI answered, why it was chosen and how long it took." },
    { arte: "post-2326", titulo: "You just ask", texto: "No need to know which AI to use. And you can still pick one yourself whenever you want." },
  ],
};

const TEXTO = {
  pt: {
    rotulo: "Por dentro da Aura",
    titulo: "O que acontece entre a sua pergunta e a resposta",
    sub: "Em poucos segundos, a Aura faz por você o trabalho de escolher a IA certa.",
    passo: "Passo",
    antesRotulo: "Sem a Aura",
    antesTitulo: "Uma IA para cada tarefa. E você no meio.",
    antesTexto: "Uma assinatura para cada uma, várias abas abertas e, no fim, a dúvida de qual resposta usar.",
    antesArtes: ["post-2342", "post-2343", "post-2344"],
    antesAlt: ["GPT para uma tarefa", "Claude para outra", "Gemini para outra"],
    depoisRotulo: "Com a Aura",
    depoisTitulo: "Uma IA. Múltiplas mentes.",
    depoisTexto: "Uma conversa e uma assinatura em reais. A Aura escolhe a mente certa e, quando você quiser, compara as respostas lado a lado.",
    depoisArte: "post-2347",
    depoisAlt: "Uma IA. Múltiplas mentes: GPT, Claude, Gemini, Grok, Llama e Mistral ligados à Aura",
    cta: "Pergunte uma vez",
  },
  en: {
    rotulo: "Inside Aura",
    titulo: "What happens between your question and the answer",
    sub: "In a few seconds, Aura does the work of picking the right AI for you.",
    passo: "Step",
    antesRotulo: "Without Aura",
    antesTitulo: "One AI per task. And you stuck in the middle.",
    antesTexto: "A subscription for each one, a pile of open tabs and, in the end, the doubt about which answer to trust.",
    antesArtes: ["post-2342", "post-2343", "post-2344"],
    antesAlt: ["GPT for one task", "Claude for another", "Gemini for another"],
    depoisRotulo: "With Aura",
    depoisTitulo: "One AI. Multiple minds.",
    depoisTexto: "One conversation, one subscription. Aura picks the right mind and, whenever you want, compares the answers side by side.",
    depoisArte: "post-2328",
    depoisAlt: "The right mind for the right task",
    cta: "Ask once",
  },
};

const DURACAO = 6000;

function Stories({ lang }: { lang: Lang }) {
  const passos = PASSOS[lang];
  const t = TEXTO[lang];
  const [atual, setAtual] = useState(0);
  const [pausado, setPausado] = useState(false);
  const [semMovimento, setSemMovimento] = useState(false);

  useEffect(() => {
    setSemMovimento(window.matchMedia("(prefers-reduced-motion: reduce)").matches);
  }, []);

  const andando = !pausado && !semMovimento;

  return (
    <div className="mt-14 grid items-center gap-10 lg:grid-cols-[minmax(0,440px)_1fr] lg:gap-16">
      {/* A arte, em formato de stories */}
      <div
        className="relative mx-auto w-full max-w-[440px]"
        onMouseEnter={() => setPausado(true)}
        onMouseLeave={() => setPausado(false)}
      >
        <div className="absolute -inset-6 rounded-[2.5rem] bg-[radial-gradient(closest-side,rgba(99,102,241,0.45),rgba(192,38,211,0.18),transparent)] blur-2xl" aria-hidden="true" />
        <div className="relative aspect-[1080/1320] overflow-hidden rounded-3xl border border-white/15 bg-black shadow-[0_30px_80px_-30px_rgba(99,102,241,0.9)]">
          {passos.map((p, i) => (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              key={p.arte}
              src={`/posts/${p.arte}.webp`}
              alt={i === atual ? `${t.passo} ${i + 1}: ${p.titulo}` : ""}
              aria-hidden={i !== atual}
              width={720}
              height={880}
              loading={i === 0 ? "eager" : "lazy"}
              decoding="async"
              className={`absolute inset-0 h-full w-full object-cover transition-all duration-700 ${i === atual ? "scale-100 opacity-100" : "scale-[1.04] opacity-0"}`}
            />
          ))}
          <div className="absolute inset-x-3 top-3 flex gap-1.5" aria-hidden="true">
            {passos.map((p, i) => (
              <span key={p.arte} className="h-1 flex-1 overflow-hidden rounded-full bg-white/25">
                {i < atual || (i === atual && !andando) ? (
                  <span className="block h-full w-full bg-white" />
                ) : i === atual ? (
                  <span
                    key={`${atual}-${lang}`}
                    className="barra-story block h-full bg-white"
                    style={{ animationDuration: `${DURACAO}ms`, animationPlayState: andando ? "running" : "paused" }}
                    onAnimationEnd={() => setAtual((a) => (a + 1) % passos.length)}
                  />
                ) : null}
              </span>
            ))}
          </div>
        </div>
      </div>

      {/* Os passos: clicar troca a arte */}
      <ol className="space-y-2.5">
        {passos.map((p, i) => {
          const ativo = i === atual;
          return (
            <li key={p.arte}>
              <button
                type="button"
                onClick={() => setAtual(i)}
                aria-current={ativo ? "step" : undefined}
                className={`group flex w-full items-start gap-4 rounded-2xl border px-5 py-4 text-left transition-all duration-300 ${
                  ativo
                    ? "border-violet-400/50 bg-gradient-to-r from-indigo-500/20 via-violet-500/10 to-transparent shadow-[0_0_40px_-15px_rgba(139,92,246,0.9)]"
                    : "border-white/[0.07] bg-white/[0.02] hover:border-white/20 hover:bg-white/[0.05]"
                }`}
              >
                <span
                  className={`mt-0.5 grid h-9 w-9 shrink-0 place-items-center rounded-full text-sm font-semibold tabular transition-colors ${
                    ativo ? "bg-gradient-to-br from-[#3b5bff] to-[#c044f0] text-white" : "bg-white/[0.06] text-indigo-200/70"
                  }`}
                >
                  {String(i + 1).padStart(2, "0")}
                </span>
                <span>
                  <span className={`block text-base font-medium sm:text-lg ${ativo ? "text-white" : "text-indigo-100/80"}`}>{p.titulo}</span>
                  <span
                    className={`grid text-sm leading-relaxed text-indigo-100/70 transition-all duration-300 ${
                      ativo ? "mt-1 grid-rows-[1fr] opacity-100" : "grid-rows-[0fr] opacity-0"
                    }`}
                  >
                    <span className="overflow-hidden">{p.texto}</span>
                  </span>
                </span>
              </button>
            </li>
          );
        })}
      </ol>
    </div>
  );
}

function AntesDepois({ lang }: { lang: Lang }) {
  const t = TEXTO[lang];
  const giro = ["-rotate-[8deg] -translate-x-[54%] translate-y-3", "z-10", "rotate-[8deg] translate-x-[54%] translate-y-3"];
  return (
    <div className="mt-24 grid gap-6 lg:grid-cols-2">
      {/* Sem a Aura */}
      <div className="relative flex flex-col overflow-hidden rounded-3xl border border-white/[0.08] bg-white/[0.025] p-7 sm:p-9">
        <p className="text-xs font-medium uppercase tracking-[0.2em] text-indigo-200/50">{t.antesRotulo}</p>
        <h3 className="mt-3 max-w-md text-2xl font-semibold tracking-tight text-white/90 sm:text-3xl">{t.antesTitulo}</h3>
        <p className="mt-3 max-w-md text-indigo-100/60">{t.antesTexto}</p>
        <div className="relative mx-auto mt-10 aspect-[420/290] w-full max-w-[420px]">
          {t.antesArtes.map((a, i) => (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              key={a}
              src={`/posts/${a}.webp`}
              alt={t.antesAlt[i]}
              width={720}
              height={880}
              loading="lazy"
              decoding="async"
              className={`absolute left-1/2 top-0 aspect-[1080/1320] w-[44%] -ml-[22%] rounded-2xl border border-white/10 object-cover opacity-80 shadow-2xl saturate-[0.55] transition-all duration-500 hover:z-20 hover:opacity-100 hover:saturate-100 ${giro[i]}`}
            />
          ))}
        </div>
      </div>

      {/* Com a Aura */}
      <div className="relative overflow-hidden rounded-3xl border border-violet-400/30 bg-gradient-to-br from-indigo-600/20 via-violet-600/10 to-fuchsia-600/15 p-7 shadow-[0_0_80px_-30px_rgba(139,92,246,0.9)] sm:p-9">
        <div className="grid h-full items-center gap-8 sm:grid-cols-[1fr_200px]">
          <div>
            <p className="text-xs font-medium uppercase tracking-[0.2em] text-violet-300">{t.depoisRotulo}</p>
            <h3 className="mt-3 text-2xl font-semibold tracking-tight text-white sm:text-3xl">
              <span className="text-gradient">{t.depoisTitulo}</span>
            </h3>
            <p className="mt-3 max-w-md text-indigo-100/80">{t.depoisTexto}</p>
            <Link
              href="/app"
              className="mt-6 inline-flex h-11 items-center gap-2 whitespace-nowrap rounded-xl bg-white px-5 font-medium text-[#1E1B4B] shadow-[0_0_40px_-8px_rgba(139,92,246,0.8)] transition-colors hover:bg-indigo-50"
            >
              {t.cta} <ArrowRight size={16} aria-hidden="true" />
            </Link>
          </div>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={`/posts/${t.depoisArte}.webp`}
            alt={t.depoisAlt}
            width={720}
            height={880}
            loading="lazy"
            decoding="async"
            className="aura-flutua mx-auto aspect-[1080/1320] w-full max-w-[240px] rounded-2xl sm:max-w-none border border-white/15 object-cover shadow-[0_30px_80px_-25px_rgba(192,38,211,0.8)]"
          />
        </div>
      </div>
    </div>
  );
}

export default function Galeria({ lang }: { lang: Lang }) {
  const t = TEXTO[lang];
  return (
    <section id="por-dentro" className="noite-aura relative overflow-hidden py-20 sm:py-28" aria-labelledby="galeria-titulo">
      <div className="mx-auto max-w-content px-5">
        <div className="mx-auto max-w-3xl text-center">
          <p className="text-xs font-medium uppercase tracking-[0.2em] text-violet-300">{t.rotulo}</p>
          <h2 id="galeria-titulo" className="mt-3 text-3xl font-semibold tracking-tight sm:text-5xl">
            {t.titulo}
          </h2>
          <p className="mt-4 text-indigo-100/75 sm:text-lg">{t.sub}</p>
        </div>
        <Stories lang={lang} />
        <AntesDepois lang={lang} />
      </div>
    </section>
  );
}
