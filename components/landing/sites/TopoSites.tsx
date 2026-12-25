"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { AnimatePresence, motion } from "motion/react";
import { Check, CheckCheck, ChevronLeft, Lock, Mic, Play, Sparkles } from "lucide-react";
import { useMovimentoReduzido } from "@/lib/use-movimento-reduzido";
import type { SitesCopy } from "@/lib/sites-copy";
import TopoLeque from "@/components/landing/vitrine/TopoLeque";

/**
 * Primeira dobra (2.11.0): promessa para o dono de pequeno negócio + a cena do "site pelo WhatsApp":
 * o áudio sai do celular, a Aura responde com o link e o site se monta na janela ao lado. Repete em ciclo.
 */
const ETAPAS = 6; // 0 áudio · 1 transcrição · 2 criando · 3 pronto · 4 site montado · 5 pausa
const TEMPO = [1400, 1700, 2300, 1500, 3600, 900];

export default function TopoSites({ t, criar, whatsapp, secao = false }: { t: SitesCopy["topo"]; criar: string; whatsapp: string; secao?: boolean }) {
  // secao: desde 25/12 o topo da página é "todas as IAs"; os sites viram a segunda grande seção (h2, sem a abertura das IAs).
  const Titulo = secao ? "h2" : "h1";
  const reduzido = useMovimentoReduzido();
  const [etapa, setEtapa] = useState(0);
  useEffect(() => {
    if (reduzido) return setEtapa(4);
    const id = setTimeout(() => setEtapa((e) => (e + 1) % ETAPAS), TEMPO[etapa]);
    return () => clearTimeout(id);
  }, [etapa, reduzido]);
  const d = t.demo;

  return (
    <section id={secao ? "sites" : undefined} className="relative scroll-mt-20 overflow-hidden" aria-labelledby={secao ? "sites-titulo" : "titulo-principal"}>
      <div className="pointer-events-none absolute inset-x-0 top-0 h-[900px] bg-[radial-gradient(55%_55%_at_30%_0%,rgba(37,99,235,0.30),transparent_70%),radial-gradient(35%_45%_at_90%_35%,rgba(14,165,233,0.16),transparent_70%)]" aria-hidden="true" />
      <div className="grid-bg pointer-events-none absolute inset-0 opacity-50" aria-hidden="true" />

      {/* Abertura de antes: as IAs chegam voando e se encaixam com a Aura no meio. */}
      {!secao && (
        <div className="relative mx-auto max-w-content px-5 pt-12 text-center sm:pt-16">
          <TopoLeque />
          <p className="fade-up topo-atraso-1 mx-auto mt-8 max-w-xl text-sm font-medium text-muted">{t.leque}</p>
        </div>
      )}
      <div className="relative mx-auto grid max-w-content items-center gap-12 px-5 pb-10 pt-6 sm:pt-8 lg:grid-cols-[1.02fr_0.98fr] lg:gap-6 lg:pb-12 lg:pt-20">
        <div className="max-w-xl">
          <a href={whatsapp} className="fade-up inline-flex items-center gap-2 rounded-full border border-[#25d366]/40 bg-[#25d366]/10 py-1 pl-1.5 pr-3 text-xs font-medium text-text transition-colors hover:bg-[#25d366]/20">
            <span className="grid h-5 w-5 place-items-center rounded-full bg-[#25d366] text-white">
              <Mic size={11} aria-hidden="true" />
            </span>
            {t.selo}
          </a>
          <Titulo id={secao ? "sites-titulo" : "titulo-principal"} className="fade-up fade-up-1 mt-6 text-[2.5rem] font-semibold leading-[1.02] tracking-tightest sm:text-[3.6rem] lg:text-[4rem]">
            {t.titulo[0]}
            <br />
            <span className="text-gradient">{t.titulo[1]}</span>
          </Titulo>
          <p className={`fade-up fade-up-2 mt-6 text-[17px] leading-relaxed text-muted sm:text-lg ${secao ? "hidden sm:block" : ""}`}>{t.sub}</p>
          <ul className={`fade-up fade-up-2 mt-6 space-y-2.5 ${secao ? "hidden sm:block" : ""}`}>
            {t.pontos.map((p) => (
              <li key={p} className="flex items-start gap-2.5 text-[15px] text-text">
                <span className="mt-0.5 grid h-5 w-5 shrink-0 place-items-center rounded-full bg-primary/15 text-sky">
                  <Check size={13} aria-hidden="true" />
                </span>
                {p}
              </li>
            ))}
          </ul>
          <div className="fade-up fade-up-3 mt-9 flex flex-col gap-3 sm:flex-row sm:items-center">
            <Link
              href={criar}
              className="inline-flex h-14 items-center justify-center gap-2 rounded-full bg-gradient-to-r from-[#1d4ed8] via-[#2563eb] to-[#38bdf8] px-8 text-base font-semibold text-white shadow-[0_0_50px_-8px_rgba(37,99,235,0.9)] transition-[filter,transform] hover:-translate-y-0.5 hover:brightness-110"
            >
              <Sparkles size={18} aria-hidden="true" />
              {t.cta}
            </Link>
            <a href={whatsapp} className="inline-flex h-14 items-center justify-center rounded-full border border-ink/15 bg-elevated/70 px-6 text-[15px] font-medium text-text backdrop-blur transition-colors hover:border-[#25d366]/50">
              {t.cta2}
            </a>
          </div>
          <p className="fade-up fade-up-3 mt-4 text-sm text-muted">{t.abaixo}</p>
        </div>

        {/* A cena: celular com o WhatsApp na frente, o site se montando atrás. */}
        <div className="fade-in relative mx-auto h-[560px] w-full max-w-[560px] sm:h-[600px]" aria-hidden="true">
          <div className="pointer-events-none absolute inset-6 rounded-[3rem] bg-[radial-gradient(closest-side,rgba(37,99,235,0.45),transparent)] blur-3xl" />
          <JanelaSite d={d} montado={etapa >= 4} />
          <Celular d={d} etapa={etapa} />
          <span className="absolute bottom-0 right-2 rounded-full border border-ink/10 bg-elevated/80 px-2.5 py-1 text-[11px] text-muted backdrop-blur">{d.selo}</span>
        </div>
      </div>
    </section>
  );
}

type Demo = SitesCopy["topo"]["demo"];

function Celular({ d, etapa }: { d: Demo; etapa: number }) {
  return (
    <div className="absolute left-0 top-8 z-10 w-[250px] rounded-[2.4rem] border border-ink/20 bg-[#0b1220] p-2 shadow-[0_30px_80px_-20px_rgba(0,0,0,0.7)] sm:left-2 sm:w-[268px]">
      <div className="overflow-hidden rounded-[2rem] bg-[#0b141a]">
        <div className="flex items-center gap-2 bg-[#1f2c34] px-3 py-2.5 text-white">
          <ChevronLeft size={16} className="opacity-70" />
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/marca/aura-a-64.png" alt="" width={28} height={28} className="h-7 w-7 rounded-full bg-white/10 p-1" />
          <div className="leading-tight">
            <p className="text-[13px] font-semibold">{d.contato}</p>
            <p className="text-[10px] text-[#8696a0]">{d.online}</p>
          </div>
        </div>
        <div className="flex h-[372px] flex-col justify-end gap-2 bg-[#0b141a] bg-[radial-gradient(rgba(255,255,255,0.035)_1px,transparent_1px)] p-2.5 [background-size:14px_14px] sm:h-[392px]">
          <AnimatePresence initial={false}>
            {etapa >= 0 && etapa < 5 && (
              <Balao key="audio" eu>
                <div className="flex items-center gap-2">
                  <span className="grid h-7 w-7 place-items-center rounded-full bg-[#25d366] text-white">
                    <Play size={12} fill="currentColor" />
                  </span>
                  <div className="flex h-6 flex-1 items-center gap-[2px]">
                    {Array.from({ length: 22 }, (_, i) => (
                      <span key={i} className="w-[2px] rounded-full bg-white/60" style={{ height: `${25 + Math.abs(Math.sin(i * 1.7)) * 75}%` }} />
                    ))}
                  </div>
                  <span className="text-[10px] text-white/60">{d.audio}</span>
                </div>
                {etapa >= 1 && (
                  <motion.p initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: "auto" }} className="mt-1.5 text-[11px] italic leading-snug text-white/75">
                    {d.transcricao}
                  </motion.p>
                )}
              </Balao>
            )}
            {etapa >= 2 && etapa < 5 && (
              <Balao key="criando">
                <p>{d.criando}</p>
                {etapa === 2 && (
                  <div className="mt-2 h-1 overflow-hidden rounded-full bg-white/10">
                    <motion.div className="h-full bg-[#25d366]" initial={{ width: "0%" }} animate={{ width: "100%" }} transition={{ duration: 2.1, ease: "easeInOut" }} />
                  </div>
                )}
              </Balao>
            )}
            {etapa >= 3 && etapa < 5 && (
              <Balao key="pronto">
                <p className="font-semibold">{d.pronto}</p>
                <div className="mt-1.5 overflow-hidden rounded-lg bg-black/25">
                  <div className="h-12 bg-gradient-to-br from-[#f59e0b] to-[#b45309]" />
                  <p className="px-2 py-1.5 text-[11px] text-[#53bdeb]">{d.link}</p>
                </div>
                <p className="mt-1.5 text-white/80">{d.publicar.replace(/\*/g, "")}</p>
              </Balao>
            )}
          </AnimatePresence>
        </div>
      </div>
    </div>
  );
}

function Balao({ eu, children }: { eu?: boolean; children: React.ReactNode }) {
  return (
    <motion.div
      layout
      initial={{ opacity: 0, y: 14, scale: 0.96 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      exit={{ opacity: 0, transition: { duration: 0.2 } }}
      transition={{ type: "spring", stiffness: 320, damping: 26 }}
      className={`max-w-[88%] rounded-xl px-2.5 py-2 text-[12px] leading-snug text-white shadow ${eu ? "self-end rounded-tr-sm bg-[#005c4b]" : "self-start rounded-tl-sm bg-[#1f2c34]"}`}
    >
      {children}
      <span className="mt-0.5 flex items-center justify-end gap-0.5 text-[9px] text-white/50">
        10:4{eu ? 1 : 2}
        {eu && <CheckCheck size={11} className="text-[#53bdeb]" />}
      </span>
    </motion.div>
  );
}

function JanelaSite({ d, montado }: { d: Demo; montado: boolean }) {
  const s = d.site;
  const entra = (i: number) => ({ initial: { opacity: 0, y: 18 }, animate: montado ? { opacity: 1, y: 0 } : { opacity: 0, y: 18 }, transition: { delay: montado ? 0.12 * i : 0, duration: 0.45 } });
  return (
    <div className="absolute right-0 top-0 w-[82%] overflow-hidden rounded-2xl border border-ink/15 bg-elevated shadow-elev sm:w-[78%]">
      <div className="flex items-center gap-2 border-b border-ink/10 bg-elevated px-3 py-2">
        <span className="h-2 w-2 rounded-full bg-ink/20" />
        <span className="h-2 w-2 rounded-full bg-ink/20" />
        <span className="h-2 w-2 rounded-full bg-ink/20" />
        <span className="ml-2 flex flex-1 items-center gap-1 truncate rounded-md bg-ink/5 px-2 py-0.5 text-[10px] text-muted">
          <Lock size={9} />
          …/s/{s.endereco}
        </span>
      </div>
      <div className="relative h-[430px] bg-[#111827] sm:h-[470px]">
        {/* Esqueleto enquanto não ficou pronto */}
        {!montado && (
          <div className="absolute inset-0 space-y-3 p-5">
            {[60, 90, 40, 75, 55].map((w, i) => (
              <div key={i} className="h-5 animate-pulse rounded-md bg-white/[0.06]" style={{ width: `${w}%` }} />
            ))}
          </div>
        )}
        <div className="absolute inset-0 flex flex-col">
          <motion.div {...entra(0)} className="relative flex h-[46%] flex-col justify-end overflow-hidden bg-gradient-to-br from-[#f59e0b] via-[#d97706] to-[#78350f] p-5 text-white">
            <div className="absolute -right-10 -top-10 h-40 w-40 rounded-full bg-white/15 blur-2xl" />
            <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-white/80">✂ {s.nome}</p>
            <p className="mt-1 text-[22px] font-bold leading-tight sm:text-[26px]">{s.frase}</p>
            <span className="mt-3 inline-flex w-fit rounded-full bg-white px-4 py-1.5 text-[11px] font-semibold text-[#92400e]">{s.botao}</span>
          </motion.div>
          <div className="flex-1 space-y-2 p-4">
            {s.itens.map(([nome, preco], i) => (
              <motion.div key={nome} {...entra(i + 1)} className="flex items-center justify-between rounded-lg border border-white/10 bg-white/[0.04] px-3 py-2 text-[12px] text-white">
                <span>{nome}</span>
                <span className="font-semibold text-[#fbbf24]">{preco}</span>
              </motion.div>
            ))}
            <motion.div {...entra(5)} className="flex items-center justify-center gap-1.5 rounded-lg bg-[#25d366] py-2 text-[12px] font-semibold text-white">
              {s.whats}
            </motion.div>
          </div>
        </div>
      </div>
    </div>
  );
}
