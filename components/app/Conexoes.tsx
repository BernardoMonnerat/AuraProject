"use client";

import { useCallback, useEffect, useState } from "react";
import { Check, ExternalLink, KeyRound, Loader2, LogIn, Plug, ShieldCheck, Trash2, X } from "lucide-react";
import { MAX_CONEXOES_ATIVAS, SERVICOS, servicoPorId, type ConexaoPublica, type ServicoConexao } from "@/lib/conexoes";
import { useIdioma } from "./Idioma";
import { cn } from "@/lib/utils";

const TXT = {
  pt: {
    titulo: "Conexões com seus serviços",
    sub: "Ligue a Aura às ferramentas que você já usa. No chat, ela consulta seus dados de verdade e, quando for mudar algo (criar, enviar, apagar), mostra um botão para você confirmar antes.",
    como: "Como funciona",
    passos: [
      "Clique em Conectar. Nos serviços com login, você entra na conta do próprio serviço e autoriza a Aura. Na Brevo, cole a chave de API.",
      "No chat, abra Conectores e ligue as conexões que a Aura pode usar naquela conversa.",
      "Peça normalmente: “quantas pessoas abriram a última campanha?”, “cria uma página no Notion com essa ata”.",
      "Consultas acontecem sozinhas. Qualquer mudança espera o seu “Confirmar”.",
    ],
    seguro: "Suas senhas e chaves ficam cifradas no servidor da Aura e nunca aparecem na tela. Você desconecta quando quiser.",
    conectar: "Conectar",
    conectado: "Conectado",
    reconectar: "Reconectar",
    desconectar: "Desconectar",
    emBreve: "Em breve",
    breveDica: "Precisa de um cadastro da Aura no serviço, que ainda está em andamento.",
    chave: "Chave de API",
    ondeChave: "Onde pegar a chave",
    salvar: "Conectar",
    cancelar: "Cancelar",
    url: "Endereço do servidor MCP",
    token: "Chave ou token (se o serviço pedir)",
    persDica: "Se o servidor tiver login, a Aura abre a tela de login dele.",
    semBanco: "As conexões ficam disponíveis quando a Aura estiver com o banco de dados ligado.",
    conta: "Entre na sua conta para conectar serviços.",
    ok: (s: string) => `${s} conectado. Ligue no chat em Conectores.`,
    erros: {
      chave: "Essa chave não funcionou. Confira e tente de novo.",
      endereco: "Esse endereço não parece certo (precisa começar com https://).",
      servico: "O serviço não respondeu como esperado. Tente de novo em instantes.",
      expirou: "O login demorou demais. Tente conectar de novo.",
      negado: "Você não autorizou a Aura no serviço.",
      limite: "Você chegou ao limite de 20 conexões.",
      devagar: "Muitas tentativas seguidas. Espere um pouco.",
      conta: "Entre na sua conta para conectar serviços.",
      sem_banco: "As conexões ficam disponíveis quando a Aura estiver com o banco de dados ligado.",
      falhou: "Não deu certo agora. Tente de novo.",
    } as Record<string, string>,
    chatTitulo: "Usar nesta conversa",
    chatNenhum: "Nenhum serviço conectado ainda.",
    chatMax: `Até ${MAX_CONEXOES_ATIVAS} ao mesmo tempo.`,
    consultando: (s: string) => `Consultando ${s}…`,
    falhouUsar: (s: string) => `Não deu para usar ${s} agora. Reconecte em Conectores.`,
    acaoTitulo: (s: string) => `A Aura quer fazer isto no ${s}`,
    confirmar: "Confirmar",
    recusar: "Não fazer",
    feito: "Feito.",
    recusado: "Não foi feito.",
    detalhes: "Ver os dados",
  },
  en: {
    titulo: "Connections to your services",
    sub: "Connect Aura to the tools you already use. In the chat it checks your real data and, before changing anything (create, send, delete), shows a button for you to confirm.",
    como: "How it works",
    passos: [
      "Click Connect. For services with sign-in, you sign in to the service itself and authorize Aura. For Brevo, paste the API key.",
      "In the chat, open Connectors and turn on the connections Aura may use in that conversation.",
      "Ask normally: “how many people opened the last campaign?”, “create a Notion page with these notes”.",
      "Lookups happen on their own. Any change waits for your “Confirm”.",
    ],
    seguro: "Your passwords and keys are encrypted on Aura's server and never shown on screen. Disconnect any time.",
    conectar: "Connect",
    conectado: "Connected",
    reconectar: "Reconnect",
    desconectar: "Disconnect",
    emBreve: "Coming soon",
    breveDica: "Needs Aura to be registered with the service, which is in progress.",
    chave: "API key",
    ondeChave: "Where to get the key",
    salvar: "Connect",
    cancelar: "Cancel",
    url: "MCP server address",
    token: "Key or token (if the service asks)",
    persDica: "If the server has a sign-in, Aura opens its sign-in page.",
    semBanco: "Connections become available once Aura's database is turned on.",
    conta: "Sign in to connect services.",
    ok: (s: string) => `${s} connected. Turn it on in the chat under Connectors.`,
    erros: {
      chave: "That key didn't work. Check it and try again.",
      endereco: "That address doesn't look right (it must start with https://).",
      servico: "The service didn't answer as expected. Try again shortly.",
      expirou: "The sign-in took too long. Try connecting again.",
      negado: "You didn't authorize Aura in the service.",
      limite: "You reached the limit of 20 connections.",
      devagar: "Too many attempts in a row. Wait a moment.",
      conta: "Sign in to connect services.",
      sem_banco: "Connections become available once Aura's database is turned on.",
      falhou: "That didn't work. Try again.",
    } as Record<string, string>,
    chatTitulo: "Use in this chat",
    chatNenhum: "No service connected yet.",
    chatMax: `Up to ${MAX_CONEXOES_ATIVAS} at a time.`,
    consultando: (s: string) => `Checking ${s}…`,
    falhouUsar: (s: string) => `Couldn't use ${s} now. Reconnect it under Connectors.`,
    acaoTitulo: (s: string) => `Aura wants to do this in ${s}`,
    confirmar: "Confirm",
    recusar: "Don't do it",
    feito: "Done.",
    recusado: "Not done.",
    detalhes: "See the data",
  },
};
export const textoConexoes = (lang: "pt" | "en") => TXT[lang];

// ---------------------------------------------------------------- dados

const CHAVE_ATIVAS = "aura.conexoes.ativas";
const EVENTO = "aura-conexoes";

/** Conexões da conta (do servidor) e quais estão ligadas no chat (neste navegador). */
export function useConexoes(ligado = true) {
  const [lista, setLista] = useState<ConexaoPublica[]>([]);
  const [estado, setEstado] = useState<"carregando" | "ok" | "sem_banco" | "conta">("carregando");
  const [ativas, setAtivas] = useState<string[]>([]);
  const carregar = useCallback(async () => {
    try {
      const r = await fetch("/api/conexoes", { cache: "no-store" });
      const j = (await r.json().catch(() => ({}))) as { conexoes?: ConexaoPublica[]; erro?: string };
      if (r.ok) {
        setLista(j.conexoes ?? []);
        setEstado("ok");
      } else setEstado(j.erro === "conta" ? "conta" : "sem_banco");
    } catch {
      setEstado("sem_banco");
    }
  }, []);
  useEffect(() => {
    const ler = () => {
      try {
        const v = JSON.parse(localStorage.getItem(CHAVE_ATIVAS) ?? "[]");
        setAtivas(Array.isArray(v) ? v.filter((x) => typeof x === "string").slice(0, MAX_CONEXOES_ATIVAS) : []);
      } catch {
        setAtivas([]);
      }
    };
    ler();
    if (ligado) void carregar();
    window.addEventListener(EVENTO, ler);
    return () => window.removeEventListener(EVENTO, ler);
  }, [carregar, ligado]);
  const alternar = useCallback((id: string) => {
    let novo: string[] = [];
    setAtivas((a) => {
      novo = a.includes(id) ? a.filter((x) => x !== id) : a.length >= MAX_CONEXOES_ATIVAS ? a : [...a, id];
      return novo;
    });
    setTimeout(() => {
      localStorage.setItem(CHAVE_ATIVAS, JSON.stringify(novo));
      window.dispatchEvent(new Event(EVENTO));
    });
  }, []);
  /** Ligadas que ainda existem e funcionam (o que vai junto da mensagem). */
  const paraEnviar = ativas.filter((id) => lista.some((c) => c.id === id && c.estado === "ok"));
  return { lista, estado, ativas, alternar, paraEnviar, recarregar: carregar };
}

// ---------------------------------------------------------------- tela de conectores

function Sigla({ s, className }: { s: ServicoConexao; className?: string }) {
  return (
    <span className={cn("grid shrink-0 place-items-center rounded-lg font-bold text-white", className ?? "h-9 w-9 text-[11px]")} style={{ background: s.cor }}>
      {s.sigla}
    </span>
  );
}

export function PainelConexoes() {
  const lang = useIdioma();
  const t = TXT[lang];
  const c = useConexoes();
  const [aviso, setAviso] = useState<{ ok: boolean; texto: string } | null>(null);
  const [form, setForm] = useState<ServicoConexao | null>(null);
  const [chave, setChave] = useState("");
  const [url, setUrl] = useState("");
  const [enviando, setEnviando] = useState(false);

  useEffect(() => {
    const q = new URLSearchParams(window.location.search);
    const ok = q.get("conectado");
    const erro = q.get("conexao_erro");
    if (ok) setAviso({ ok: true, texto: t.ok(servicoPorId(ok)?.nome ?? ok) });
    else if (erro) setAviso({ ok: false, texto: t.erros[erro] ?? t.erros.falhou });
    if (ok || erro) window.history.replaceState(null, "", window.location.pathname);
  }, [t]);

  const desconectar = async (id: string) => {
    await fetch(`/api/conexoes?id=${id}`, { method: "DELETE" });
    void c.recarregar();
  };

  const conectarChave = async () => {
    if (!form) return;
    setEnviando(true);
    try {
      const corpo = form.id === "personalizado" ? { servico: "personalizado", url: url.trim(), token: chave.trim() || undefined } : { servico: form.id, chave: chave.trim() };
      const r = await fetch("/api/conexoes", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(corpo) });
      const j = (await r.json().catch(() => ({}))) as { erro?: string; login?: boolean };
      if (j.login) {
        window.location.href = `/api/conexoes/login?servico=personalizado&url=${encodeURIComponent(url.trim())}`;
        return;
      }
      if (!r.ok) setAviso({ ok: false, texto: t.erros[j.erro ?? ""] ?? t.erros.falhou });
      else {
        setAviso({ ok: true, texto: t.ok(form.nome) });
        setForm(null);
        setChave("");
        setUrl("");
        void c.recarregar();
      }
    } finally {
      setEnviando(false);
    }
  };

  const disponiveis = SERVICOS.filter((s) => s.tipo !== "app");
  const breve = SERVICOS.filter((s) => s.tipo === "app");
  const desligado = c.estado === "sem_banco" || c.estado === "conta";

  return (
    <section className="mb-10" aria-labelledby="conexoes-titulo">
      <h2 id="conexoes-titulo" className="text-lg font-semibold">{t.titulo}</h2>
      <p className="mt-1 max-w-3xl text-sm text-muted">{t.sub}</p>

      <details className="mt-4 max-w-3xl rounded-2xl border border-line bg-surface p-4">
        <summary className="cursor-pointer text-sm font-medium">{t.como}</summary>
        <ol className="mt-3 list-decimal space-y-1.5 pl-5 text-sm text-muted">
          {t.passos.map((p) => (
            <li key={p}>{p}</li>
          ))}
        </ol>
        <p className="mt-3 flex items-start gap-2 text-xs text-muted">
          <ShieldCheck size={14} className="mt-0.5 shrink-0 text-primary" /> {t.seguro}
        </p>
      </details>

      {aviso && (
        <div role="status" className={cn("mt-4 flex max-w-3xl items-start gap-2 rounded-xl border px-3 py-2 text-sm", aviso.ok ? "border-emerald-500/40 bg-emerald-500/10" : "border-red-500/40 bg-red-500/10")}>
          {aviso.ok ? <Check size={16} className="mt-0.5 text-emerald-500" /> : <X size={16} className="mt-0.5 text-red-500" />}
          <span className="flex-1">{aviso.texto}</span>
          <button type="button" onClick={() => setAviso(null)} aria-label={t.cancelar} className="text-muted hover:text-text">
            <X size={14} />
          </button>
        </div>
      )}
      {desligado && <p className="mt-4 max-w-3xl rounded-xl border border-line bg-surface px-3 py-2 text-sm text-muted">{c.estado === "conta" ? t.conta : t.semBanco}</p>}

      <ul className="mt-5 grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
        {disponiveis.map((s) => {
          const minhas = c.lista.filter((x) => x.servico === s.id);
          const ok = minhas.find((x) => x.estado === "ok");
          return (
            <li key={s.id} className="flex flex-col rounded-2xl border border-line bg-surface p-4">
              <div className="flex items-center gap-3">
                <Sigla s={s} />
                <div className="min-w-0 flex-1">
                  <p className="truncate font-medium">{s.nome}</p>
                  {ok && <p className="flex items-center gap-1 text-xs text-emerald-500"><Check size={12} /> {t.conectado}{ok.nome && ok.nome !== s.nome ? ` · ${ok.nome}` : ""}</p>}
                </div>
              </div>
              <p className="mt-2 flex-1 text-sm text-muted">{s.descricao[lang]}</p>
              <div className="mt-3 flex flex-wrap gap-2">
                {(!ok || s.tipo === "personalizado") && (
                  <button
                    type="button"
                    disabled={desligado}
                    onClick={() => (s.tipo === "oauth" ? (window.location.href = `/api/conexoes/login?servico=${s.id}`) : (setForm(s), setChave(""), setUrl("")))}
                    className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-primary px-3 text-xs font-medium text-white hover:brightness-110 disabled:opacity-40"
                  >
                    {s.tipo === "oauth" ? <LogIn size={13} /> : <KeyRound size={13} />} {minhas.some((x) => x.estado === "erro") ? t.reconectar : t.conectar}
                  </button>
                )}
                {minhas.map((x) => (
                  <button key={x.id} type="button" onClick={() => desconectar(x.id)} className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-line px-3 text-xs text-muted hover:text-red-500">
                    <Trash2 size={12} /> {t.desconectar}{s.tipo === "personalizado" ? ` ${x.nome}` : ""}
                  </button>
                ))}
              </div>
            </li>
          );
        })}
      </ul>

      <h3 className="mt-8 text-sm font-medium text-muted">{t.emBreve}</h3>
      <ul className="mt-3 grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
        {breve.map((s) => (
          <li key={s.id} className="flex items-center gap-3 rounded-2xl border border-dashed border-line p-3 opacity-70">
            <Sigla s={s} />
            <div className="min-w-0">
              <p className="text-sm font-medium">{s.nome}</p>
              <p className="text-xs text-muted">{t.breveDica}</p>
            </div>
          </li>
        ))}
      </ul>

      {form && (
        <div role="dialog" aria-modal="true" aria-label={form.nome} className="fixed inset-0 z-50 grid place-items-center bg-black/50 p-4" onClick={(e) => e.target === e.currentTarget && setForm(null)}>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void conectarChave();
            }}
            className="w-full max-w-md rounded-2xl border border-line bg-elevated p-5 shadow-elev"
          >
            <div className="flex items-center gap-3">
              <Sigla s={form} />
              <p className="font-semibold">{form.nome}</p>
            </div>
            {form.id === "personalizado" && (
              <label className="mt-4 block text-sm">
                {t.url}
                <input required type="url" value={url} onChange={(e) => setUrl(e.target.value.slice(0, 500))} placeholder="https://…/mcp" className="mt-1 w-full rounded-lg border border-line bg-bg px-3 py-2 text-sm outline-none focus:border-primary" />
              </label>
            )}
            <label className="mt-4 block text-sm">
              {form.id === "personalizado" ? t.token : t.chave}
              <input
                required={form.id !== "personalizado"}
                type="password"
                autoComplete="off"
                value={chave}
                onChange={(e) => setChave(e.target.value.slice(0, 4000))}
                className="mt-1 w-full rounded-lg border border-line bg-bg px-3 py-2 font-mono text-sm outline-none focus:border-primary"
              />
            </label>
            {form.ondeChave && (
              <a href={form.ondeChave} target="_blank" rel="noreferrer" className="mt-2 inline-flex items-center gap-1 text-xs text-primary hover:underline">
                {t.ondeChave} <ExternalLink size={11} />
              </a>
            )}
            {form.id === "personalizado" && <p className="mt-2 text-xs text-muted">{t.persDica}</p>}
            <p className="mt-3 flex items-start gap-2 text-xs text-muted">
              <ShieldCheck size={13} className="mt-0.5 shrink-0 text-primary" /> {t.seguro}
            </p>
            <div className="mt-4 flex justify-end gap-2">
              <button type="button" onClick={() => setForm(null)} className="h-9 rounded-lg px-3 text-sm text-muted hover:text-text">{t.cancelar}</button>
              <button type="submit" disabled={enviando} className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-primary px-4 text-sm font-medium text-white disabled:opacity-50">
                {enviando && <Loader2 size={14} className="animate-spin" />} {t.salvar}
              </button>
            </div>
          </form>
        </div>
      )}
    </section>
  );
}

// ---------------------------------------------------------------- no chat

/** Lista para o botão Conectores do chat: liga e desliga as conexões nesta conversa. */
export function ConexoesNoChat() {
  const lang = useIdioma();
  const t = TXT[lang];
  const c = useConexoes();
  const ok = c.lista.filter((x) => x.estado === "ok");
  if (c.estado !== "ok") return null;
  return (
    <div className="mt-2 border-t border-line pt-2">
      <p className="flex items-center justify-between px-1 text-xs font-medium text-muted">
        <span>{t.chatTitulo}</span>
        <span className="font-normal">{t.chatMax}</span>
      </p>
      {ok.length === 0 && <p className="px-1 py-2 text-sm text-muted">{t.chatNenhum}</p>}
      <ul className="mt-1 grid gap-0.5">
        {ok.map((x) => {
          const s = servicoPorId(x.servico);
          const ligado = c.ativas.includes(x.id);
          return (
            <li key={x.id}>
              <button type="button" role="switch" aria-checked={ligado} onClick={() => c.alternar(x.id)} className="flex w-full items-center gap-3 rounded-xl px-2 py-1.5 text-left hover:bg-ink/5">
                {s ? <Sigla s={s} className="h-7 w-7 text-[9px]" /> : <Plug size={16} />}
                <span className="min-w-0 flex-1 truncate text-sm">{s?.tipo === "personalizado" ? x.nome : s?.nome ?? x.nome}</span>
                <span className={cn("relative h-5 w-9 rounded-full transition", ligado ? "bg-primary" : "bg-ink/15")}>
                  <span className={cn("absolute top-0.5 h-4 w-4 rounded-full bg-white transition-all", ligado ? "left-[18px]" : "left-0.5")} />
                </span>
              </button>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

export type AcaoChat = { token: string; servico: string; ferramenta: string; descricao: string; argumentos: Record<string, unknown>; resultado?: "feito" | "recusado" | "erro"; texto?: string };

/** Cartão de confirmação de uma ação que a IA propôs num serviço conectado. */
export function CartaoAcao({ acao: inicial }: { acao: AcaoChat }) {
  const lang = useIdioma();
  const t = TXT[lang];
  const [rodando, setRodando] = useState(false);
  const [acao, mudar] = useState<AcaoChat>(inicial);
  const confirmar = async () => {
    setRodando(true);
    try {
      const r = await fetch("/api/conexoes/executar", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ acao: acao.token }) });
      const j = (await r.json().catch(() => ({}))) as { ok?: boolean; texto?: string; erro?: string };
      mudar({ ...acao, resultado: r.ok && j.ok ? "feito" : "erro", texto: j.texto ?? t.erros[j.erro ?? ""] ?? t.erros.falhou });
    } catch {
      mudar({ ...acao, resultado: "erro", texto: t.erros.falhou });
    } finally {
      setRodando(false);
    }
  };
  const dados = Object.entries(acao.argumentos).slice(0, 8);
  return (
    <div className="mt-3 rounded-2xl border border-primary/30 bg-primary/[0.05] p-3 text-sm">
      <p className="font-medium">{t.acaoTitulo(acao.servico)}</p>
      <p className="mt-1 text-muted">
        <span className="font-mono text-xs">{acao.ferramenta}</span> · {acao.descricao}
      </p>
      {dados.length > 0 && (
        <details className="mt-2">
          <summary className="cursor-pointer text-xs text-primary">{t.detalhes}</summary>
          <dl className="mt-1 grid gap-1 text-xs">
            {dados.map(([k, v]) => (
              <div key={k} className="flex gap-2">
                <dt className="shrink-0 font-medium">{k}:</dt>
                <dd className="min-w-0 truncate text-muted">{typeof v === "string" ? v.slice(0, 200) : JSON.stringify(v).slice(0, 200)}</dd>
              </div>
            ))}
          </dl>
        </details>
      )}
      {acao.resultado ? (
        <p className={cn("mt-2 text-xs", acao.resultado === "feito" ? "text-emerald-500" : acao.resultado === "erro" ? "text-red-500" : "text-muted")}>
          {acao.resultado === "feito" ? t.feito : acao.resultado === "recusado" ? t.recusado : acao.texto}
        </p>
      ) : (
        <div className="mt-3 flex gap-2">
          <button type="button" disabled={rodando} onClick={confirmar} className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-primary px-3 text-xs font-medium text-white disabled:opacity-50">
            {rodando ? <Loader2 size={13} className="animate-spin" /> : <Check size={13} />} {t.confirmar}
          </button>
          <button type="button" disabled={rodando} onClick={() => mudar({ ...acao, resultado: "recusado" })} className="h-8 rounded-lg border border-line px-3 text-xs text-muted hover:text-text">
            {t.recusar}
          </button>
        </div>
      )}
    </div>
  );
}
