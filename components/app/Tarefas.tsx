"use client";

import BotaoVoz from "@/components/app/BotaoVoz";
import { juntarTexto } from "@/lib/use-voz";
import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { ArrowLeft, ArrowRight, CalendarDays, Check, ListChecks, Loader2, Plus, Sparkles, Trash2, User, X } from "lucide-react";
import { useIdioma } from "./Idioma";
import { cn } from "@/lib/utils";

type Status = "a_fazer" | "fazendo" | "feito";
type Prioridade = "baixa" | "media" | "alta";
type Tarefa = { id: string; titulo: string; descricao: string | null; responsavel: string | null; status: Status; prioridade: Prioridade; area: string | null; prazo: string | null; origem: "manual" | "ia" };
type Sugestao = Omit<Tarefa, "id" | "status" | "origem"> & { marcada: boolean };
type Dados = { espaco: "equipe" | "pessoal"; equipe: string | null; pessoas: string[]; tarefas: Tarefa[] };

const COLUNAS: Status[] = ["a_fazer", "fazendo", "feito"];

const TXT = {
  pt: {
    titulo: "Tarefas",
    subEquipe: (n: string) => `Quadro da equipe ${n}: todo mundo da equipe vê e atualiza as mesmas tarefas.`,
    subPessoal: "Seu quadro de tarefas. No plano Business, a equipe inteira usa o mesmo quadro.",
    colunas: { a_fazer: "A fazer", fazendo: "Fazendo", feito: "Feito" } as Record<Status, string>,
    prioridade: { baixa: "Baixa", media: "Média", alta: "Alta" } as Record<Prioridade, string>,
    nova: "Nova tarefa",
    tituloPh: "O que precisa ser feito?",
    descricaoPh: "Detalhes (opcional)",
    responsavel: "Responsável",
    ninguem: "Ninguém ainda",
    area: "Área",
    areaPh: "Ex.: Tráfego pago",
    prazo: "Prazo",
    prioridadeRotulo: "Prioridade",
    criar: "Criar tarefa",
    iaTitulo: "Cole um texto e a Aura cria as tarefas",
    iaSub: "Ata de reunião, briefing, e-mail do cliente ou relatório de campanha. A Aura lê, separa as tarefas, sugere responsável, prioridade e prazo, e você escolhe quais entram no quadro.",
    iaPh: "Ex.: Reunião de marketing 16/12: Ana sobe a campanha de Natal no Meta até sexta; pausar os anúncios com custo por lead acima de R$ 40; Pedro fecha o calendário de posts de janeiro…",
    iaBotao: "Ler e sugerir tarefas",
    iaLendo: "Lendo…",
    iaNada: "A Aura não achou tarefas nesse texto.",
    iaAdicionar: (n: number) => `Adicionar ${n} ${n === 1 ? "tarefa" : "tarefas"} ao quadro`,
    iaDescartar: "Descartar",
    filtro: "Mostrar",
    todas: "Todas",
    minhas: "Sem responsável",
    vazio: "Nada aqui.",
    apagar: "Apagar tarefa",
    voltar: "Voltar uma coluna",
    avancar: "Avançar uma coluna",
    atrasada: "atrasada",
    criadaIa: "criada pela IA",
    conta: "Entre na sua conta para usar o quadro de tarefas.",
    entrar: "Entrar",
    erro: "Não deu para carregar as tarefas agora. Tente de novo em instantes.",
    limite: "O quadro chegou ao limite de 500 tarefas. Apague as concluídas para abrir espaço.",
    cota: "Você chegou ao limite de uso do seu plano por enquanto.",
  },
  en: {
    titulo: "Tasks",
    subEquipe: (n: string) => `Team board for ${n}: everyone on the team sees and updates the same tasks.`,
    subPessoal: "Your task board. On the Business plan, the whole team shares the same board.",
    colunas: { a_fazer: "To do", fazendo: "Doing", feito: "Done" } as Record<Status, string>,
    prioridade: { baixa: "Low", media: "Medium", alta: "High" } as Record<Prioridade, string>,
    nova: "New task",
    tituloPh: "What needs to be done?",
    descricaoPh: "Details (optional)",
    responsavel: "Owner",
    ninguem: "No one yet",
    area: "Area",
    areaPh: "E.g. Paid ads",
    prazo: "Due date",
    prioridadeRotulo: "Priority",
    criar: "Create task",
    iaTitulo: "Paste a text and Aura creates the tasks",
    iaSub: "Meeting notes, a briefing, a client e-mail or a campaign report. Aura reads it, splits it into tasks, suggests owner, priority and due date, and you pick which ones go on the board.",
    iaPh: "E.g. Marketing meeting Dec 16: Ana launches the Christmas campaign on Meta by Friday; pause ads with cost per lead above R$ 40; Pedro finishes the January post calendar…",
    iaBotao: "Read and suggest tasks",
    iaLendo: "Reading…",
    iaNada: "Aura found no tasks in that text.",
    iaAdicionar: (n: number) => `Add ${n} ${n === 1 ? "task" : "tasks"} to the board`,
    iaDescartar: "Discard",
    filtro: "Show",
    todas: "All",
    minhas: "No owner",
    vazio: "Nothing here.",
    apagar: "Delete task",
    voltar: "Move back",
    avancar: "Move forward",
    atrasada: "overdue",
    criadaIa: "created by AI",
    conta: "Sign in to use the task board.",
    entrar: "Sign in",
    erro: "Couldn't load the tasks right now. Try again in a moment.",
    limite: "The board reached its limit of 500 tasks. Delete finished ones to make room.",
    cota: "You've reached your plan's usage limit for now.",
  },
};

const corPrioridade: Record<Prioridade, string> = {
  alta: "bg-red-500/10 text-red-600 dark:text-red-400",
  media: "bg-amber-500/10 text-amber-700 dark:text-amber-400",
  baixa: "bg-sky-500/10 text-sky-700 dark:text-sky-400",
};

async function enviar(corpo: Record<string, unknown>) {
  const r = await fetch("/api/tarefas", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(corpo) });
  return { ok: r.ok, status: r.status, j: await r.json().catch(() => ({})) };
}

/** Quadro de tarefas (A fazer / Fazendo / Feito) com a IA que transforma um texto em tarefas. */
export default function Tarefas() {
  const idioma = useIdioma();
  const t = TXT[idioma === "en" ? "en" : "pt"];
  const [d, setD] = useState<Dados | null>(null);
  const [falha, setFalha] = useState<"conta" | "erro" | null>(null);
  const [aviso, setAviso] = useState<string | null>(null);
  const [filtro, setFiltro] = useState<string>("todas");
  const [nova, setNova] = useState({ titulo: "", descricao: "", responsavel: "", area: "", prazo: "", prioridade: "media" as Prioridade });
  const [criando, setCriando] = useState(false);
  const [texto, setTexto] = useState("");
  const [lendo, setLendo] = useState(false);
  const [sugestoes, setSugestoes] = useState<Sugestao[] | null>(null);

  const ler = useCallback(() => {
    fetch("/api/tarefas", { cache: "no-store" })
      .then(async (r) => {
        if (r.status === 401) return setFalha("conta");
        if (!r.ok) return setFalha("erro");
        setD(await r.json());
      })
      .catch(() => setFalha("erro"));
  }, []);
  useEffect(ler, [ler]);

  const hoje = new Date().toISOString().slice(0, 10);
  const visiveis = useMemo(() => {
    const lista = d?.tarefas ?? [];
    if (filtro === "todas") return lista;
    if (filtro === "sem") return lista.filter((x) => !x.responsavel);
    return lista.filter((x) => x.responsavel === filtro);
  }, [d, filtro]);

  const mensagemErro = (status: number, j: { erro?: string }) => (j.erro === "limite" ? t.limite : status === 429 || status === 402 ? t.cota : t.erro);

  const criar = async (lista: Omit<Sugestao, "marcada">[], origem: "manual" | "ia") => {
    const r = await enviar({ acao: "criar", origem, tarefas: lista });
    if (!r.ok) {
      setAviso(mensagemErro(r.status, r.j));
      return false;
    }
    setD((x) => (x ? { ...x, tarefas: [...(r.j.tarefas ?? []), ...x.tarefas] } : x));
    return true;
  };

  const criarManual = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!nova.titulo.trim()) return;
    setCriando(true);
    setAviso(null);
    const ok = await criar([{ titulo: nova.titulo, descricao: nova.descricao || null, responsavel: nova.responsavel || null, area: nova.area || null, prazo: nova.prazo || null, prioridade: nova.prioridade }], "manual");
    setCriando(false);
    if (ok) setNova({ titulo: "", descricao: "", responsavel: "", area: "", prazo: "", prioridade: "media" });
  };

  const extrair = async () => {
    if (texto.trim().length < 10) return;
    setLendo(true);
    setAviso(null);
    const r = await enviar({ acao: "extrair", texto, lang: idioma });
    setLendo(false);
    if (!r.ok) return setAviso(mensagemErro(r.status, r.j));
    setSugestoes((r.j.sugestoes ?? []).map((s: Omit<Sugestao, "marcada">) => ({ ...s, marcada: true })));
  };

  const adicionarSugestoes = async () => {
    const escolhidas = (sugestoes ?? []).filter((s) => s.marcada).map(({ marcada: _m, ...s }) => s);
    if (!escolhidas.length) return;
    if (await criar(escolhidas, "ia")) {
      setSugestoes(null);
      setTexto("");
    }
  };

  const mover = async (x: Tarefa, dir: 1 | -1) => {
    const novo = COLUNAS[COLUNAS.indexOf(x.status) + dir];
    if (!novo) return;
    setD((v) => (v ? { ...v, tarefas: v.tarefas.map((y) => (y.id === x.id ? { ...y, status: novo } : y)) } : v));
    const r = await enviar({ acao: "atualizar", id: x.id, status: novo });
    if (!r.ok) ler();
  };
  const apagar = async (x: Tarefa) => {
    setD((v) => (v ? { ...v, tarefas: v.tarefas.filter((y) => y.id !== x.id) } : v));
    const r = await enviar({ acao: "apagar", id: x.id });
    if (!r.ok) ler();
  };

  if (falha === "conta")
    return (
      <div className="mx-auto max-w-md px-5 py-20 text-center">
        <ListChecks className="mx-auto text-primary" size={28} />
        <p className="mt-4 text-muted">{t.conta}</p>
        <Link href="/login?next=/app/tarefas" className="mt-5 inline-flex h-10 items-center rounded-xl bg-primary px-5 text-sm font-medium text-white">
          {t.entrar}
        </Link>
      </div>
    );

  const campo = "h-9 w-full rounded-lg border border-line bg-bg px-3 text-sm outline-none focus:border-primary";

  return (
    <div className="mx-auto w-full max-w-6xl px-4 py-8 sm:px-6">
      <header>
        <h1 className="flex items-center gap-2 text-2xl font-semibold tracking-tight">
          <ListChecks size={22} className="text-primary" /> {t.titulo}
        </h1>
        {d && <p className="mt-1 text-sm text-muted">{d.espaco === "equipe" && d.equipe ? t.subEquipe(d.equipe) : t.subPessoal}</p>}
      </header>

      {aviso && (
        <p role="alert" className="mt-4 rounded-lg bg-red-500/10 px-3 py-2 text-sm text-red-600 dark:text-red-400">
          {aviso}
        </p>
      )}
      {falha === "erro" && <p className="mt-6 text-sm text-muted">{t.erro}</p>}

      <div className="mt-6 grid gap-4 lg:grid-cols-2">
        {/* IA: texto → tarefas */}
        <section className="rounded-2xl border border-line bg-surface p-5">
          <h2 className="flex items-center gap-2 font-semibold">
            <Sparkles size={16} className="text-primary" /> {t.iaTitulo}
          </h2>
          <p className="mt-1 text-sm text-muted">{t.iaSub}</p>
          <textarea value={texto} onChange={(e) => setTexto(e.target.value)} placeholder={t.iaPh} rows={5} maxLength={12000} className="mt-3 w-full resize-y rounded-lg border border-line bg-bg p-3 text-sm outline-none focus:border-primary" />
          <BotaoVoz onTexto={(x) => setTexto((v) => juntarTexto(v, x).slice(0, 12000))} className="mr-2 mt-2 border border-line" rotulo />
          <button type="button" onClick={extrair} disabled={lendo || texto.trim().length < 10 || !d} className="mt-2 inline-flex h-9 items-center gap-2 rounded-lg bg-primary px-4 text-sm font-medium text-white disabled:opacity-50">
            {lendo ? <Loader2 size={14} className="animate-spin" /> : <Sparkles size={14} />} {lendo ? t.iaLendo : t.iaBotao}
          </button>
          {sugestoes && (
            <div className="mt-4">
              {sugestoes.length === 0 ? (
                <p className="text-sm text-muted">{t.iaNada}</p>
              ) : (
                <ul className="space-y-2">
                  {sugestoes.map((s, i) => (
                    <li key={i}>
                      <label className="flex cursor-pointer items-start gap-2 rounded-lg border border-line p-2.5 text-sm">
                        <input type="checkbox" checked={s.marcada} onChange={() => setSugestoes((v) => v!.map((y, k) => (k === i ? { ...y, marcada: !y.marcada } : y)))} className="mt-0.5" />
                        <span>
                          <span className="font-medium">{s.titulo}</span>
                          <span className="mt-0.5 block text-xs text-muted">
                            {[t.prioridade[s.prioridade], s.area, s.responsavel, s.prazo].filter(Boolean).join(" · ")}
                          </span>
                        </span>
                      </label>
                    </li>
                  ))}
                </ul>
              )}
              <div className="mt-3 flex gap-2">
                {sugestoes.some((s) => s.marcada) && (
                  <button type="button" onClick={adicionarSugestoes} className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-primary px-4 text-sm font-medium text-white">
                    <Check size={14} /> {t.iaAdicionar(sugestoes.filter((s) => s.marcada).length)}
                  </button>
                )}
                <button type="button" onClick={() => setSugestoes(null)} className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-line px-3 text-sm text-muted hover:text-text">
                  <X size={14} /> {t.iaDescartar}
                </button>
              </div>
            </div>
          )}
        </section>

        {/* Nova tarefa */}
        <form onSubmit={criarManual} className="rounded-2xl border border-line bg-surface p-5">
          <h2 className="flex items-center gap-2 font-semibold">
            <Plus size={16} className="text-primary" /> {t.nova}
          </h2>
          <input value={nova.titulo} onChange={(e) => setNova({ ...nova, titulo: e.target.value })} placeholder={t.tituloPh} maxLength={200} className={cn(campo, "mt-3")} />
          <textarea value={nova.descricao} onChange={(e) => setNova({ ...nova, descricao: e.target.value })} placeholder={t.descricaoPh} rows={2} maxLength={2000} className="mt-2 w-full resize-y rounded-lg border border-line bg-bg p-3 text-sm outline-none focus:border-primary" />
          <div className="mt-2 grid grid-cols-2 gap-2">
            <label className="text-xs text-muted">
              {t.responsavel}
              {d?.pessoas.length ? (
                <select value={nova.responsavel} onChange={(e) => setNova({ ...nova, responsavel: e.target.value })} className={cn(campo, "mt-1")}>
                  <option value="">{t.ninguem}</option>
                  {d.pessoas.map((p) => (
                    <option key={p}>{p}</option>
                  ))}
                </select>
              ) : (
                <input value={nova.responsavel} onChange={(e) => setNova({ ...nova, responsavel: e.target.value })} maxLength={200} className={cn(campo, "mt-1")} />
              )}
            </label>
            <label className="text-xs text-muted">
              {t.area}
              <input value={nova.area} onChange={(e) => setNova({ ...nova, area: e.target.value })} placeholder={t.areaPh} maxLength={40} className={cn(campo, "mt-1")} />
            </label>
            <label className="text-xs text-muted">
              {t.prazo}
              <input type="date" value={nova.prazo} onChange={(e) => setNova({ ...nova, prazo: e.target.value })} className={cn(campo, "mt-1")} />
            </label>
            <label className="text-xs text-muted">
              {t.prioridadeRotulo}
              <select value={nova.prioridade} onChange={(e) => setNova({ ...nova, prioridade: e.target.value as Prioridade })} className={cn(campo, "mt-1")}>
                {(["alta", "media", "baixa"] as Prioridade[]).map((p) => (
                  <option key={p} value={p}>
                    {t.prioridade[p]}
                  </option>
                ))}
              </select>
            </label>
          </div>
          <button type="submit" disabled={criando || !nova.titulo.trim() || !d} className="mt-3 inline-flex h-9 items-center gap-2 rounded-lg bg-primary px-4 text-sm font-medium text-white disabled:opacity-50">
            {criando ? <Loader2 size={14} className="animate-spin" /> : <Plus size={14} />} {t.criar}
          </button>
        </form>
      </div>

      {/* Quadro */}
      {d && (d.pessoas.length > 0 || d.tarefas.some((x) => x.responsavel)) && (
        <div className="mt-6 flex flex-wrap items-center gap-2 text-sm">
          <span className="text-muted">{t.filtro}:</span>
          {[["todas", t.todas], ["sem", t.minhas], ...Array.from(new Set([...d.pessoas, ...d.tarefas.map((x) => x.responsavel).filter((x): x is string => !!x)])).map((p) => [p, p])].map(([v, rotulo]) => (
            <button key={v} type="button" onClick={() => setFiltro(v)} className={cn("rounded-full border px-3 py-1 text-xs", filtro === v ? "border-primary bg-primary text-white" : "border-line text-muted hover:text-text")}>
              {rotulo}
            </button>
          ))}
        </div>
      )}
      <div className="mt-4 grid gap-4 md:grid-cols-3">
        {COLUNAS.map((col) => {
          const lista = visiveis.filter((x) => x.status === col);
          return (
            <section key={col} className="rounded-2xl border border-line bg-surface/60 p-3" aria-label={t.colunas[col]}>
              <h2 className="flex items-center justify-between px-1 text-sm font-semibold">
                {t.colunas[col]} <span className="rounded-full bg-ink/5 px-2 py-0.5 text-xs text-muted">{lista.length}</span>
              </h2>
              {!d && !falha ? (
                <div className="grid h-24 place-items-center text-muted">
                  <Loader2 size={16} className="animate-spin" />
                </div>
              ) : lista.length === 0 ? (
                <p className="px-1 py-6 text-center text-xs text-muted">{t.vazio}</p>
              ) : (
                <ul className="mt-2 space-y-2">
                  {lista.map((x) => {
                    const atrasada = x.prazo && x.prazo < hoje && x.status !== "feito";
                    return (
                      <li key={x.id} className="rounded-xl border border-line bg-bg p-3 text-sm shadow-sm">
                        <p className={cn("font-medium", x.status === "feito" && "text-muted line-through")}>{x.titulo}</p>
                        {x.descricao && <p className="mt-1 line-clamp-3 text-xs text-muted">{x.descricao}</p>}
                        <div className="mt-2 flex flex-wrap items-center gap-1.5 text-[11px]">
                          <span className={cn("rounded-full px-2 py-0.5 font-medium", corPrioridade[x.prioridade])}>{t.prioridade[x.prioridade]}</span>
                          {x.area && <span className="rounded-full bg-ink/5 px-2 py-0.5 text-muted">{x.area}</span>}
                          {x.responsavel && (
                            <span className="inline-flex items-center gap-1 text-muted">
                              <User size={11} /> {x.responsavel}
                            </span>
                          )}
                          {x.prazo && (
                            <span className={cn("inline-flex items-center gap-1", atrasada ? "font-medium text-red-600 dark:text-red-400" : "text-muted")}>
                              <CalendarDays size={11} /> {new Date(x.prazo + "T12:00:00").toLocaleDateString(idioma === "en" ? "en-US" : "pt-BR")}
                              {atrasada && ` (${t.atrasada})`}
                            </span>
                          )}
                          {x.origem === "ia" && (
                            <span className="inline-flex items-center gap-1 text-primary" title={t.criadaIa}>
                              <Sparkles size={11} />
                            </span>
                          )}
                        </div>
                        <div className="mt-2 flex items-center justify-between">
                          <div className="flex gap-1">
                            <button type="button" disabled={col === "a_fazer"} onClick={() => mover(x, -1)} aria-label={t.voltar} title={t.voltar} className="rounded-md p-1 text-muted hover:bg-ink/5 hover:text-text disabled:opacity-25">
                              <ArrowLeft size={14} />
                            </button>
                            <button type="button" disabled={col === "feito"} onClick={() => mover(x, 1)} aria-label={t.avancar} title={t.avancar} className="rounded-md p-1 text-muted hover:bg-ink/5 hover:text-text disabled:opacity-25">
                              <ArrowRight size={14} />
                            </button>
                          </div>
                          <button type="button" onClick={() => apagar(x)} aria-label={t.apagar} title={t.apagar} className="rounded-md p-1 text-muted hover:bg-red-500/10 hover:text-red-600">
                            <Trash2 size={14} />
                          </button>
                        </div>
                      </li>
                    );
                  })}
                </ul>
              )}
            </section>
          );
        })}
      </div>
    </div>
  );
}
