"use client";

/**
 * Chat da Aura no site (sem login), em duas formas:
 * - "topo": caixa grande na primeira dobra da página inicial (como Perplexity e use.ai);
 * - "flutuante": botão no canto que abre a conversa em qualquer página.
 * Cada resposta mostra, ao vivo, a escolha real do roteador da Aura (Raio-X). Servidor: app/api/demo/route.ts.
 */
import { useEffect, useRef, useState, type FormEvent, type KeyboardEvent } from "react";
import Link from "next/link";
import { ArrowUp, Check, Loader2, RotateCcw, Sparkles, X } from "lucide-react";
import AuraMark from "@/components/brand/AuraMark";
import CorujaAura, { type EstadoCoruja } from "@/components/brand/CorujaAura";
import dynamic from "next/dynamic";
import { idioma, type Lang } from "@/lib/idiomas";
import { caminho } from "@/lib/rotas";
import type { PaginasCopy } from "@/lib/paginas-copy";

/** O leitor de formatação só baixa quando chega a primeira resposta. */
const Markdown = dynamic(() => import("@/components/ui/Markdown"));

type TextoChat = PaginasCopy["chat"];

type Rota = { motivo: string; ideal: { nome: string; empresa: string }; usado: { nome: string; empresa: string } | null; fonte: "faq" | "ia" | "demo" };
type Msg = { role: "user" | "assistant"; content: string; rota?: Rota; ms?: number; passo?: number; erro?: boolean };

const CHAVE_RESTANTES = "aura-demo-restantes";

function useChat(lang: Lang, erro: string) {
  const [msgs, setMsgs] = useState<Msg[]>([]);
  const [ocupado, setOcupado] = useState(false);
  const [restantes, setRestantes] = useState<number | null>(null);
  const [limite, setLimite] = useState(false);

  useEffect(() => {
    const r = sessionStorage.getItem(CHAVE_RESTANTES);
    if (r !== null) setRestantes(Number(r));
  }, []);

  const atualizar = (fn: (m: Msg) => Msg) => setMsgs((lista) => [...lista.slice(0, -1), fn(lista[lista.length - 1])]);

  async function enviar(texto: string) {
    const pergunta = texto.trim().slice(0, 1200);
    if (!pergunta || ocupado || limite) return;
    const historico = [...msgs.filter((m) => !m.erro).map(({ role, content }) => ({ role, content })), { role: "user" as const, content: pergunta }].slice(-8);
    setMsgs((l) => [...l, { role: "user", content: pergunta }, { role: "assistant", content: "", passo: 0 }]);
    setOcupado(true);
    const t0 = performance.now();
    // Os passos aparecem um a um (no mínimo ~0,7 s), para a pessoa ver a Aura "pensando"
    const passo1 = setTimeout(() => atualizar((m) => ({ ...m, passo: Math.max(m.passo ?? 0, 1) })), 350);
    try {
      const res = await fetch("/api/demo", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ lang, mensagens: historico }),
      });
      if (res.status === 429) {
        setLimite(true);
        setRestantes(0);
        sessionStorage.setItem(CHAVE_RESTANTES, "0");
        setMsgs((l) => l.slice(0, -1));
        return;
      }
      if (!res.ok || !res.body) throw new Error(String(res.status));
      const leitor = res.body.getReader();
      const dec = new TextDecoder();
      let resto = "";
      for (;;) {
        const { value, done } = await leitor.read();
        if (done) break;
        resto += dec.decode(value, { stream: true });
        const linhas = resto.split("\n");
        resto = linhas.pop() ?? "";
        for (const linha of linhas) {
          if (!linha.trim()) continue;
          const ev = JSON.parse(linha);
          if (ev.tipo === "rota") {
            const espera = Math.max(0, 700 - (performance.now() - t0));
            await new Promise((r) => setTimeout(r, espera));
            atualizar((m) => ({ ...m, rota: ev, passo: 2 }));
          } else if (ev.tipo === "texto") atualizar((m) => ({ ...m, content: m.content + ev.t, passo: 3 }));
          else if (ev.tipo === "fim") {
            atualizar((m) => ({ ...m, ms: ev.ms, passo: 3 }));
            setRestantes(ev.restantes);
            sessionStorage.setItem(CHAVE_RESTANTES, String(ev.restantes));
            if (ev.restantes <= 0) setLimite(true);
          }
        }
      }
    } catch {
      atualizar((m) => ({ ...m, erro: true, passo: 3, content: erro }));
    } finally {
      clearTimeout(passo1);
      setOcupado(false);
    }
  }

  return { msgs, ocupado, restantes, limite, enviar, limpar: () => setMsgs([]) };
}

/** Estado da coruja pelo momento da conversa: digitando → ouvindo; esperando → pensando; resposta chegando → falando. */
function estadoDaCoruja(chat: ReturnType<typeof useChat>, digitando: boolean): EstadoCoruja {
  if (chat.ocupado) return chat.msgs[chat.msgs.length - 1]?.content ? "falando" : "pensando";
  return digitando ? "ouvindo" : "parada";
}

function Passos({ m, t }: { m: Msg; t: TextoChat }) {
  const passo = m.passo ?? 0;
  const itens = [t.passos[0], t.passos[1], m.rota ? (m.rota.fonte === "faq" ? t.fonteFaq : `${t.passos[2]} ${m.rota.ideal.nome}`) : t.passos[2]];
  if (passo >= 3 && m.content) return null;
  return (
    <ul className="grid gap-1.5 text-xs text-muted" aria-live="polite">
      {itens.map((txt, i) =>
        i <= passo ? (
          <li key={i} className="fade-in flex items-center gap-2">
            {i < passo || (i === 2 && m.rota) ? <Check size={13} className="text-sky" aria-hidden="true" /> : <Loader2 size={13} className="animate-spin text-sky" aria-hidden="true" />}
            {txt}
          </li>
        ) : null,
      )}
    </ul>
  );
}

function RaioX({ m, lang, t }: { m: Msg; lang: Lang; t: TextoChat }) {
  if (!m.rota || m.ms === undefined) return null;
  const r = m.rota;
  return (
    <div className="fade-in mt-3 rounded-xl border border-primary/25 bg-primary/5 px-3 py-2 text-xs text-muted">
      <p className="flex flex-wrap items-center gap-x-2 gap-y-1">
        <span className="rounded-full bg-primary/15 px-2 py-0.5 font-semibold text-sky">{t.raioX}</span>
        {r.fonte !== "faq" && (
          <>
            <span>
              {t.idealPro} <strong className="text-text">{r.ideal.nome}</strong> ({r.ideal.empresa})
            </span>
            <span aria-hidden="true">·</span>
          </>
        )}
        <span>{(m.ms / 1000).toLocaleString(idioma(lang).tag, { maximumFractionDigits: 1 })} s</span>
      </p>
      <p className="mt-1">{r.motivo}</p>
      {r.usado && r.usado.nome !== r.ideal.nome && (
        <p className="mt-1">
          {t.respondeuAgora}: {r.usado.nome}.
        </p>
      )}
    </div>
  );
}

function Conversa({ lang, t, chat, compacto, aoDigitar }: { lang: Lang; t: TextoChat; chat: ReturnType<typeof useChat>; compacto?: boolean; aoDigitar?: (v: boolean) => void }) {
  const [texto, setTexto] = useState("");
  useEffect(() => aoDigitar?.(texto.trim().length > 0), [texto, aoDigitar]);
  const fim = useRef<HTMLDivElement>(null);
  const campo = useRef<HTMLTextAreaElement>(null);
  const precos = caminho({ pagina: "precos" }, lang);

  useEffect(() => {
    const caixa = fim.current?.parentElement;
    if (caixa) caixa.scrollTop = caixa.scrollHeight;
  }, [chat.msgs]);

  const mandar = (e?: FormEvent) => {
    e?.preventDefault();
    chat.enviar(texto);
    setTexto("");
  };
  const tecla = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) mandar(e as unknown as FormEvent);
  };

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className={`min-h-0 flex-1 space-y-4 overflow-y-auto px-4 py-4 ${compacto ? "" : "max-h-[420px]"}`}>
        {chat.msgs.length === 0 && (
          <div className="grid gap-2">
            {t.sugestoes.map((s) => (
              <button
                key={s}
                type="button"
                onClick={() => chat.enviar(s)}
                className="rounded-xl border border-line bg-bg/40 px-3 py-2 text-left text-sm text-muted transition-colors hover:border-primary/40 hover:text-text"
              >
                <Sparkles size={13} className="mr-1.5 inline text-sky" aria-hidden="true" />
                {s}
              </button>
            ))}
          </div>
        )}
        {chat.msgs.map((m, i) =>
          m.role === "user" ? (
            <p key={i} className="ml-auto w-fit max-w-[85%] whitespace-pre-wrap rounded-2xl rounded-br-md bg-primary px-3.5 py-2.5 text-sm text-white">
              <span className="sr-only">{t.voce}: </span>
              {m.content}
            </p>
          ) : (
            <div key={i} className="flex gap-2.5">
              <AuraMark size={22} spinning={chat.ocupado && i === chat.msgs.length - 1} className="mt-0.5" />
              <div className="min-w-0 flex-1 text-sm">
                <Passos m={m} t={t} />
                {m.content && (
                  <div className={`md leading-relaxed ${m.erro ? "text-muted" : "text-text"}`}>
                    <Markdown>{m.content}</Markdown>
                  </div>
                )}
                <RaioX m={m} lang={lang} t={t} />
              </div>
            </div>
          ),
        )}
        {chat.limite && (
          <div className="fade-in rounded-2xl border border-primary/30 bg-primary/10 p-4 text-sm">
            <p>{t.limite}</p>
            <div className="mt-3 flex flex-wrap gap-2">
              <Link href="/app" className="inline-flex h-9 items-center rounded-lg bg-primary px-3 font-medium text-white hover:bg-primary/90">
                {t.continuar}
              </Link>
              <Link href="/login?next=/app" className="inline-flex h-9 items-center rounded-lg border border-line px-3 font-medium hover:bg-ink/5">
                {t.criarConta}
              </Link>
              <Link href={precos} className="inline-flex h-9 items-center rounded-lg border border-line px-3 font-medium hover:bg-ink/5">
                {t.verPlanos}
              </Link>
            </div>
          </div>
        )}
        <div ref={fim} />
      </div>

      <form onSubmit={mandar} className="border-t border-line p-3">
        <div className="flex items-end gap-2 rounded-2xl border border-line-strong bg-bg/60 p-2 focus-within:border-primary/60 focus-within:ring-2 focus-within:ring-primary/20">
          <label htmlFor={`pergunta-${compacto ? "f" : "t"}`} className="sr-only">
            {t.placeholder}
          </label>
          <textarea
            id={`pergunta-${compacto ? "f" : "t"}`}
            ref={campo}
            value={texto}
            onChange={(e) => setTexto(e.target.value)}
            onKeyDown={tecla}
            rows={1}
            maxLength={1200}
            disabled={chat.limite}
            placeholder={t.placeholder}
            className="max-h-32 min-h-[40px] flex-1 resize-none bg-transparent px-2 py-2 text-[15px] outline-none placeholder:text-muted/90 disabled:opacity-50"
          />
          <button
            type="submit"
            disabled={!texto.trim() || chat.ocupado || chat.limite}
            aria-label={t.enviar}
            className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-aura-gradient text-white transition-opacity disabled:opacity-40"
          >
            {chat.ocupado ? <Loader2 size={18} className="animate-spin" aria-hidden="true" /> : <ArrowUp size={18} aria-hidden="true" />}
          </button>
        </div>
        <p className="mt-2 flex flex-wrap items-center justify-between gap-2 px-1 text-[11px] text-muted">
          <span>{t.aviso}</span>
          {chat.restantes !== null && <span className="font-medium text-sky">{chat.restantes === 1 ? t.restante1 : t.restantesN.replace("{n}", String(chat.restantes))}</span>}
        </p>
      </form>
    </div>
  );
}

/** Caixa de chat da primeira dobra. */
/** `t` vem do servidor (PAGINAS_COPY[lang].chat): assim o navegador não baixa os textos de todos os idiomas. */
export function ChatTopo({ lang, t }: { lang: Lang; t: TextoChat }) {
  const chat = useChat(lang, t.erro);
  const [digitando, setDigitando] = useState(false);
  return (
    <section aria-label={t.titulo} className="relative overflow-hidden rounded-4xl border border-line bg-surface/80 shadow-elev backdrop-blur-xl">
      <div className="pointer-events-none absolute -right-24 -top-24 h-64 w-64 rounded-full bg-primary/25 blur-3xl" aria-hidden="true" />
      <header className="relative flex items-center justify-between gap-3 border-b border-line px-4 py-3">
        <div className="flex items-center gap-2.5">
          <CorujaAura tamanho={40} estado={estadoDaCoruja(chat, digitando)} className="-my-1" />
          <div>
            <p className="text-sm font-semibold">{t.titulo}</p>
            <p className="text-xs text-muted">{t.sub}</p>
          </div>
        </div>
        {chat.msgs.length > 0 && (
          <button type="button" onClick={chat.limpar} aria-label={t.nova} title={t.nova} className="rounded-lg p-2 text-muted hover:bg-ink/5 hover:text-text">
            <RotateCcw size={16} aria-hidden="true" />
          </button>
        )}
      </header>
      <div className="relative flex min-h-[360px] flex-col">
        <Conversa lang={lang} t={t} chat={chat} aoDigitar={setDigitando} />
      </div>
    </section>
  );
}

/** Botão flutuante no canto da tela, em todas as páginas. `depoisDe` = só aparece depois de rolar X px. */
export function ChatFlutuante({ lang, t, depoisDe = 0 }: { lang: Lang; t: TextoChat; depoisDe?: number }) {
  const chat = useChat(lang, t.erro);
  const [aberto, setAberto] = useState(false);
  const [digitando, setDigitando] = useState(false);
  const [visivel, setVisivel] = useState(depoisDe === 0);

  useEffect(() => {
    if (depoisDe === 0) return;
    const ver = () => setVisivel(window.scrollY > depoisDe);
    ver();
    window.addEventListener("scroll", ver, { passive: true });
    return () => window.removeEventListener("scroll", ver);
  }, [depoisDe]);

  useEffect(() => {
    if (!aberto) return;
    const esc = (e: globalThis.KeyboardEvent) => e.key === "Escape" && setAberto(false);
    document.addEventListener("keydown", esc);
    return () => document.removeEventListener("keydown", esc);
  }, [aberto]);

  if (!visivel && !aberto) return null;
  return (
    <>
      {aberto && (
        <div
          role="dialog"
          aria-modal="false"
          aria-label={t.abrir}
          className="fade-up fixed inset-x-3 bottom-24 z-50 flex h-[min(600px,calc(100svh-8rem))] flex-col overflow-hidden rounded-3xl border border-line bg-surface shadow-elev sm:inset-x-auto sm:right-5 sm:w-[400px]"
        >
          <header className="flex items-center justify-between gap-3 border-b border-line bg-aura-gradient px-4 py-3 text-white">
            <div className="flex items-center gap-2.5">
              <span className="grid h-11 w-11 place-items-center rounded-full bg-white/15">
                <CorujaAura tamanho={38} estado={estadoDaCoruja(chat, digitando)} />
              </span>
              <div>
                <p className="text-sm font-semibold">Aura</p>
                <p className="text-xs text-blue-100">{t.sub}</p>
              </div>
            </div>
            <div className="flex items-center">
              {chat.msgs.length > 0 && (
                <button type="button" onClick={chat.limpar} aria-label={t.nova} title={t.nova} className="rounded-lg p-2 text-blue-100 hover:bg-white/10 hover:text-white">
                  <RotateCcw size={16} aria-hidden="true" />
                </button>
              )}
              <button type="button" onClick={() => setAberto(false)} aria-label={t.fechar} className="rounded-lg p-2 text-blue-100 hover:bg-white/10 hover:text-white">
                <X size={18} aria-hidden="true" />
              </button>
            </div>
          </header>
          <Conversa lang={lang} t={t} chat={chat} compacto aoDigitar={setDigitando} />
        </div>
      )}
      <button
        type="button"
        onClick={() => setAberto((v) => !v)}
        aria-expanded={aberto}
        aria-label={aberto ? t.fechar : t.abrir}
        className="group fade-in fixed bottom-5 right-5 z-50 flex h-14 items-center gap-2 rounded-full bg-aura-gradient pl-2 pr-5 font-medium text-white shadow-glow transition-transform hover:scale-[1.03]"
      >
        {aberto ? (
          <span className="grid h-11 w-11 place-items-center"><X size={20} aria-hidden="true" /></span>
        ) : (
          /* A coruja "sai" do botão: maior que ele, com o chapéu passando da borda. */
          <span className="relative -mt-5 grid h-14 w-12 place-items-end transition-transform group-hover:-translate-y-1">
            <CorujaAura tamanho={54} />
          </span>
        )}
        <span className="hidden sm:inline">{aberto ? t.fechar : t.abrir}</span>
      </button>
    </>
  );
}
