"use client";

import { PainelConexoes } from "./Conexoes";
import { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import {
  BadgeCheck, CalendarDays, ChartNoAxesCombined, ChevronDown, Headset, Mail, Megaphone, MoreHorizontal, NotebookPen, Plus, Puzzle, Search, SpellCheck, Sparkles, Table2, X,
} from "lucide-react";
import BotaoVoz from "./BotaoVoz";
import { useIdioma } from "./Idioma";
import { juntarTexto } from "@/lib/use-voz";
import { usePlugins } from "@/lib/use-plugins";
import { CONECTORES, MAX_INSTRUCOES, MAX_NOME_SKILL, MAX_SKILLS_ATIVAS, SKILLS_PRONTAS, type Conector, type SkillMinha, type SkillPronta } from "@/lib/plugins";
import { cn } from "@/lib/utils";

const ICONES: Record<SkillPronta["icone"], typeof Megaphone> = {
  megaphone: Megaphone, chart: ChartNoAxesCombined, headset: Headset, spell: SpellCheck, calendar: CalendarDays, notes: NotebookPen, table: Table2, mail: Mail,
};

const TXT = {
  pt: {
    titulo: "Conectores e skills",
    sub: "Skills ensinam a Aura a trabalhar do seu jeito em todas as conversas. Conectores trazem conteúdo de fora para o chat.",
    filtro: "Filtrar seus plugins",
    abas: { todos: "Todos", conectores: "Conectores", skills: "Skills" },
    criar: "Criar skill",
    ativos: "Ativos",
    disponiveis: "Disponíveis",
    emBreve: "Em breve",
    conectores: "Conectores",
    skills: "Skills",
    conector: "Conector",
    skill: "Skill",
    pelaAura: "Pela Aura",
    porVoce: "Criada por você",
    personalizado: "Conector personalizado",
    breve: "Em breve",
    ligar: (n: string) => `Ligar ${n}`,
    desligar: (n: string) => `Desligar ${n}`,
    limite: `Dá para ligar até ${MAX_SKILLS_ATIVAS} skills ao mesmo tempo. Desligue uma para ligar outra.`,
    nada: "Nada encontrado com esse filtro.",
    instrucoes: "Instruções",
    editar: "Editar",
    excluir: "Excluir",
    confirmar: "Excluir esta skill?",
    sim: "Excluir",
    nao: "Cancelar",
    usar: "Como usar: no chat, clique em Conectores, escolha este e cole o link.",
    breveTexto: "Ainda não está disponível. Quando ficar pronto, aparece aqui para ligar.",
    nota: "Suas escolhas ficam salvas neste navegador. As skills valem no chat; os conectores precisam de conta.",
    modal: {
      novo: "Nova skill",
      editar: "Editar skill",
      nome: "Nome",
      nomePh: "Ex.: Tom de voz da loja",
      desc: "Para que serve (opcional)",
      descPh: "Uma linha para lembrar quando usar",
      instr: "Instruções para a Aura",
      instrPh: "Ex.: Escreva sempre em tom próximo, use 'você', nunca prometa prazo de entrega, termine com um convite para o WhatsApp.",
      salvar: "Salvar e ligar",
      salvarEd: "Salvar",
      cancelar: "Cancelar",
    },
  },
  en: {
    titulo: "Connectors and skills",
    sub: "Skills teach Aura to work your way in every conversation. Connectors bring outside content into the chat.",
    filtro: "Filter your plugins",
    abas: { todos: "All", conectores: "Connectors", skills: "Skills" },
    criar: "Create skill",
    ativos: "Active",
    disponiveis: "Available",
    emBreve: "Coming soon",
    conectores: "Connectors",
    skills: "Skills",
    conector: "Connector",
    skill: "Skill",
    pelaAura: "By Aura",
    porVoce: "Created by you",
    personalizado: "Custom connector",
    breve: "Coming soon",
    ligar: (n: string) => `Turn on ${n}`,
    desligar: (n: string) => `Turn off ${n}`,
    limite: `You can have up to ${MAX_SKILLS_ATIVAS} skills on at once. Turn one off to turn another on.`,
    nada: "Nothing matches this filter.",
    instrucoes: "Instructions",
    editar: "Edit",
    excluir: "Delete",
    confirmar: "Delete this skill?",
    sim: "Delete",
    nao: "Cancel",
    usar: "How to use: in the chat, click Connectors, pick this one and paste the link.",
    breveTexto: "Not available yet. When it's ready, it shows up here to turn on.",
    nota: "Your choices are saved in this browser. Skills apply in the chat; connectors need an account.",
    modal: {
      novo: "New skill",
      editar: "Edit skill",
      nome: "Name",
      nomePh: "E.g.: Store tone of voice",
      desc: "What it's for (optional)",
      descPh: "One line to remember when to use it",
      instr: "Instructions for Aura",
      instrPh: "E.g.: Always write in a friendly tone, never promise delivery dates, end with an invite to WhatsApp.",
      salvar: "Save and turn on",
      salvarEd: "Save",
      cancelar: "Cancel",
    },
  },
};

type Aba = "todos" | "conectores" | "skills";
type Item =
  | { tipo: "conector"; id: string; c: Conector; ativo: boolean }
  | { tipo: "pronta"; id: string; s: SkillPronta; ativo: boolean }
  | { tipo: "minha"; id: string; s: SkillMinha; ativo: boolean };

function Interruptor({ ligado, onClick, rotulo }: { ligado: boolean; onClick: () => void; rotulo: string }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={ligado}
      aria-label={rotulo}
      onClick={onClick}
      className={cn("relative h-6 w-11 shrink-0 rounded-full transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary", ligado ? "bg-primary" : "bg-ink/15")}
    >
      <span className={cn("absolute top-0.5 h-5 w-5 rounded-full bg-white shadow transition-[left]", ligado ? "left-[22px]" : "left-0.5")} />
    </button>
  );
}

export default function Plugins() {
  const lang = useIdioma();
  const t = TXT[lang];
  const p = usePlugins();
  const [aba, setAba] = useState<Aba>("todos");
  const [busca, setBusca] = useState("");
  const [aberto, setAberto] = useState<string | null>(null);
  const [menu, setMenu] = useState<string | null>(null);
  const [apagando, setApagando] = useState<string | null>(null);
  const [aviso, setAviso] = useState<string | null>(null);
  const [editando, setEditando] = useState<SkillMinha | "nova" | null>(null);

  useEffect(() => {
    if (!aviso) return;
    const id = setTimeout(() => setAviso(null), 3500);
    return () => clearTimeout(id);
  }, [aviso]);

  useEffect(() => {
    if (!menu) return;
    const fechar = () => setMenu(null);
    document.addEventListener("click", fechar);
    return () => document.removeEventListener("click", fechar);
  }, [menu]);

  const itens: Item[] = useMemo(
    () => [
      ...CONECTORES.map((c) => ({ tipo: "conector" as const, id: `c:${c.id}`, c, ativo: c.disponivel && p.conectores.includes(c.id) })),
      ...p.minhas.map((s) => ({ tipo: "minha" as const, id: `m:${s.id}`, s, ativo: p.skills.includes(s.id) })),
      ...SKILLS_PRONTAS.map((s) => ({ tipo: "pronta" as const, id: `s:${s.id}`, s, ativo: p.skills.includes(s.id) })),
    ],
    [p.conectores, p.minhas, p.skills],
  );

  const nomeDe = (i: Item) => (i.tipo === "conector" ? i.c.nome[lang] : i.tipo === "pronta" ? i.s.nome[lang] : i.s.nome);
  const descDe = (i: Item) => (i.tipo === "conector" ? i.c.descricao[lang] : i.tipo === "pronta" ? i.s.descricao[lang] : i.s.descricao);

  const q = busca.trim().toLowerCase();
  const visiveis = itens.filter((i) => {
    if (aba === "conectores" && i.tipo !== "conector") return false;
    if (aba === "skills" && i.tipo === "conector") return false;
    return !q || `${nomeDe(i)} ${descDe(i)}`.toLowerCase().includes(q);
  });

  const grupos: { titulo: string; sub: { titulo: string; lista: Item[] }[] }[] = [
    {
      titulo: t.ativos,
      sub: [
        { titulo: t.conectores, lista: visiveis.filter((i) => i.tipo === "conector" && i.ativo) },
        { titulo: t.skills, lista: visiveis.filter((i) => i.tipo !== "conector" && i.ativo) },
      ],
    },
    {
      titulo: t.disponiveis,
      sub: [
        { titulo: t.conectores, lista: visiveis.filter((i) => i.tipo === "conector" && !i.ativo && i.c.disponivel) },
        { titulo: t.skills, lista: visiveis.filter((i) => i.tipo !== "conector" && !i.ativo) },
      ],
    },
    { titulo: t.emBreve, sub: [{ titulo: t.conectores, lista: visiveis.filter((i) => i.tipo === "conector" && !i.c.disponivel) }] },
  ];

  const alternar = (i: Item) => {
    if (i.tipo === "conector") return p.alternarConector(i.c.id);
    const ok = p.alternarSkill(i.s.id);
    if (!ok) setAviso(t.limite);
  };

  const icone = (i: Item) => {
    if (i.tipo === "conector")
      return (
        <span className={cn("grid h-9 w-9 shrink-0 place-items-center rounded-xl text-[11px] font-bold text-white", !i.c.disponivel && "opacity-50")} style={{ background: i.c.cor }} aria-hidden="true">
          {i.c.sigla}
        </span>
      );
    const Ic = i.tipo === "pronta" ? ICONES[i.s.icone] : Sparkles;
    return (
      <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-gradient-to-br from-[#e3a93f] to-[#c01f35] text-white" aria-hidden="true">
        <Ic size={17} />
      </span>
    );
  };

  const linha = (i: Item) => {
    const breve = i.tipo === "conector" && !i.c.disponivel;
    const detalheAberto = aberto === i.id;
    const autor = i.tipo === "minha" ? t.porVoce : t.pelaAura;
    const tipoTxt = i.tipo === "conector" ? (i.c.personalizado ? t.personalizado : t.conector) : t.skill;
    return (
      <li key={i.id} className="border-b border-line last:border-b-0">
        <div className="flex items-center gap-3 py-3">
          {icone(i)}
          <button type="button" onClick={() => setAberto(detalheAberto ? null : i.id)} aria-expanded={detalheAberto} className="min-w-0 flex-1 text-left">
            <span className="flex flex-wrap items-center gap-1.5">
              <span className="font-medium">{nomeDe(i)}</span>
              {i.tipo !== "minha" && !breve && <BadgeCheck size={15} className="text-sky" aria-label={t.pelaAura} />}
              {breve && <span className="rounded-full bg-ink/10 px-2 py-0.5 text-[10px] font-medium text-muted">{t.breve}</span>}
            </span>
            <span className="mt-0.5 block text-xs text-muted">
              {tipoTxt} · {autor}
            </span>
          </button>
          {!breve && <Interruptor ligado={i.ativo} onClick={() => alternar(i)} rotulo={i.ativo ? t.desligar(nomeDe(i)) : t.ligar(nomeDe(i))} />}
          <div className="relative">
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                if (i.tipo === "minha") setMenu(menu === i.id ? null : i.id);
                else setAberto(detalheAberto ? null : i.id);
              }}
              aria-label={nomeDe(i)}
              aria-haspopup={i.tipo === "minha" ? "menu" : undefined}
              className="grid h-8 w-8 place-items-center rounded-lg text-muted hover:bg-ink/5 hover:text-text"
            >
              {i.tipo === "minha" ? <MoreHorizontal size={17} /> : <ChevronDown size={16} className={cn("transition-transform", detalheAberto && "rotate-180")} />}
            </button>
            {menu === i.id && i.tipo === "minha" && (
              <div role="menu" className="absolute right-0 top-full z-30 mt-1 w-36 rounded-xl border border-line bg-elevated p-1 shadow-elev">
                <button role="menuitem" type="button" onClick={() => setEditando(i.s)} className="w-full rounded-lg px-3 py-2 text-left text-sm hover:bg-ink/5">{t.editar}</button>
                <button role="menuitem" type="button" onClick={() => setApagando(i.s.id)} className="w-full rounded-lg px-3 py-2 text-left text-sm text-red-400 hover:bg-red-500/10">{t.excluir}</button>
              </div>
            )}
          </div>
        </div>
        {apagando === (i.tipo === "minha" ? i.s.id : "") && (
          <div className="mb-3 flex flex-wrap items-center gap-2 rounded-xl border border-red-500/30 bg-red-500/10 p-3 text-sm">
            <span className="flex-1">{t.confirmar}</span>
            <button type="button" onClick={() => setApagando(null)} className="rounded-lg px-3 py-1.5 hover:bg-ink/5">{t.nao}</button>
            <button type="button" onClick={() => { if (i.tipo === "minha") p.apagarSkill(i.s.id); setApagando(null); }} className="rounded-lg bg-red-500 px-3 py-1.5 font-medium text-white">{t.sim}</button>
          </div>
        )}
        {detalheAberto && (
          <div className="fade-up mb-3 ml-12 rounded-xl border border-line bg-bg/60 p-3 text-sm">
            <p className="text-muted">{descDe(i) || "—"}</p>
            {i.tipo === "conector" && <p className="mt-2 text-xs text-muted">{breve ? t.breveTexto : t.usar}</p>}
            {i.tipo !== "conector" && (
              <>
                <p className="mt-3 text-xs font-medium text-muted">{t.instrucoes}</p>
                <p className="mt-1 whitespace-pre-wrap text-[13px] leading-relaxed">{i.s.instrucoes}</p>
              </>
            )}
          </div>
        )}
      </li>
    );
  };

  const vazio = grupos.every((g) => g.sub.every((s) => s.lista.length === 0));

  return (
    <div className="mx-auto w-full max-w-3xl px-4 py-8 sm:px-6">
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="flex items-center gap-2 text-2xl font-semibold tracking-tight">
            <Puzzle size={22} className="text-primary" /> {t.titulo}
          </h1>
          <p className="mt-1 max-w-xl text-sm text-muted">{t.sub}</p>
        </div>
        <button type="button" onClick={() => setEditando("nova")} className="inline-flex h-10 items-center gap-2 rounded-xl bg-primary px-4 text-sm font-medium text-white hover:brightness-110">
          <Plus size={16} aria-hidden="true" /> {t.criar}
        </button>
      </header>

      <div className="mt-8">
        <PainelConexoes />
      </div>

      <div className="mt-6 flex flex-col gap-2 sm:flex-row sm:items-center">
        <label className="relative flex-1">
          <Search size={15} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted" aria-hidden="true" />
          <input value={busca} onChange={(e) => setBusca(e.target.value)} placeholder={t.filtro} aria-label={t.filtro} className="h-10 w-full rounded-xl border border-line bg-surface/60 pl-9 pr-3 text-sm outline-none focus:border-primary" />
        </label>
        <div role="tablist" aria-label={t.titulo} className="flex rounded-xl border border-line bg-surface/60 p-1">
          {(Object.keys(t.abas) as Aba[]).map((a) => (
            <button key={a} role="tab" type="button" aria-selected={aba === a} onClick={() => setAba(a)} className={cn("rounded-lg px-3 py-1.5 text-sm transition-colors", aba === a ? "bg-ink/10 font-medium text-text" : "text-muted hover:text-text")}>
              {t.abas[a]}
            </button>
          ))}
        </div>
      </div>

      {aviso && <p role="status" className="mt-4 rounded-xl border border-amber-400/30 bg-amber-400/10 p-3 text-sm">{aviso}</p>}

      <div className="mt-6 space-y-8">
        {vazio && <p className="py-10 text-center text-sm text-muted">{t.nada}</p>}
        {grupos.map((g) =>
          g.sub.some((s) => s.lista.length) ? (
            <section key={g.titulo} aria-label={g.titulo}>
              <h2 className="text-base font-semibold">{g.titulo}</h2>
              {g.sub.map((s) =>
                s.lista.length ? (
                  <div key={s.titulo} className="mt-3">
                    <h3 className="text-xs font-medium text-muted">{s.titulo}</h3>
                    <ul className="mt-1">{s.lista.map(linha)}</ul>
                  </div>
                ) : null,
              )}
            </section>
          ) : null,
        )}
      </div>

      <p className="mt-10 text-center text-xs text-muted">{t.nota}</p>

      {editando && (
        <ModalSkill
          inicial={editando === "nova" ? null : editando}
          t={t.modal}
          onFechar={() => setEditando(null)}
          onSalvar={(s) => {
            const antes = p.skills.length;
            p.guardarSkill(s);
            if (editando === "nova" && antes >= MAX_SKILLS_ATIVAS) setAviso(t.limite);
            setEditando(null);
          }}
        />
      )}
    </div>
  );
}

function ModalSkill({ inicial, t, onFechar, onSalvar }: { inicial: SkillMinha | null; t: (typeof TXT)["pt"]["modal"]; onFechar: () => void; onSalvar: (s: SkillMinha) => void }) {
  const [nome, setNome] = useState(inicial?.nome ?? "");
  const [descricao, setDescricao] = useState(inicial?.descricao ?? "");
  const [instrucoes, setInstrucoes] = useState(inicial?.instrucoes ?? "");
  const primeiro = useRef<HTMLInputElement>(null);
  const fecharRef = useRef(onFechar);
  fecharRef.current = onFechar;
  useEffect(() => {
    primeiro.current?.focus();
    const esc = (e: KeyboardEvent) => e.key === "Escape" && fecharRef.current();
    document.addEventListener("keydown", esc);
    return () => document.removeEventListener("keydown", esc);
  }, []);
  const ok = nome.trim().length > 0 && instrucoes.trim().length >= 10;
  return createPortal(
    <div className="fixed inset-0 z-[80] grid place-items-center p-4" role="dialog" aria-modal="true" aria-labelledby="skill-titulo">
      <button type="button" aria-label={t.cancelar} onClick={onFechar} className="fade-in absolute inset-0 bg-[#04120e]/70 backdrop-blur-sm" />
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (!ok) return;
          onSalvar({ id: inicial?.id ?? `s${Date.now().toString(36)}`, nome: nome.trim(), descricao: descricao.trim(), instrucoes: instrucoes.trim() });
        }}
        className="fade-up relative w-full max-w-lg rounded-3xl border border-line bg-elevated p-6 shadow-elev"
      >
        <div className="flex items-center justify-between">
          <h2 id="skill-titulo" className="font-semibold">{inicial ? t.editar : t.novo}</h2>
          <button type="button" onClick={onFechar} aria-label={t.cancelar} className="rounded-lg p-1.5 text-muted hover:bg-ink/5 hover:text-text"><X size={18} /></button>
        </div>
        <label className="mt-5 block text-sm font-medium" htmlFor="skill-nome">{t.nome}</label>
        <input id="skill-nome" ref={primeiro} value={nome} onChange={(e) => setNome(e.target.value.slice(0, MAX_NOME_SKILL))} placeholder={t.nomePh} className="mt-1.5 w-full rounded-lg border border-line bg-bg px-3 py-2 text-sm outline-none focus:border-primary" />
        <label className="mt-4 block text-sm font-medium" htmlFor="skill-desc">{t.desc}</label>
        <input id="skill-desc" value={descricao} onChange={(e) => setDescricao(e.target.value.slice(0, 140))} placeholder={t.descPh} className="mt-1.5 w-full rounded-lg border border-line bg-bg px-3 py-2 text-sm outline-none focus:border-primary" />
        <div className="mt-4 flex items-center justify-between">
          <label className="text-sm font-medium" htmlFor="skill-instr">{t.instr}</label>
          <BotaoVoz onTexto={(x) => setInstrucoes((v) => juntarTexto(v, x).slice(0, MAX_INSTRUCOES))} className="px-1.5 py-1 text-xs" tamanho={14} rotulo />
        </div>
        <textarea id="skill-instr" value={instrucoes} onChange={(e) => setInstrucoes(e.target.value.slice(0, MAX_INSTRUCOES))} rows={7} placeholder={t.instrPh} className="mt-1.5 w-full resize-y rounded-lg border border-line bg-bg p-3 text-sm outline-none focus:border-primary" />
        <p className="mt-1 text-right text-xs text-muted">{instrucoes.length} / {MAX_INSTRUCOES}</p>
        <div className="mt-4 flex justify-end gap-2">
          <button type="button" onClick={onFechar} className="rounded-xl px-4 py-2 text-sm text-muted hover:bg-ink/5 hover:text-text">{t.cancelar}</button>
          <button type="submit" disabled={!ok} className="rounded-xl bg-primary px-4 py-2 text-sm font-medium text-white hover:brightness-110 disabled:opacity-40">{inicial ? t.salvarEd : t.salvar}</button>
        </div>
      </form>
    </div>,
    document.body,
  );
}
