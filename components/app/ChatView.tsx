"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { AlertTriangle } from "lucide-react";
import Composer, { type AnexoTela } from "./Composer";
import { mensagemErroConector } from "./BotaoConectores";
import { usePlugins } from "@/lib/use-plugins";
import { useConexoes } from "./Conexoes";
import { AvisoAura, useEconomia } from "./Economia";
import type { ConectorId } from "@/lib/plugins";
import { BarraPlano, usePlano, avisarUso } from "./Plano";
import EmptyState from "./EmptyState";
import Message from "./Message";
import PerguntasEquipe, { type PerguntasPendentes } from "./PerguntasEquipe";
import RoutingIndicator, { type RoutingPhase } from "./RoutingIndicator";
import { readEvents, type MetaEvent, type DoneEvent, type ErrorEvent } from "@/lib/stream";
import { descreverErro, type ErroTela } from "@/lib/app-erros";
import { useT, useIdioma } from "./Idioma";
import type { ChatMessage } from "@/lib/types";

interface Props {
  chatId: string | null;
  initialMessages: ChatMessage[];
  initialMode?: string;
  initialInput?: string;
}

type UiError = ErroTela;

export default function ChatView({ chatId: initialChatId, initialMessages, initialMode = "auto", initialInput = "" }: Props) {
  const router = useRouter();
  const t = useT();
  const idioma = useIdioma();
  /** A mensagem do servidor vem em inglês: só aparece quando a tela está em inglês. */
  const describeError = (code: string, message?: string) => descreverErro(t, code, idioma === "en" ? message : undefined);
  const [chatId, setChatId] = useState<string | null>(initialChatId);
  const [messages, setMessages] = useState<ChatMessage[]>(initialMessages);
  const [input, setInput] = useState(initialInput);
  const [mode, setMode] = useState(initialMode);
  const [status, setStatus] = useState<"idle" | "routing" | "streaming">("idle");
  const [phase, setPhase] = useState<RoutingPhase>("analyzing");
  const [activeMeta, setActiveMeta] = useState<MetaEvent | null>(null);
  const [error, setError] = useState<UiError | null>(null);
  const [streamingId, setStreamingId] = useState<string | null>(null);
  const [anexos, setAnexos] = useState<AnexoTela[]>([]);
  const plugins = usePlugins();
  const [web, setWeb] = useState(false);
  // Equipe de IAs: ligada por padrão; a escolha fica guardada no navegador.
  const [equipe, setEquipeEstado] = useState(true);
  const [perguntas, setPerguntas] = useState<PerguntasPendentes | null>(null);
  useEffect(() => {
    if (localStorage.getItem("aura-equipe") === "0") setEquipeEstado(false);
  }, []);
  const setEquipe = (v: boolean) => {
    setEquipeEstado(v);
    localStorage.setItem("aura-equipe", v ? "1" : "0");
  };
  const { logado } = usePlano();
  const conexoes = useConexoes(logado);
  const { economia } = useEconomia();
  // Modo economia é a Aura escolhendo a IA: ligar volta para a Aura Auto.
  useEffect(() => {
    if (economia) setMode((m) => (m === "fast" ? m : "auto"));
  }, [economia]);
  const tn = t.novo;

  /** Envia cada arquivo para /api/arquivo, que devolve só o texto (a IA lê o texto). */
  /** Conector: busca o texto da planilha ou página e coloca como anexo (o mesmo caminho dos arquivos). */
  const conectar = useCallback(
    (tipo: ConectorId, url: string) => {
      if (anexos.length >= 5) {
        setError({ code: "invalid", title: tn.composer.maxAnexos, message: tn.composer.maxAnexos, suggestion: "", retryable: false });
        return;
      }
      const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
      let nome = url;
      try {
        nome = new URL(url).hostname;
      } catch {
        /* fica o texto colado */
      }
      setAnexos((a) => [...a, { id, nome: nome.slice(0, 60), estado: "lendo" }]);
      const lang = idioma === "en" ? "en" : "pt";
      fetch("/api/conector", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ tipo, url }) })
        .then(async (r) => {
          const j = await r.json().catch(() => ({}));
          if (!r.ok || typeof j.texto !== "string") throw new Error(j?.erro ?? "falhou");
          setAnexos((a) => a.map((x) => (x.id === id ? { ...x, estado: "pronto", nome: j.nome ?? x.nome, texto: j.texto, cortado: Boolean(j.cortado) } : x)));
        })
        .catch((e: Error) => setAnexos((a) => a.map((x) => (x.id === id ? { ...x, estado: "erro", erro: mensagemErroConector(lang, e.message) } : x))));
    },
    [anexos.length, tn, idioma],
  );

  const anexar = useCallback(
    (arquivos: File[]) => {
      const livres = Math.max(0, 5 - anexos.length);
      if (arquivos.length > livres) setError({ code: "invalid", title: tn.composer.maxAnexos, message: tn.composer.maxAnexos, suggestion: "", retryable: false });
      for (const f of arquivos.slice(0, livres)) {
        const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
        setAnexos((a) => [...a, { id, nome: f.name, estado: "lendo" }]);
        const fd = new FormData();
        fd.append("arquivo", f);
        fetch("/api/arquivo", { method: "POST", body: fd })
          .then(async (r) => {
            const j = await r.json().catch(() => ({}));
            if (!r.ok || typeof j.texto !== "string") throw new Error(j?.erro ?? "falhou");
            setAnexos((a) => a.map((x) => (x.id === id ? { ...x, estado: "pronto", nome: j.nome ?? x.nome, texto: j.texto, cortado: Boolean(j.cortado) } : x)));
          })
          .catch((e: Error) => setAnexos((a) => a.map((x) => (x.id === id ? { ...x, estado: "erro", erro: tn.composer.erroArquivo[e.message] ?? tn.composer.erroArquivo.falhou } : x))));
      }
    },
    [anexos.length, tn],
  );
  const abortRef = useRef<AbortController | null>(null);
  const bottomRef = useRef<HTMLDivElement>(null);
  const lastPromptRef = useRef<string>("");
  const composerRef = useRef<HTMLDivElement>(null);

  const scrollerRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = scrollerRef.current;
    if (!el) return;
    const nearBottom = el.scrollHeight - el.scrollTop - el.clientHeight < 160;
    if (nearBottom || status === "routing") bottomRef.current?.scrollIntoView({ block: "end" });
  }, [messages, status, phase]);

  const lastUserPrompt = useCallback(() => {
    for (let i = messages.length - 1; i >= 0; i--) if (messages[i].role === "user") return messages[i].content;
    return lastPromptRef.current;
  }, [messages]);

  const send = useCallback(
    async (rawPrompt: string, opts?: { mode?: string; regenerate?: boolean; seguir?: boolean; substituir?: boolean }) => {
      const prompt = rawPrompt.trim();
      if (!prompt || status !== "idle") return;
      const useMode = opts?.mode ?? mode;
      const regenerate = opts?.regenerate === true;
      setPerguntas(null);
      lastPromptRef.current = prompt;
      setError(null);
      setInput("");
      const skillsAtivas = plugins.skillsParaEnviar(idioma === "en" ? "en" : "pt");
      const prontos = regenerate ? [] : anexos.filter((a) => a.estado === "pronto" && a.texto).map((a) => ({ nome: a.nome, texto: a.texto as string }));
      if (!regenerate) setAnexos([]);
      // Visitante: nada fica salvo no servidor, então a conversa vai junto (últimas 20 mensagens).
      let historico: { role: string; content: string }[] | undefined;
      if (!logado) {
        const h = messages.filter((m) => m.role === "user" || m.role === "assistant").map((m) => ({ role: m.role, content: m.content.slice(0, 8000) }));
        if (regenerate) {
          // Refazer: tira a resposta anterior e a própria pergunta (ela vai de novo em "prompt").
          while (h.length && h[h.length - 1].role === "assistant") h.pop();
          if (h.length && h[h.length - 1].role === "user") h.pop();
        }
        historico = h.slice(-20);
      }

      const now = new Date().toISOString();
      const assistantId = `local-a-${Date.now()}`;
      if (!regenerate) {
        setMessages((prev) => [
          // Depois das perguntas da equipe, o pedido com as respostas toma o lugar do original.
          ...(opts?.substituir && prev.length && prev[prev.length - 1].role === "user" ? prev.slice(0, -1) : prev),
          { id: `local-u-${Date.now()}`, role: "user", content: prompt, createdAt: now, meta: prontos.length ? { anexos: prontos.map((a) => a.nome) } : undefined },
        ]);
      }

      setStatus("routing");
      setPhase("analyzing");
      setActiveMeta(null);

      const controller = new AbortController();
      abortRef.current = controller;
      const startedAt = Date.now();

      // Choreography: tokens are held until the routing reveal has played (~1.2s), then flushed.
      const state = { ready: false, pending: "", done: null as DoneEvent | null, error: null as ErrorEvent | null, added: false, meta: null as MetaEvent | null, fontes: [] as { url: string; titulo: string }[] };
      let resolveReady: () => void = () => {};
      const ready = new Promise<void>((r) => (resolveReady = r));

      const ensureAssistant = () => {
        if (state.added) return;
        state.added = true;
        const m = state.meta;
        setMessages((prev) => [
          ...prev,
          {
            id: assistantId,
            role: "assistant",
            content: "",
            createdAt: new Date().toISOString(),
            meta: m ? { model: m.model, category: m.category, mode: m.mode, nivel: m.nivel, reason: m.reason, fallback: m.fallback, web: m.web, fontes: state.fontes.length ? state.fontes : undefined, equipe: m.equipe ? { entendi: m.equipe.entendi } : undefined } : undefined,
          },
        ]);
        setStreamingId(assistantId);
      };

      const flush = () => {
        if (!state.ready) return;
        if (state.pending) {
          const chunk = state.pending;
          state.pending = "";
          ensureAssistant();
          setStatus("streaming");
          setMessages((prev) => prev.map((m) => (m.id === assistantId ? { ...m, content: m.content + chunk } : m)));
        }
        if (state.done) {
          const d = state.done;
          state.done = null;
          setMessages((prev) =>
            prev.map((m) =>
              m.id === assistantId ? { ...m, id: d.messageId ?? m.id, meta: { ...(m.meta ?? {}), latencyMs: d.latencyMs } } : m,
            ),
          );
        }
        if (state.error) {
          const e = state.error;
          state.error = null;
          setError(describeError(e.code, e.message));
        }
      };

      const markReady = () => {
        state.ready = true;
        resolveReady();
        flush();
      };

      try {
        const res = await fetch("/api/chat", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            prompt,
            mode: useMode,
            chatId: logado ? chatId : null,
            regenerate,
            ...(web ? { web: true } : {}),
            ...(prontos.length ? { anexos: prontos } : {}),
            ...(historico ? { history: historico } : {}),
            ...(logado ? { equipe } : {}),
            ...(opts?.seguir ? { seguir: true } : {}),
            ...(skillsAtivas.length ? { skills: skillsAtivas } : {}),
            ...(logado && conexoes.paraEnviar.length ? { conexoes: conexoes.paraEnviar } : {}),
            ...(logado && economia ? { economia: true } : {}),
          }),
          signal: controller.signal,
        });

        if (!res.ok) {
          const j = await res.json().catch(() => ({}));
          const code: string = res.status === 401 ? "unauthorized" : (j?.error?.code ?? "failed");
          if (code === "unauthorized") {
            router.push(`/login?next=${encodeURIComponent(window.location.pathname)}`);
            return;
          }
          setError(describeError(code, j?.error?.message));
          return;
        }

        // Equipe de IAs: antes de um pedido grande, até 3 perguntas rápidas (nada foi salvo ainda).
        if ((res.headers.get("content-type") ?? "").includes("application/json")) {
          const j = await res.json().catch(() => null);
          if (j?.perguntas?.length) setPerguntas({ prompt, entendi: String(j.entendi ?? ""), perguntas: j.perguntas });
          else setError(describeError("failed"));
          return;
        }

        await readEvents(res, (ev) => {
          if (ev.type === "meta") {
            const firstMeta = state.meta === null;
            state.meta = ev;
            setActiveMeta(ev);
            if (ev.chatId && !chatId) {
              setChatId(ev.chatId);
              window.history.replaceState(null, "", `/app/c/${ev.chatId}`);
              window.dispatchEvent(new CustomEvent("aura:chats-changed"));
            }
            if (ev.fallback && state.added) {
              setMessages((prev) => prev.map((m) => (m.id === assistantId ? { ...m, meta: { ...(m.meta ?? {}), model: ev.model, fallback: true } } : m)));
            }
            if (firstMeta) {
              const elapsed = Date.now() - startedAt;
              const toSelecting = Math.max(0, 450 - elapsed);
              setTimeout(() => {
                setPhase("selecting");
                setTimeout(() => {
                  setPhase("using");
                  setTimeout(markReady, 350);
                }, 600);
              }, toSelecting);
            }
          } else if (ev.type === "fontes") {
            state.fontes = ev.fontes;
            if (state.added) setMessages((prev) => prev.map((m) => (m.id === assistantId ? { ...m, meta: { ...(m.meta ?? {}), fontes: ev.fontes } } : m)));
          } else if (ev.type === "delta") {
            state.pending += ev.text;
            flush();
          } else if (ev.type === "etapa") {
            ensureAssistant();
            if (ev.etapa === "conector" && ev.revisor.startsWith("!")) {
              const falhou = ev.revisor.slice(1);
              setMessages((prev) => prev.map((m) => (m.id === assistantId ? { ...m, meta: { ...(m.meta ?? {}), conexoesFalharam: falhou } } : m)));
            } else {
              const tipo = ev.etapa === "conector" ? "conector" : "revisando";
              setMessages((prev) => prev.map((m) => (m.id === assistantId ? { ...m, meta: { ...(m.meta ?? {}), etapa: { tipo, revisor: ev.revisor } } } : m)));
            }
          } else if (ev.type === "acao") {
            ensureAssistant();
            setMessages((prev) => prev.map((m) => (m.id === assistantId ? { ...m, meta: { ...(m.meta ?? {}), acoes: [...(m.meta?.acoes ?? []), ev.acao] } } : m)));
          } else if (ev.type === "reescrever") {
            // A revisão pediu ajustes: some o rascunho e a versão final chega no lugar.
            state.pending = "";
            ensureAssistant();
            setMessages((prev) => prev.map((m) => (m.id === assistantId ? { ...m, content: "", meta: { ...(m.meta ?? {}), etapa: { tipo: "reescrevendo", revisor: ev.revisor } } } : m)));
          } else if (ev.type === "texto") {
            state.pending = "";
            ensureAssistant();
            setMessages((prev) => prev.map((m) => (m.id === assistantId ? { ...m, content: ev.text } : m)));
          } else if (ev.type === "equipe") {
            const { type: _t, ...info } = ev;
            void _t;
            ensureAssistant();
            setMessages((prev) => prev.map((m) => (m.id === assistantId ? { ...m, meta: { ...(m.meta ?? {}), equipe: info, etapa: null } } : m)));
          } else if (ev.type === "done") {
            state.done = ev;
            flush();
          } else if (ev.type === "error") {
            state.error = ev;
            flush();
          }
        });

        if (state.meta) await ready;
        flush();
      } catch (err) {
        if ((err as Error).name === "AbortError") {
          markReady();
        } else {
          console.error("[aura] chat request failed", err);
          setError(descreverErro(t, "failed", t.geral.conexaoPerdida));
        }
      } finally {
        setStatus("idle");
        setStreamingId(null);
        setActiveMeta(null);
        abortRef.current = null;
        avisarUso();
        if (chatId || state.meta?.chatId) window.dispatchEvent(new CustomEvent("aura:chats-changed"));
      }
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [mode, status, chatId, t, idioma, anexos, web, logado, messages, equipe, plugins, conexoes.paraEnviar, economia],
  );

  const stop = () => abortRef.current?.abort();

  const empty = messages.length === 0 && status === "idle";
  const lastAssistantIndex = (() => {
    for (let i = messages.length - 1; i >= 0; i--) if (messages[i].role === "assistant") return i;
    return -1;
  })();

  return (
    <div className="flex h-full flex-col">
      <div ref={scrollerRef} className="min-h-0 flex-1 overflow-y-auto">
        {empty ? (
          <EmptyState
            onPick={(s) => {
              if (s.href) {
                router.push(s.href);
                return;
              }
              setInput(s.prompt ?? "");
              composerRef.current?.querySelector("textarea")?.focus();
            }}
          />
        ) : (
          <div className="mx-auto max-w-chat space-y-8 px-5 py-8">
            {messages.map((m, i) => (
              <Message
                key={m.id}
                message={m}
                streaming={m.id === streamingId && status === "streaming"}
                isLast={i === lastAssistantIndex && i === messages.length - 1}
                busy={status !== "idle"}
                onRegenerate={() => send(lastUserPrompt(), { regenerate: true })}
                onTryAnother={(modelId) => send(lastUserPrompt(), { regenerate: true, mode: modelId })}
                onCompare={() => {
                  let q = "";
                  for (let k = i - 1; k >= 0; k--) if (messages[k].role === "user") { q = messages[k].content; break; }
                  router.push(`/app/compare?q=${encodeURIComponent(q.slice(0, 4000))}`);
                }}
              />
            ))}
            {perguntas && status === "idle" && (
              <PerguntasEquipe
                dados={perguntas}
                onResponder={(respostas) => {
                  const p = perguntas;
                  setPerguntas(null);
                  send(respostas ? `${p.prompt}\n\n${t.equipe.respostas}:\n${respostas}` : p.prompt, { seguir: true, substituir: true });
                }}
              />
            )}
            {status === "routing" && <RoutingIndicator phase={phase} model={activeMeta?.model ?? null} mode={activeMeta?.mode} />}
            {error && (
              <div role="alert" className="fade-in flex flex-col gap-3 rounded-2xl border border-red-400/30 bg-red-400/[0.06] p-4 sm:flex-row sm:items-center">
                <AlertTriangle size={18} className="shrink-0 text-red-300" aria-hidden="true" />
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-medium">{error.title}</p>
                  <p className="text-sm text-muted">{[error.message !== error.title ? error.message : null, error.suggestion].filter(Boolean).join(" ")}</p>
                </div>
                <div className="flex flex-wrap gap-2">
                  {error.retryable && (
                    <button onClick={() => send(lastPromptRef.current, { regenerate: true })} className="rounded-lg border border-ink/15 px-3 py-1.5 text-sm hover:bg-ink/[0.06]">
                      {t.chat.tentarDeNovo}
                    </button>
                  )}
                  {(error.code === "model_unavailable" || error.code === "rate_limit" || error.code === "provider_error" || error.code === "timeout" || error.code === "empty") && mode !== "auto" ? (
                    <button onClick={() => { setMode("auto"); send(lastPromptRef.current, { regenerate: true, mode: "auto" }); }} className="rounded-lg bg-aura-gradient px-3 py-1.5 text-sm text-white">
                      {t.chat.deixarAuraEscolher}
                    </button>
                  ) : null}
                  {error.code === "context_length" && (
                    <button onClick={() => router.push("/app")} className="rounded-lg bg-aura-gradient px-3 py-1.5 text-sm text-white">
                      {t.chat.novoChat}
                    </button>
                  )}
                  {(error.code === "guest_limit" || (!logado && (error.code === "plan_required" || error.code === "daily_limit"))) && (
                    <button onClick={() => router.push(`/login?next=${encodeURIComponent(window.location.pathname)}`)} className="rounded-lg bg-aura-gradient px-3 py-1.5 text-sm text-white">
                      {tn.chat.criarConta}
                    </button>
                  )}
                  {logado && (error.code === "plan_required" || error.code === "daily_limit") && (
                    <button onClick={() => router.push("/app/upgrade")} className="rounded-lg bg-aura-gradient px-3 py-1.5 text-sm text-white">
                      {tn.chat.verPlanos}
                    </button>
                  )}
                  {logado && (error.code === "monthly_limit" || error.code === "premium_quota") && (
                    <button onClick={() => router.push("/app/settings#pacote")} className="rounded-lg bg-aura-gradient px-3 py-1.5 text-sm text-white">
                      {tn.barra.pacote}
                    </button>
                  )}
                  {error.code === "unauthorized" && (
                    <button onClick={() => router.push(`/login?next=${encodeURIComponent(window.location.pathname)}`)} className="rounded-lg bg-aura-gradient px-3 py-1.5 text-sm text-white">
                      {t.chat.entrar}
                    </button>
                  )}
                </div>
              </div>
            )}
            <div ref={bottomRef} />
          </div>
        )}
      </div>

      <div ref={composerRef} className="safe-bottom shrink-0 px-3 pb-3 pt-2 sm:px-5 sm:pb-5">
        <div className="mx-auto max-w-chat">
          <AvisoAura className="mb-2" />
          <Composer
            value={input}
            onChange={setInput}
            onSend={() => send(input)}
            onStop={stop}
            busy={status !== "idle"}
            mode={mode}
            onModeChange={setMode}
            autoFocus
            anexos={anexos}
            onAnexar={anexar}
            onConectar={conectar}
            onRemoverAnexo={(id) => setAnexos((a) => a.filter((x) => x.id !== id))}
            web={web}
            onWeb={setWeb}
            {...(logado ? { equipe, onEquipe: setEquipe } : {})}
          />
          <BarraPlano className="mt-2" />
          <p className="mt-2 hidden text-center text-[11px] text-muted sm:block">
            {t.chat.aviso}
          </p>
        </div>
      </div>
    </div>
  );
}
