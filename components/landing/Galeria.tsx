"use client";

import { useRef } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import type { Lang } from "@/lib/landing-copy";

/**
 * Artes do designer do Guilherme (public/posts), em duas trilhas que correm para o lado:
 * 1) o passo a passo de como a Aura escolhe a IA; 2) a série "Uma IA. Múltiplas mentes.".
 * As artes já trazem o texto; aqui só entram o título da seção e a descrição de cada uma (para leitores de tela e buscadores).
 */
type Arte = { arquivo: string; pt: string; en: string };

const PASSOS: Arte[] = [
  { arquivo: "post-2321", pt: "Como a Aura escolhe quem deve responder?", en: "How does Aura choose who should answer?" },
  { arquivo: "post-2322", pt: "Passo 1: a Aura entende a sua tarefa.", en: "Step 1: Aura understands your task." },
  { arquivo: "post-2323", pt: "Passo 2: analisa as IAs disponíveis.", en: "Step 2: it reviews the available AIs." },
  { arquivo: "post-2324", pt: "Passo 3: escolhe a mais adequada.", en: "Step 3: it picks the best fit." },
  { arquivo: "post-2325", pt: "Passo 4: a resposta volta para você dentro da Aura.", en: "Step 4: the answer comes back to you inside Aura." },
  { arquivo: "post-2326", pt: "Você não precisa entender qual IA usar. A Aura cuida disso.", en: "You don't need to know which AI to use. Aura takes care of it." },
  { arquivo: "post-2327", pt: "Aura Auto: analisando, escolhendo e usando a IA certa.", en: "Aura Auto: analyzing, selecting and using the right AI." },
];

const MENTES: Arte[] = [
  { arquivo: "post-2341", pt: "Você ainda usa cada IA separadamente?", en: "Do you still use each AI separately?" },
  { arquivo: "post-2342", pt: "GPT para uma tarefa.", en: "GPT for one task." },
  { arquivo: "post-2343", pt: "Claude para outra.", en: "Claude for another." },
  { arquivo: "post-2344", pt: "Gemini para outra.", en: "Gemini for another." },
  { arquivo: "post-2345", pt: "E no final você ainda precisa decidir qual usar.", en: "And in the end you still have to decide which one to use." },
  { arquivo: "post-2346", pt: "A Aura muda isso.", en: "Aura changes that." },
  { arquivo: "post-2347", pt: "Uma IA. Múltiplas mentes.", en: "One AI. Multiple minds." },
  { arquivo: "post-2328", pt: "A mente certa para a tarefa certa.", en: "The right mind for the right task." },
  { arquivo: "post-2340", pt: "Pergunte uma vez. Deixe a Aura escolher.", en: "Ask once. Let Aura choose." },
];

const TEXTO = {
  pt: {
    rotulo: "A Aura por dentro",
    titulo: "Você pergunta. A Aura escolhe a mente certa.",
    sub: "Arraste para o lado e veja, passo a passo, o que acontece entre a sua pergunta e a resposta.",
    trilha1: "Como a Aura escolhe",
    trilha2: "Uma IA. Múltiplas mentes.",
    antes: "Voltar",
    depois: "Avançar",
  },
  en: {
    rotulo: "Inside Aura",
    titulo: "You ask. Aura picks the right mind.",
    sub: "Swipe to see, step by step, what happens between your question and the answer.",
    trilha1: "How Aura chooses",
    trilha2: "One AI. Multiple minds.",
    antes: "Back",
    depois: "Next",
  },
};

function Trilha({ titulo, artes, lang }: { titulo: string; artes: Arte[]; lang: Lang }) {
  const ref = useRef<HTMLUListElement>(null);
  const t = TEXTO[lang];
  function mover(lado: 1 | -1) {
    const el = ref.current;
    if (el) el.scrollBy({ left: lado * Math.min(el.clientWidth * 0.8, 640), behavior: "smooth" });
  }
  return (
    <div className="mt-12">
      <div className="mx-auto flex max-w-content items-end justify-between gap-4 px-5">
        <h3 className="text-lg font-medium tracking-tight text-white sm:text-xl">{titulo}</h3>
        <div className="flex gap-2">
          <button type="button" onClick={() => mover(-1)} aria-label={t.antes} className="grid h-10 w-10 place-items-center rounded-full border border-white/15 bg-white/5 text-white transition-colors hover:bg-white/15">
            <ChevronLeft size={18} aria-hidden="true" />
          </button>
          <button type="button" onClick={() => mover(1)} aria-label={t.depois} className="grid h-10 w-10 place-items-center rounded-full border border-white/15 bg-white/5 text-white transition-colors hover:bg-white/15">
            <ChevronRight size={18} aria-hidden="true" />
          </button>
        </div>
      </div>
      <ul
        ref={ref}
        className="trilho mt-5 flex gap-4 overflow-x-auto px-5 pb-4 sm:gap-5 [scroll-padding-inline:1.25rem] lg:px-[max(1.25rem,calc((100vw-1160px)/2+1.25rem))]"
      >
        {artes.map((a) => (
          <li key={a.arquivo} className="w-[72vw] max-w-[300px] shrink-0 sm:w-[280px]">
            <figure className="group overflow-hidden rounded-2xl border border-white/10 bg-black/30 shadow-[0_20px_60px_-30px_rgba(99,102,241,0.9)] transition-transform duration-300 hover:-translate-y-1">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={`/posts/${a.arquivo}.webp`}
                alt={a[lang]}
                width={720}
                height={880}
                loading="lazy"
                decoding="async"
                className="aspect-[1080/1320] w-full object-cover transition-transform duration-500 group-hover:scale-[1.03]"
              />
            </figure>
          </li>
        ))}
      </ul>
    </div>
  );
}

export default function Galeria({ lang }: { lang: Lang }) {
  const t = TEXTO[lang];
  return (
    <section id="por-dentro" className="noite-aura relative overflow-hidden py-20 sm:py-24" aria-labelledby="galeria-titulo">
      <div className="mx-auto max-w-content px-5 text-center">
        <p className="text-xs font-medium uppercase tracking-[0.2em] text-violet-300">{t.rotulo}</p>
        <h2 id="galeria-titulo" className="mx-auto mt-3 max-w-3xl text-3xl font-semibold tracking-tight sm:text-5xl">
          {t.titulo}
        </h2>
        <p className="mx-auto mt-4 max-w-2xl text-indigo-100/75 sm:text-lg">{t.sub}</p>
      </div>
      <Trilha titulo={t.trilha1} artes={PASSOS} lang={lang} />
      <Trilha titulo={t.trilha2} artes={MENTES} lang={lang} />
    </section>
  );
}
