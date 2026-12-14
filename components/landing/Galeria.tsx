"use client";

import { destacar } from "@/components/ui/Destaque";
import { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import type { TextoGaleria } from "@/lib/galeria-copy";

/**
 * "Por dentro da Aura": as artes do designer do Guilherme (public/posts) contando uma história, não uma vitrine.
 * 1) Passo a passo em formato de stories: a arte troca sozinha, com barrinhas de progresso, e cada passo tem
 *    um texto curto que diz o que a Aura faz de verdade naquele momento.
 * 2) Antes e depois: "Sem a Aura" (uma IA para cada tarefa) x "Com a Aura" (uma IA, múltiplas mentes).
 * Artes com texto em inglês (post-2327 e post-2328) só aparecem na versão em inglês.
 */

const DURACAO = 6000;

function Stories({ t }: { t: TextoGaleria }) {
  const passos = t.passos;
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
        <div className="absolute -inset-6 rounded-[2.5rem] bg-[radial-gradient(closest-side,rgba(37,99,235,0.45),rgba(14,165,233,0.18),transparent)] blur-2xl" aria-hidden="true" />
        <div className="relative aspect-[1080/1320] overflow-hidden rounded-3xl border border-white/15 bg-black shadow-[0_30px_80px_-30px_rgba(37,99,235,0.9)]">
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
                    key={`${atual}-${t.passo}`}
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
                    ? "border-blue-400/50 bg-gradient-to-r from-blue-500/20 via-blue-500/10 to-transparent shadow-[0_0_40px_-15px_rgba(59,130,246,0.9)]"
                    : "border-white/[0.07] bg-white/[0.02] hover:border-white/20 hover:bg-white/[0.05]"
                }`}
              >
                <span
                  className={`mt-0.5 grid h-9 w-9 shrink-0 place-items-center rounded-full text-sm font-semibold tabular transition-colors ${
                    ativo ? "bg-gradient-to-br from-[#2563eb] to-[#38bdf8] text-white" : "bg-white/[0.06] text-blue-200/70"
                  }`}
                >
                  {String(i + 1).padStart(2, "0")}
                </span>
                <span>
                  <span className={`block text-base font-medium sm:text-lg ${ativo ? "text-white" : "text-blue-100/80"}`}>{p.titulo}</span>
                  <span
                    className={`grid text-sm leading-relaxed text-blue-100/70 transition-all duration-300 ${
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

function AntesDepois({ t }: { t: TextoGaleria }) {
  const giro = ["-rotate-[8deg] -translate-x-[54%] translate-y-3", "z-10", "rotate-[8deg] translate-x-[54%] translate-y-3"];
  return (
    <div className="mt-24 grid gap-6 lg:grid-cols-2">
      {/* Sem a Aura */}
      <div className="relative flex flex-col overflow-hidden rounded-3xl border border-white/[0.08] bg-white/[0.025] p-7 sm:p-9">
        <p className="text-xs font-medium uppercase tracking-[0.2em] text-blue-200/50">{t.antesRotulo}</p>
        <h3 className="mt-3 max-w-md text-2xl font-semibold tracking-tight text-white/90 sm:text-3xl">{t.antesTitulo}</h3>
        <p className="mt-3 max-w-md text-blue-100/60">{t.antesTexto}</p>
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
      <div className="relative overflow-hidden rounded-3xl border border-blue-400/30 bg-gradient-to-br from-blue-600/20 via-blue-600/10 to-sky-600/15 p-7 shadow-[0_0_80px_-30px_rgba(59,130,246,0.9)] sm:p-9">
        <div className="grid h-full items-center gap-8 sm:grid-cols-[1fr_200px]">
          <div>
            <p className="text-xs font-medium uppercase tracking-[0.2em] text-blue-300">{t.depoisRotulo}</p>
            <h3 className="mt-3 text-2xl font-semibold tracking-tight text-white sm:text-3xl">
              <span className="text-gradient">{t.depoisTitulo}</span>
            </h3>
            <p className="mt-3 max-w-md text-blue-100/80">{t.depoisTexto}</p>
            <Link
              href="/app"
              className="mt-6 inline-flex h-11 items-center gap-2 whitespace-nowrap rounded-xl bg-white px-5 font-medium text-[#0b1b45] shadow-[0_0_40px_-8px_rgba(59,130,246,0.8)] transition-colors hover:bg-blue-50"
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
            className="aura-flutua mx-auto aspect-[1080/1320] w-full max-w-[240px] rounded-2xl sm:max-w-none border border-white/15 object-cover shadow-[0_30px_80px_-25px_rgba(14,165,233,0.8)]"
          />
        </div>
      </div>
    </div>
  );
}

/** `t` vem do servidor (lib/galeria-copy.ts), já no idioma da página. */
export default function Galeria({ t }: { t: TextoGaleria }) {
  return (
    <section id="por-dentro" className="noite-aura relative overflow-hidden py-20 sm:py-28" aria-labelledby="galeria-titulo">
      <div className="mx-auto max-w-content px-5">
        <div className="mx-auto max-w-3xl text-center">
          <p className="text-xs font-medium uppercase tracking-[0.2em] text-blue-300">{t.rotulo}</p>
          <h2 id="galeria-titulo" className="mt-3 text-3xl font-semibold tracking-tight sm:text-5xl">
            {destacar(t.titulo)}
          </h2>
          <p className="mt-4 text-blue-100/75 sm:text-lg">{t.sub}</p>
        </div>
        <Stories t={t} />
        <AntesDepois t={t} />
      </div>
    </section>
  );
}
