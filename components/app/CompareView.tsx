"use client";

import BotaoVoz from "@/components/app/BotaoVoz";
import { juntarTexto } from "@/lib/use-voz";
import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Markdown from "@/components/ui/Markdown";
import { ArrowUp, Square, Loader2, AlertTriangle, Check, Sparkles } from "lucide-react";
import AuraMark, { AuraCore } from "@/components/brand/AuraMark";
import ProviderMark from "@/components/ui/ProviderMark";
import { MODELS, modelosVisiveis, type AuraModel } from "@/lib/models";
import { readEvents } from "@/lib/stream";
import { descreverErro } from "@/lib/app-erros";
import { useT, useIdioma } from "./Idioma";
import { cn } from "@/lib/utils";
import { usePlano, avisarUso } from "./Plano";
import { ShieldAlert, ShieldCheck, Lock, RefreshCw } from "lucide-react";
import type { Divergencia } from "@/app/api/divergencia/route";

/** Sem IAs top no plano: compara as versões rápidas das mesmas empresas. */
const DEFAULTS_RAPIDAS = ["gpt-mini", "claude-haiku", "gemini-flash"];
type EstadoDiv = { status: "idle" | "checando" | "pronto" | "erro"; dados?: Divergencia };

const MAX_MODELS = 3;
const DEFAULTS = ["gpt", "claude-sonnet", "gemini-pro"];
/** Each answer is trimmed before synthesis so the combined prompt stays under the API limit. */
const MAX_ANSWER_CHARS_FOR_SYNTHESIS = 6_000;

type ColState = { status: "idle" | "running" | "done" | "error"; text: string; error?: string; latencyMs?: number; stopped?: boolean };

export default function CompareView() {
  const params = useSearchParams();
  const router = useRouter();
  const t = useT();
  const idioma = useIdioma();
  /** A mensagem do servidor vem em inglês: aqui só usamos título e sugestão traduzidos. */
  const describeError = (code: string, message?: string) => descreverErro(t, code, idioma === "en" ? message : undefined);
  const [tab, setTab] = useState<"compare" | "council">("compare");
  const [prompt, setPrompt] = useState(params.get("q") ?? "");
  const [selected, setSelected] = useState<string[]>(DEFAULTS);
  /** Models of the run currently shown (so changing the selection afterwards doesn't reshuffle the results). */
  const [resultIds, setResultIds] = useState<string[]>([]);
  const [cols, setCols] = useState<Record<string, ColState>>({});
  const [synth, setSynth] = useState<ColState>({ status: "idle", text: "" });
  const [running, setRunning] = useState(false);
  const { uso } = usePlano();
  const semPremium = Boolean(uso) && !uso!.premium;
  const [div, setDiv] = useState<EstadoDiv>({ status: "idle" });
  const rodada = useRef(0);
  const conferida = useRef(-1);

  // Plano sem IAs top: troca a seleção padrão pelas rápidas (uma vez, quando o plano carrega).
  useEffect(() => {
    if (semPremium) setSelected((sel) => sel.map((id) => (MODELS.find((m) => m.id === id)?.premium ? DEFAULTS_RAPIDAS.find((r) => MODELS.find((m) => m.id === r)?.provider === MODELS.find((m) => m.id === id)?.provider) ?? id : id)));
  }, [semPremium]);
  const abortRef = useRef<AbortController | null>(null);
  const lastPrompt = useRef("");

  const toggle = (id: string) =>
    setSelected((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : prev.length >= MAX_MODELS ? prev : [...prev, id]));

  const runOne = useCallback(async (model: AuraModel, text: string, signal: AbortSignal) => {
    setCols((c) => ({ ...c, [model.id]: { status: "running", text: "" } }));
    try {
      const res = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ prompt: text, mode: model.id, kind: "compare", persist: false }),
        signal,
      });
      if (!res.ok) {
        if (res.status === 401) {
          router.push(`/login?next=${encodeURIComponent(window.location.pathname)}`);
          return;
        }
        const j = await res.json().catch(() => ({}));
        const e = describeError(j?.error?.code ?? "failed", j?.error?.message);
        setCols((c) => ({ ...c, [model.id]: { status: "error", text: "", error: `${e.title}. ${e.suggestion}` } }));
        return;
      }
      await readEvents(res, (ev) => {
        if (ev.type === "delta") setCols((c) => ({ ...c, [model.id]: { ...c[model.id], status: "running", text: (c[model.id]?.text ?? "") + ev.text } }));
        else if (ev.type === "done") setCols((c) => ({ ...c, [model.id]: { ...c[model.id], status: "done", latencyMs: ev.latencyMs } }));
        else if (ev.type === "error") {
          const e = describeError(ev.code, ev.message);
          setCols((c) => ({ ...c, [model.id]: { ...c[model.id], status: "error", error: `${e.title}. ${e.suggestion}` } }));
        }
      });
      setCols((c) => (c[model.id]?.status === "running" ? { ...c, [model.id]: { ...c[model.id], status: "done" } } : c));
    } catch (err) {
      if ((err as Error).name === "AbortError") {
        // Stopped by the person: keep whatever arrived.
        setCols((c) => ({ ...c, [model.id]: { ...c[model.id], status: "done", stopped: true } }));
      } else {
        setCols((c) => ({ ...c, [model.id]: { status: "error", text: c[model.id]?.text ?? "", error: t.geral.conexaoPerdida } }));
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [router, t, idioma]);

  const run = useCallback(async () => {
    const text = prompt.trim();
    if (!text || selected.length === 0 || running) return;
    lastPrompt.current = text;
    setRunning(true);
    setSynth({ status: "idle", text: "" });
    setDiv({ status: "idle" });
    rodada.current += 1;
    setCols({});
    setResultIds(selected);
    const controller = new AbortController();
    abortRef.current = controller;
    const models = selected.map((id) => MODELS.find((m) => m.id === id)).filter((m): m is AuraModel => Boolean(m));
    await Promise.all(models.map((m) => runOne(m, text, controller.signal)));
    setRunning(false);
    avisarUso();
    abortRef.current = null;
  }, [prompt, selected, running, runOne]);

  const synthesize = useCallback(async () => {
    const answers = resultIds
      .map((id) => ({ model: MODELS.find((m) => m.id === id), col: cols[id] }))
      .filter((a): a is { model: AuraModel; col: ColState } => Boolean(a.model) && a.col?.status === "done" && Boolean(a.col.text.trim()));
    if (answers.length < 2 || running) return;
    setRunning(true);
    setSynth({ status: "running", text: "" });
    const letters = ["A", "B", "C"];
    const trim = (t: string) => (t.length > MAX_ANSWER_CHARS_FOR_SYNTHESIS ? t.slice(0, MAX_ANSWER_CHARS_FOR_SYNTHESIS) + "\n[answer truncated]" : t);
    const body =
      `Question:\n${lastPrompt.current.slice(0, 4000)}\n\n` +
      answers.map((a, i) => `### Answer ${letters[i]} (${a.model.label})\n${trim(a.col.text.trim())}`).join("\n\n") +
      `\n\nProduce the single best answer to the question, written in the same language as the question.`;
    const controller = new AbortController();
    abortRef.current = controller;
    try {
      const res = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ prompt: body, mode: "auto", kind: "synthesis", persist: false }),
        signal: controller.signal,
      });
      if (!res.ok) {
        if (res.status === 401) {
          router.push(`/login?next=${encodeURIComponent(window.location.pathname)}`);
          return;
        }
        const j = await res.json().catch(() => ({}));
        const e = describeError(j?.error?.code ?? "failed", j?.error?.message);
        setSynth({ status: "error", text: "", error: `${e.title}. ${e.suggestion}` });
      } else {
        await readEvents(res, (ev) => {
          if (ev.type === "delta") setSynth((s) => ({ ...s, text: s.text + ev.text }));
          else if (ev.type === "done") setSynth((s) => ({ ...s, status: "done", latencyMs: ev.latencyMs }));
          else if (ev.type === "error") {
            const e = describeError(ev.code, ev.message);
            setSynth((s) => ({ ...s, status: "error", error: `${e.title}. ${e.suggestion}` }));
          }
        });
        setSynth((s) => (s.status === "running" ? { ...s, status: "done" } : s));
      }
    } catch (err) {
      if ((err as Error).name === "AbortError") setSynth((s) => ({ ...s, status: s.text ? "done" : "idle", stopped: true }));
      else setSynth({ status: "error", text: "", error: t.geral.conexaoPerdida });
    } finally {
      setRunning(false);
      abortRef.current = null;
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [resultIds, cols, running, router, t, idioma]);

  /** Alerta de divergência: uma IA barata lê as respostas e aponta onde elas discordam. */
  const conferir = useCallback(async () => {
    const respostas = resultIds
      .map((id) => ({ m: MODELS.find((x) => x.id === id), c: cols[id] }))
      .filter((a) => a.m && a.c?.status === "done" && a.c.text.trim())
      .map((a) => ({ modelo: a.m!.label, texto: a.c!.text }));
    if (respostas.length < 2) return;
    conferida.current = rodada.current;
    setDiv({ status: "checando" });
    try {
      const r = await fetch("/api/divergencia", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ pergunta: lastPrompt.current, respostas, lang: idioma }),
      });
      if (!r.ok) throw new Error(String(r.status));
      setDiv({ status: "pronto", dados: (await r.json()) as Divergencia });
      avisarUso();
    } catch {
      setDiv({ status: "erro" });
    }
  }, [resultIds, cols, idioma]);

  // Confere sozinho assim que as respostas terminam (uma vez por rodada).
  useEffect(() => {
    if (running || conferida.current === rodada.current) return;
    const prontas = resultIds.filter((id) => cols[id]?.status === "done" && cols[id].text.trim()).length;
    if (prontas >= 2 && resultIds.every((id) => cols[id]?.status === "done" || cols[id]?.status === "error")) conferir();
  }, [running, cols, resultIds, conferir]);

  useEffect(() => {
    // Auto-run when arriving from a chat's "Compare" action.
    if (params.get("q") && params.get("run") === "1") run();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const doneCount = resultIds.filter((id) => cols[id]?.status === "done" && cols[id].text.trim()).length;
  const hasResults = resultIds.length > 0;
  const canCompare = prompt.trim().length > 0 && selected.length > 0 && !running;

  return (
    <div className="flex h-full flex-col overflow-y-auto">
      <div className="mx-auto w-full max-w-content px-4 py-6 sm:px-6 sm:py-10">
        <div className="flex items-center gap-1 rounded-full border border-line bg-surface/40 p-1 text-sm sm:w-fit" role="tablist">
          <button role="tab" aria-selected={tab === "compare"} onClick={() => setTab("compare")} className={cn("flex-1 rounded-full px-4 py-1.5 transition-colors", tab === "compare" ? "bg-ink/[0.08] text-text" : "text-muted hover:text-text")}>
            {t.comparar.aba}
          </button>
          <button role="tab" aria-selected={tab === "council"} onClick={() => setTab("council")} className={cn("flex flex-1 items-center justify-center gap-2 rounded-full px-4 py-1.5 transition-colors", tab === "council" ? "bg-ink/[0.08] text-text" : "text-muted hover:text-text")}>
            {t.comparar.conselho} <span className="rounded-full border border-line px-1.5 py-0.5 text-[10px]">{t.comparar.emBreve}</span>
          </button>
        </div>

        {tab === "council" ? (
          <div className="mt-10 max-w-xl">
            <div className="flex items-center gap-3">
              <AuraCore size={44} />
              <h1 className="text-2xl font-semibold tracking-tightest">{t.comparar.conselhoTitulo}</h1>
            </div>
            <p className="mt-4 text-muted">
              {t.comparar.conselhoTexto}
            </p>
            <p className="mt-2 text-sm text-muted">{t.comparar.conselhoEmBreve}</p>
          </div>
        ) : (
          <>
            <h1 className="mt-8 text-2xl font-semibold tracking-tightest sm:text-3xl">{t.comparar.titulo}</h1>
            <p className="mt-1 text-muted">{t.comparar.subtitulo}</p>

            <div className="mt-6 rounded-3xl border border-ink/[0.12] bg-surface/70 shadow-field transition-[border-color,box-shadow] focus-within:border-primary/50 focus-within:shadow-glow">
              <label htmlFor="compare-prompt" className="sr-only">
                {t.comparar.pergunta}
              </label>
              <textarea
                id="compare-prompt"
                value={prompt}
                onChange={(e) => setPrompt(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
                    e.preventDefault();
                    run();
                  }
                }}
                rows={3}
                placeholder={t.comparar.placeholder}
                className="block w-full resize-none bg-transparent px-5 pt-4 text-[16px] leading-relaxed placeholder:text-muted/90 focus:outline-none"
              />
              <div className="flex items-center gap-3 px-3 pb-3 pt-2">
                <span className="text-xs text-muted">
                  {t.comparar.contador(selected.length, MAX_MODELS)}
                </span>
                <div className="flex-1" />
                <BotaoVoz onTexto={(x) => setPrompt((v) => juntarTexto(v, x))} className="h-10 w-10 justify-center rounded-full" tamanho={17} />
                {running ? (
                  <button onClick={() => abortRef.current?.abort()} aria-label={t.comparar.parar} className="flex h-10 w-10 items-center justify-center rounded-full border border-ink/[0.15] transition-colors hover:bg-ink/[0.06]">
                    <Square size={14} />
                  </button>
                ) : (
                  <button
                    onClick={run}
                    disabled={!canCompare}
                    className="flex h-10 items-center gap-2 rounded-full bg-aura-gradient pl-4 pr-3 text-sm font-medium text-white transition-[opacity] hover:brightness-110 disabled:opacity-30"
                  >
                    {t.comparar.botao} <ArrowUp size={15} />
                  </button>
                )}
              </div>
            </div>

            <div className="mt-4 flex gap-2 overflow-x-auto pb-1 no-scrollbar sm:flex-wrap" role="group" aria-label={t.comparar.iasAria}>
              {modelosVisiveis(semPremium).map((m) => {
                const on = selected.includes(m.id);
                const full = !on && selected.length >= MAX_MODELS;
                const travada = m.premium && semPremium;
                return (
                  <button
                    key={m.id}
                    onClick={() => (travada ? (window.location.href = uso?.logado ? (uso.premiumEsgotado ? "/app/settings#pacote" : "/app/upgrade") : "/login?next=/app/compare") : toggle(m.id))}
                    title={travada ? "Pro" : undefined}
                    disabled={full || running}
                    aria-pressed={on}
                    className={cn(
                      "flex shrink-0 items-center gap-2 rounded-full border py-1.5 pl-1.5 pr-3 text-[13px] transition-colors",
                      on ? "border-primary/50 bg-primary/10 text-text" : "border-line text-muted hover:border-ink/20 hover:text-text",
                      full && "opacity-40",
                    )}
                  >
                    <ProviderMark provider={m.provider} size={20} />
                    {m.label}
                    {on && <Check size={12} className="text-primary" />}
                    {travada && <Lock size={11} className="text-primary" />}
                  </button>
                );
              })}
            </div>

            {hasResults && (
              <div className="no-scrollbar mt-8 flex snap-x snap-mandatory gap-4 overflow-x-auto pb-2 md:grid md:overflow-visible" style={{ gridTemplateColumns: `repeat(${resultIds.length}, minmax(0, 1fr))` }}>
                {resultIds.map((id) => {
                  const m = MODELS.find((x) => x.id === id);
                  if (!m) return null;
                  const c: ColState = cols[id] ?? { status: "idle", text: "" };
                  return (
                    <div key={id} className="flex min-w-[86%] snap-center flex-col rounded-3xl border border-line bg-surface/40 md:min-w-0">
                      <div className="flex items-center justify-between border-b border-line px-4 py-3">
                        <div className="flex items-center gap-2.5 font-medium">
                          <ProviderMark provider={m.provider} size={22} />
                          <span>
                            {m.label} <span className="text-xs font-normal text-muted">{m.providerLabel}</span>
                          </span>
                        </div>
                        {c.status === "running" && <Loader2 size={15} className="animate-spin text-muted" />}
                        {c.status === "done" && c.stopped ? <span className="text-[11px] text-muted">{t.comparar.interrompido}</span> : null}
                        {c.status === "done" && !c.stopped && c.latencyMs ? <span className="text-[11px] text-muted">{(c.latencyMs / 1000).toFixed(1)}s</span> : null}
                      </div>
                      <div className="md max-h-[60vh] flex-1 overflow-y-auto p-4 text-sm">
                        {c.status === "error" ? (
                          <p className="flex items-start gap-2 text-red-300">
                            <AlertTriangle size={15} className="mt-0.5 shrink-0" /> {c.error}
                          </p>
                        ) : c.text ? (
                          <Markdown>{c.text}</Markdown>
                        ) : c.status === "running" ? (
                          <span className="text-muted">{t.comparar.pensando}</span>
                        ) : (
                          <span className="text-muted">{t.comparar.semResposta}</span>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

            {hasResults && div.status !== "idle" && <PainelDivergencia div={div} onRefazer={conferir} />}

            {hasResults && (
              <div className="mt-6">
                {synth.status === "idle" ? (
                  <button
                    onClick={synthesize}
                    disabled={doneCount < 2 || running}
                    className="flex h-14 w-full items-center justify-center gap-2.5 rounded-3xl bg-aura-gradient text-base font-medium text-white transition-[opacity] hover:brightness-110 disabled:opacity-30"
                  >
                    <Sparkles size={18} /> {t.comparar.criarResposta}
                  </button>
                ) : (
                  <div className="rounded-3xl border border-primary/30 bg-aura-soft p-5 sm:p-6">
                    <div className="flex items-center gap-3">
                      <AuraCore size={44} active={synth.status === "running"} />
                      <div>
                        <p className="font-medium">{t.comparar.sintese}</p>
                        <p className="text-xs text-muted">{synth.status === "running" ? t.comparar.combinando : t.comparar.melhorDe(doneCount)}</p>
                      </div>
                      {synth.status === "running" && (
                        <button onClick={() => abortRef.current?.abort()} aria-label={t.comparar.parar} className="ml-auto flex h-9 w-9 items-center justify-center rounded-full border border-ink/[0.15]">
                          <Square size={13} />
                        </button>
                      )}
                    </div>
                    <div className="md mt-5 text-[15.5px]">
                      {synth.status === "error" ? (
                        <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
                          <p className="flex-1 text-red-300">{synth.error}</p>
                          <button onClick={synthesize} disabled={running} className="rounded-full border border-ink/[0.15] px-3 py-1.5 text-sm hover:bg-ink/[0.06] disabled:opacity-40">
                            {t.comparar.tentarDeNovo}
                          </button>
                        </div>
                      ) : synth.text ? (
                        <Markdown>{synth.text}</Markdown>
                      ) : (
                        <span className="text-muted">…</span>
                      )}
                    </div>
                  </div>
                )}
                <p className="mt-3 flex items-start gap-1.5 text-[11px] text-muted">
                  <AuraMark size={12} className="mt-0.5" /> {t.comparar.naoSalvo} {t.modelos.aviso}
                </p>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}

function PainelDivergencia({ div, onRefazer }: { div: EstadoDiv; onRefazer: () => void }) {
  const t = useT().novo.divergencia;
  if (div.status === "checando")
    return (
      <div className="mt-6 flex items-center gap-2.5 rounded-2xl border border-line bg-surface/40 px-4 py-3 text-sm text-muted" role="status">
        <Loader2 size={15} className="animate-spin text-primary" /> {t.conferindo}
      </div>
    );
  if (div.status === "erro" || !div.dados)
    return (
      <div className="mt-6 flex items-center gap-3 rounded-2xl border border-line bg-surface/40 px-4 py-3 text-sm text-muted">
        <ShieldAlert size={16} className="text-muted" /> <span className="flex-1">{t.erro}</span>
        <button onClick={onRefazer} className="inline-flex items-center gap-1.5 rounded-lg border border-ink/15 px-2.5 py-1 text-xs hover:bg-ink/[0.06]">
          <RefreshCw size={12} /> {t.refazer}
        </button>
      </div>
    );
  const d = div.dados;
  const tom =
    d.nivel === "divergem"
      ? "border-amber-400/50 bg-amber-400/[0.07]"
      : d.nivel === "parcial"
        ? "border-sky-400/40 bg-sky-400/[0.06]"
        : "border-primary/30 bg-primary/[0.06]";
  const Icone = d.nivel === "concordam" ? ShieldCheck : ShieldAlert;
  return (
    <section className={cn("fade-in mt-6 rounded-2xl border p-4 sm:p-5", tom)} aria-live="polite">
      <div className="flex items-start gap-3">
        <Icone size={20} className={cn("mt-0.5 shrink-0", d.nivel === "divergem" ? "text-amber-700 dark:text-amber-300" : "text-primary")} />
        <div className="min-w-0 flex-1">
          <p className="text-[11px] font-medium uppercase tracking-wide text-muted">{t.titulo}</p>
          <p className="mt-0.5 font-medium">{t[d.nivel]}</p>
          {d.resumo && <p className="mt-1 text-sm text-muted">{d.resumo}</p>}
        </div>
      </div>
      {d.pontos.length > 0 && (
        <ul className="mt-4 space-y-3">
          {d.pontos.map((p, i) => (
            <li key={i} className="rounded-xl border border-line bg-bg/40 p-3">
              <p className="text-sm font-medium">{p.tema}</p>
              <ul className="mt-2 space-y-1.5">
                {p.posicoes.map((x, k) => (
                  <li key={k} className="text-sm text-muted">
                    <span className="font-medium text-text">{x.modelo}:</span> {x.diz}
                  </li>
                ))}
              </ul>
            </li>
          ))}
        </ul>
      )}
      {d.conferir && (
        <p className="mt-3 text-sm">
          <span className="font-medium">{t.conferir}</span> <span className="text-muted">{d.conferir}</span>
        </p>
      )}
    </section>
  );
}
