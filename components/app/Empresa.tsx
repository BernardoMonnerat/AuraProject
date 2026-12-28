"use client";

/**
 * Central da empresa (2.17.0): a Aura ajudando em cada setor, para vários tipos de empresa
 * (rede de franquias, agência, comércio, serviços, indústria). Setores e campos em lib/empresa-setores.ts.
 * Avisos automáticos (sem IA), cadastro por setor, importação de planilha (CSV) e nota fiscal (XML),
 * e um assistente por setor que lê os registros e faz as contas.
 */
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { AlertTriangle, Bell, Building2, FileUp, Loader2, Pencil, Plus, Settings2, Sparkles, Trash2, X } from "lucide-react";
import Markdown from "@/components/ui/Markdown";
import { useIdioma } from "./Idioma";
import { cn } from "@/lib/utils";
import { PainelRelatorios, PainelSuporte, type RelatorioSalvo } from "./EmpresaFranquias";
import { formatar, mesesComDados, porUnidade, metricas, somar, resultados } from "@/lib/empresa-trafego";
import { num, PERFIS, SETORES, type Aviso, type Campo, type PerfilId, type Registro, type SetorId, type TipoRegistro } from "@/lib/empresa-setores";

type Config = { perfil: PerfilId; setores: SetorId[]; restricoes: Record<string, string>; relatorioAuto?: boolean; suporteToken?: string | null };
type Dados = { espaco: "equipe" | "pessoal"; gestor: boolean; equipe: string | null; unidadeTravada: string | null; semUnidade?: boolean; config: Config | null; registros: Registro[]; avisos: Aviso[]; relatorios?: RelatorioSalvo[]; mesFechado?: string };

async function enviar(corpo: Record<string, unknown>) {
  const r = await fetch("/api/empresa", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(corpo) });
  return { ok: r.ok, status: r.status, j: await r.json().catch(() => ({})) };
}

const brl = (n: number) => n.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
const dataBr = (s: unknown) => (typeof s === "string" && /^\d{4}-\d{2}-\d{2}$/.test(s) ? s.split("-").reverse().join("/") : "");
const mesBr = (s: unknown) => (typeof s === "string" && /^\d{4}-\d{2}$/.test(s) ? s.split("-").reverse().join("/") : String(s ?? ""));
const mostrar = (c: Campo, v: unknown) => (v == null || v === "" ? "" : c.tipo === "dinheiro" ? brl(num(v)) : c.tipo === "data" ? dataBr(v) : c.tipo === "mes" ? mesBr(v) : String(v));
const normal = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]/g, "");

/** CSV simples (vírgula ou ponto e vírgula, com aspas). */
function lerCsv(txt: string): string[][] {
  const sep = (txt.split("\n")[0].match(/;/g)?.length ?? 0) > (txt.split("\n")[0].match(/,/g)?.length ?? 0) ? ";" : ",";
  const linhas: string[][] = [];
  let campo = "";
  let linha: string[] = [];
  let aspas = false;
  for (let i = 0; i < txt.length; i++) {
    const ch = txt[i];
    if (aspas) {
      if (ch === '"' && txt[i + 1] === '"') (campo += '"'), i++;
      else if (ch === '"') aspas = false;
      else campo += ch;
    } else if (ch === '"') aspas = true;
    else if (ch === sep) linha.push(campo), (campo = "");
    else if (ch === "\n" || ch === "\r") {
      if (ch === "\r" && txt[i + 1] === "\n") i++;
      linha.push(campo), (campo = "");
      if (linha.some((x) => x.trim())) linhas.push(linha);
      linha = [];
    } else campo += ch;
  }
  linha.push(campo);
  if (linha.some((x) => x.trim())) linhas.push(linha);
  return linhas;
}

/** Data da planilha (dd/mm/aaaa ou aaaa-mm-dd) para aaaa-mm-dd. */
const dataIso = (s: string) => {
  const m = s.trim().match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
  return m ? `${m[3]}-${m[2].padStart(2, "0")}-${m[1].padStart(2, "0")}` : s.trim();
};

/** Itens de uma NF-e (XML): nome, código, quantidade, custo unitário e unidade. */
function lerNfe(xml: string) {
  const doc = new DOMParser().parseFromString(xml, "text/xml");
  return Array.from(doc.getElementsByTagName("prod")).map((p) => {
    const v = (t: string) => p.getElementsByTagName(t)[0]?.textContent?.trim() ?? "";
    return { nome: v("xProd"), codigo: v("cProd"), quantidade: Number(v("qCom")) || 0, custo: Number(v("vUnCom")) || 0, unidade_medida: v("uCom") };
  });
}

function Indicadores({ setor, regs }: { setor: SetorId; regs: Registro[] }) {
  const itens: [string, string][] = [];
  if (setor === "estoque") {
    const p = regs.filter((r) => r.tipo === "produto");
    itens.push(["Produtos", String(p.length)]);
    itens.push(["Abaixo do mínimo", String(p.filter((r) => num(r.dados.minimo) > 0 && num(r.dados.quantidade) < num(r.dados.minimo)).length)]);
    itens.push(["Estoque a custo", brl(p.reduce((s, r) => s + num(r.dados.quantidade) * num(r.dados.custo), 0))]);
  } else if (setor === "vendas") {
    const abertos = regs.filter((r) => r.dados.etapa !== "Ganho" && r.dados.etapa !== "Perdido");
    const ganhos = regs.filter((r) => r.dados.etapa === "Ganho");
    const fechados = ganhos.length + regs.filter((r) => r.dados.etapa === "Perdido").length;
    itens.push(["Em negociação", brl(abertos.reduce((s, r) => s + num(r.dados.valor), 0))]);
    itens.push(["Ganhos", brl(ganhos.reduce((s, r) => s + num(r.dados.valor), 0))]);
    itens.push(["Taxa de ganho", fechados ? `${Math.round((ganhos.length / fechados) * 100)}%` : "–"]);
  } else if (setor === "financeiro") {
    const abertos = regs.filter((r) => r.dados.status !== "Pago");
    const receber = abertos.filter((r) => r.dados.tipo === "A receber").reduce((s, r) => s + num(r.dados.valor), 0);
    const pagar = abertos.filter((r) => r.dados.tipo === "A pagar").reduce((s, r) => s + num(r.dados.valor), 0);
    itens.push(["A receber", brl(receber)], ["A pagar", brl(pagar)], ["Saldo previsto", brl(receber - pagar)]);
  } else if (setor === "unidades") {
    const meta = regs.reduce((s, r) => s + num(r.dados.meta_mes), 0);
    const feito = regs.reduce((s, r) => s + num(r.dados.faturamento_mes), 0);
    itens.push(["Unidades", String(regs.length)], ["Faturado na rede", brl(feito)], ["Meta da rede", meta ? `${Math.round((feito / meta) * 100)}%` : "–"]);
  } else if (setor === "agencia") {
    const pecas = regs.filter((r) => r.tipo === "peca");
    itens.push(["Clientes", String(regs.filter((r) => r.tipo === "cliente").length)]);
    itens.push(["Aguardando aprovação", String(pecas.filter((r) => r.dados.status === "Aguardando aprovação").length)]);
    itens.push(["Publicadas", String(pecas.filter((r) => r.dados.status === "Publicada").length)]);
  } else if (setor === "trafego") {
    const mes = mesesComDados(regs)[0];
    const m = mes ? metricas(somar(resultados(regs).filter((r) => r.dados.mes === mes))) : null;
    itens.push([`CPL${mes ? ` (${mes.split("-").reverse().join("/")})` : ""}`, m ? formatar("cpl", m.cpl) : "–"], ["Custo por MQL", m ? formatar("cpmql", m.cpmql) : "–"], ["ROAS", m ? formatar("roas", m.roas) : "–"]);
  } else if (setor === "pre_vendas") {
    const l = regs.filter((r) => r.tipo === "lead");
    const mql = l.filter((r) => r.dados.status === "MQL" || r.dados.status === "SQL").length;
    itens.push(["Leads", String(l.length)], ["Sem contato", String(l.filter((r) => !r.dados.primeiro_contato && (r.dados.status === "Novo" || r.dados.status === "Em qualificação")).length)], ["Viraram MQL ou SQL", l.length ? `${Math.round((mql / l.length) * 100)}%` : "–"]);
  } else if (setor === "pos_vendas") {
    const notas = regs.map((r) => r.dados.nps).filter((v) => v !== null && v !== undefined && v !== "").map(num);
    const nps = notas.length ? Math.round(((notas.filter((n) => n >= 9).length - notas.filter((n) => n <= 6).length) / notas.length) * 100) : null;
    itens.push(["Abertos", String(regs.filter((r) => r.dados.status !== "Resolvido").length)], ["Resolvidos", String(regs.filter((r) => r.dados.status === "Resolvido").length)], ["NPS", nps === null ? "–" : String(nps)]);
  } else if (setor === "suporte_rede") {
    const ch = regs.filter((r) => r.tipo === "chamado");
    itens.push(["Chamados abertos", String(ch.filter((r) => r.dados.status === "Aberto" || r.dados.status === "Em andamento").length)], ["Resolvidos pela Aura", String(ch.filter((r) => r.dados.status === "Respondido pela Aura").length)], ["Respostas na base", String(regs.filter((r) => r.tipo === "artigo").length)]);
  } else if (setor === "engenharia") {
    const ab = regs.filter((r) => r.dados.etapa !== "Concluído");
    const hoje = new Date().toISOString().slice(0, 10);
    itens.push(["Em andamento", String(ab.length)], ["Atrasados", String(ab.filter((r) => typeof r.dados.prazo === "string" && r.dados.prazo < hoje).length)], ["Acima do custo", String(regs.filter((r) => num(r.dados.orcamento) > 0 && num(r.dados.custo_real) > num(r.dados.orcamento)).length)]);
  } else if (setor === "desenvolvimento") {
    const ab = regs.filter((r) => r.dados.status !== "Pronto");
    itens.push(["Abertos", String(ab.length)], ["Erros abertos", String(ab.filter((r) => r.dados.tipo === "Erro").length)], ["Prontos", String(regs.length - ab.length)]);
  } else if (setor === "diretoria") {
    const com = regs.filter((r) => num(r.dados.meta) > 0);
    const batidas = com.filter((r) => num(r.dados.realizado) >= num(r.dados.meta)).length;
    itens.push(["Indicadores", String(regs.length)], ["Metas batidas", String(batidas)], ["Abaixo da meta", String(com.length - batidas)]);
  } else return null;
  return (
    <div className="grid grid-cols-3 gap-2 sm:gap-3">
      {itens.map(([k, v]) => (
        <div key={k} className="rounded-xl border border-line bg-surface px-3 py-2.5">
          <p className="text-[11px] text-muted sm:text-xs">{k}</p>
          <p className="mt-0.5 truncate text-sm font-semibold sm:text-lg">{v}</p>
        </div>
      ))}
    </div>
  );
}

function Formulario({ tipo, inicial, onSalvar, onFechar, salvando }: { tipo: TipoRegistro; inicial: Record<string, unknown> | null; onSalvar: (d: Record<string, unknown>) => void; onFechar: () => void; salvando: boolean }) {
  const [v, setV] = useState<Record<string, unknown>>(inicial ?? {});
  const campo = "h-9 w-full rounded-lg border border-line bg-bg px-3 text-sm outline-none focus:border-primary";
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        onSalvar(v);
      }}
      className="rounded-2xl border border-primary/40 bg-surface p-4"
    >
      <div className="grid gap-3 sm:grid-cols-2">
        {tipo.campos.map((c) => (
          <label key={c.id} className={cn("text-xs text-muted", c.tipo === "longo" && "sm:col-span-2")}>
            {c.nome}
            {c.obrigatorio && " *"}
            {c.tipo === "opcao" ? (
              <select value={String(v[c.id] ?? "")} onChange={(e) => setV({ ...v, [c.id]: e.target.value })} className={cn(campo, "mt-1")} required={c.obrigatorio}>
                <option value="">–</option>
                {c.opcoes!.map((o) => (
                  <option key={o}>{o}</option>
                ))}
              </select>
            ) : c.tipo === "longo" ? (
              <textarea value={String(v[c.id] ?? "")} onChange={(e) => setV({ ...v, [c.id]: e.target.value })} rows={3} maxLength={3000} className="mt-1 w-full rounded-lg border border-line bg-bg p-2 text-sm text-text outline-none focus:border-primary" required={c.obrigatorio} />
            ) : (
              <input
                type={c.tipo === "data" ? "date" : c.tipo === "mes" ? "month" : c.tipo === "texto" ? "text" : "number"}
                step={c.tipo === "dinheiro" ? "0.01" : "any"}
                value={String(v[c.id] ?? "")}
                onChange={(e) => setV({ ...v, [c.id]: e.target.value })}
                className={cn(campo, "mt-1 text-text")}
                required={c.obrigatorio}
                maxLength={200}
              />
            )}
          </label>
        ))}
      </div>
      <div className="mt-4 flex gap-2">
        <button type="submit" disabled={salvando} className="inline-flex h-9 items-center gap-2 rounded-lg bg-primary px-4 text-sm font-medium text-white disabled:opacity-50">
          {salvando && <Loader2 size={14} className="animate-spin" />} Salvar
        </button>
        <button type="button" onClick={onFechar} className="h-9 rounded-lg border border-line px-4 text-sm">
          Cancelar
        </button>
      </div>
    </form>
  );
}

export default function Empresa() {
  const idioma = useIdioma();
  const [d, setD] = useState<Dados | null>(null);
  const [falha, setFalha] = useState<"conta" | "erro" | null>(null);
  const [aviso, setAviso] = useState<string | null>(null);
  const [aba, setAba] = useState<SetorId | null>(null);
  const [tipoId, setTipoId] = useState<string | null>(null);
  const [editando, setEditando] = useState<Registro | "novo" | null>(null);
  const [salvando, setSalvando] = useState(false);
  const [ajustes, setAjustes] = useState(false);
  const [pedido, setPedido] = useState("");
  const [resposta, setResposta] = useState<string | null>(null);
  const [pensando, setPensando] = useState(false);
  const [busca, setBusca] = useState("");
  const arquivo = useRef<HTMLInputElement>(null);

  const ler = useCallback(async () => {
    const r = await fetch("/api/empresa", { cache: "no-store" });
    if (r.status === 401) return setFalha("conta");
    if (!r.ok) return setFalha("erro");
    setFalha(null);
    setD(await r.json());
  }, []);
  useEffect(() => {
    ler();
  }, [ler]);

  const ligados = useMemo(() => SETORES.filter((s) => d?.config?.setores.includes(s.id)), [d]);
  const setor = ligados.find((s) => s.id === aba) ?? ligados[0] ?? null;
  const tipo = setor ? (setor.tipos.find((t) => t.id === tipoId) ?? setor.tipos[0]) : null;
  const regsSetor = useMemo(() => (d && setor ? d.registros.filter((r) => r.setor === setor.id) : []), [d, setor]);
  const regsTipo = useMemo(() => {
    const q = normal(busca);
    return regsSetor.filter((r) => r.tipo === tipo?.id && (!q || normal(Object.values(r.dados).join(" ")).includes(q)));
  }, [regsSetor, tipo, busca]);

  const erroDe = (s: number, j: { erro?: string }) =>
    setAviso(j.erro === "so_gestor" ? "Só o gestor da equipe pode fazer isso." : j.erro === "limite" ? "A central chegou ao limite de 5.000 registros." : s === 429 || j.erro === "daily_limit" ? "Você chegou ao limite de uso do seu plano por enquanto." : "Não deu certo agora. Tente de novo em instantes.");

  const configurar = async (perfil: PerfilId, setores?: SetorId[], restricoes?: Record<string, string>) => {
    setSalvando(true);
    const r = await enviar({ acao: "configurar", perfil, setores: setores ?? PERFIS.find((p) => p.id === perfil)!.setores, restricoes: restricoes ?? d?.config?.restricoes ?? {} });
    setSalvando(false);
    if (!r.ok) return erroDe(r.status, r.j);
    setAjustes(false);
    ler();
  };

  const salvar = async (dados: Record<string, unknown>) => {
    if (!setor || !tipo) return;
    setSalvando(true);
    setAviso(null);
    const r = editando && editando !== "novo" ? await enviar({ acao: "atualizar", id: editando.id, dados }) : await enviar({ acao: "criar", setor: setor.id, tipo: tipo.id, dados });
    setSalvando(false);
    if (!r.ok) return erroDe(r.status, r.j);
    setEditando(null);
    ler();
  };

  const apagar = async (r: Registro) => {
    const x = await enviar({ acao: "apagar", id: r.id });
    if (!x.ok) return erroDe(x.status, x.j);
    ler();
  };

  const importar = async (f: File) => {
    if (!setor || !tipo) return;
    setAviso(null);
    const txt = await f.text();
    setSalvando(true);
    try {
      if (/\.xml$/i.test(f.name)) {
        const itens = lerNfe(txt);
        if (!itens.length) return setAviso("Não achei produtos nesse XML. Use o XML da nota fiscal eletrônica (NF-e).");
        const r = await enviar({ acao: "nota", itens });
        if (!r.ok) return erroDe(r.status, r.j);
        setAviso(`Nota lançada: ${itens.length} itens deram entrada no estoque${r.j.novos ? ` (${r.j.novos} produtos novos)` : ""}.`);
      } else {
        const [cab, ...linhas] = lerCsv(txt);
        if (!cab || !linhas.length) return setAviso("A planilha está vazia. Salve como CSV com os nomes das colunas na primeira linha.");
        const mapa = cab.map((h) => tipo.campos.find((c) => normal(c.nome) === normal(h) || normal(c.id) === normal(h) || normal(c.nome).startsWith(normal(h)) && normal(h).length > 3)?.id ?? null);
        if (!mapa.some(Boolean)) return setAviso(`Não reconheci as colunas. Use estes nomes na primeira linha: ${tipo.campos.map((c) => c.nome).join(", ")}.`);
        const lista = linhas.map((l) => {
          const o: Record<string, string> = {};
          mapa.forEach((id, i) => {
            if (!id) return;
            const c = tipo.campos.find((x) => x.id === id)!;
            o[id] = c.tipo === "data" ? dataIso(l[i] ?? "") : (l[i] ?? "").trim();
          });
          return o;
        });
        let feitos = 0;
        for (let i = 0; i < lista.length; i += 500) {
          const r = await enviar({ acao: "criar", setor: setor.id, tipo: tipo.id, lista: lista.slice(i, i + 500) });
          if (!r.ok) return erroDe(r.status, r.j);
          feitos += r.j.registros?.length ?? 0;
        }
        setAviso(`${feitos} de ${lista.length} linhas importadas${feitos < lista.length ? " (as outras estavam sem os campos obrigatórios)" : ""}.`);
      }
      ler();
    } finally {
      setSalvando(false);
      if (arquivo.current) arquivo.current.value = "";
    }
  };

  const perguntar = async (texto: string) => {
    if (!setor || texto.trim().length < 3) return;
    setPensando(true);
    setResposta(null);
    setAviso(null);
    const r = await enviar({ acao: "perguntar", setor: setor.id, pedido: texto, lang: idioma });
    setPensando(false);
    if (!r.ok) return erroDe(r.status, r.j);
    setResposta(r.j.texto);
  };

  if (falha === "conta")
    return (
      <div className="mx-auto max-w-md px-5 py-20 text-center">
        <Building2 className="mx-auto text-primary" size={28} />
        <p className="mt-4 text-muted">Entre na sua conta para usar a central da empresa.</p>
        <Link href="/login?next=/app/empresa" className="mt-5 inline-flex h-10 items-center rounded-xl bg-primary px-5 text-sm font-medium text-white">
          Entrar
        </Link>
      </div>
    );

  return (
    <div className="mx-auto w-full max-w-6xl px-4 py-8 sm:px-6">
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="flex items-center gap-2 text-2xl font-semibold tracking-tight">
            <Building2 size={22} className="text-primary" /> Central da empresa
          </h1>
          <p className="mt-1 max-w-2xl text-sm text-muted">
            {d?.espaco === "equipe" && d.equipe ? `Equipe ${d.equipe}: todos usam a mesma central.` : "A Aura cuidando de cada setor: marketing e tráfego, pré-vendas, vendas, pós-vendas, atendimento, suporte à rede, engenharia, desenvolvimento, financeiro, estoque, pessoas e diretoria."}
            {d?.unidadeTravada && ` Você vê só a unidade ${d.unidadeTravada}.`}
            {d?.semUnidade && " Sua unidade ainda não foi liberada: peça ao gestor da rede para colocar o seu e-mail em “Quem vê só a própria unidade”."}
          </p>
        </div>
        {d?.config && d.gestor && (
          <button type="button" onClick={() => setAjustes((x) => !x)} className="inline-flex h-9 items-center gap-2 rounded-lg border border-line px-3 text-sm">
            <Settings2 size={15} /> Ajustar setores
          </button>
        )}
      </header>

      {aviso && (
        <p role="status" className="mt-4 flex items-start justify-between gap-2 rounded-lg bg-primary/10 px-3 py-2 text-sm">
          {aviso}
          <button type="button" onClick={() => setAviso(null)} aria-label="Fechar">
            <X size={14} />
          </button>
        </p>
      )}
      {falha === "erro" && <p className="mt-6 text-sm text-muted">Não deu para carregar a central agora. Tente de novo em instantes.</p>}
      {!d && !falha && <Loader2 className="mx-auto mt-16 animate-spin text-muted" />}

      {/* Primeiro uso ou ajustes: escolher o tipo de empresa e os setores. */}
      {d && (!d.config || ajustes) && (
        <section className="mt-6">
          {!d.config && !d.gestor ? (
            <p className="text-sm text-muted">O gestor da equipe ainda não ligou a central. Peça para ele abrir esta página.</p>
          ) : (
            <>
              <h2 className="font-semibold">Que tipo de empresa é a sua?</h2>
              <p className="text-sm text-muted">A Aura liga os setores certos. Dá para mudar quando quiser.</p>
              <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {PERFIS.map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    disabled={salvando}
                    onClick={() => configurar(p.id)}
                    className={cn("rounded-2xl border p-4 text-left transition-colors hover:border-primary", d.config?.perfil === p.id ? "border-primary bg-primary/5" : "border-line bg-surface")}
                  >
                    <p className="font-semibold">{p.nome}</p>
                    <p className="mt-1 text-sm text-muted">{p.descricao}</p>
                    <p className="mt-2 text-xs text-primary">{p.setores.map((s) => SETORES.find((x) => x.id === s)!.nome).join(" · ")}</p>
                  </button>
                ))}
              </div>
              {d.config && (
                <div className="mt-6 rounded-2xl border border-line bg-surface p-4">
                  <p className="text-sm font-semibold">Setores ligados</p>
                  <div className="mt-2 flex flex-wrap gap-2">
                    {SETORES.map((s) => {
                      const on = d.config!.setores.includes(s.id);
                      return (
                        <button
                          key={s.id}
                          type="button"
                          onClick={() => configurar(d.config!.perfil, on ? d.config!.setores.filter((x) => x !== s.id) : [...d.config!.setores, s.id])}
                          className={cn("rounded-full border px-3 py-1 text-sm", on ? "border-primary bg-primary/10" : "border-line text-muted")}
                        >
                          {s.nome}
                        </button>
                      );
                    })}
                  </div>
                  {d.espaco === "equipe" && <Restricoes inicial={d.config.restricoes} onSalvar={(r) => configurar(d.config!.perfil, d.config!.setores, r)} />}
                </div>
              )}
            </>
          )}
        </section>
      )}

      {d?.config && !ajustes && setor && tipo && (
        <>
          {d.avisos.length > 0 && (
            <section className="mt-6 rounded-2xl border border-amber-500/40 bg-amber-500/5 p-4">
              <h2 className="flex items-center gap-2 text-sm font-semibold">
                <Bell size={15} className="text-amber-500" /> Precisa de atenção hoje ({d.avisos.length})
              </h2>
              <ul className="mt-2 max-h-40 space-y-1 overflow-y-auto text-sm">
                {d.avisos.slice(0, 40).map((a, i) => (
                  <li key={i} className="flex items-start gap-2">
                    <AlertTriangle size={14} className={cn("mt-0.5 shrink-0", a.nivel === "alerta" ? "text-red-500" : "text-amber-500")} />
                    <button type="button" className="text-left hover:underline" onClick={() => (setAba(a.setor), setTipoId(null))}>
                      <span className="text-muted">{SETORES.find((s) => s.id === a.setor)?.nome}:</span> {a.texto}
                    </button>
                  </li>
                ))}
              </ul>
            </section>
          )}

          <nav className="-mx-4 mt-6 flex gap-2 overflow-x-auto px-4 pb-1 [scrollbar-width:none]" aria-label="Setores">
            {ligados.map((s) => (
              <button
                key={s.id}
                type="button"
                onClick={() => (setAba(s.id), setTipoId(null), setEditando(null), setResposta(null), setBusca(""))}
                className={cn("shrink-0 rounded-full border px-4 py-1.5 text-sm", s.id === setor.id ? "border-primary bg-primary text-white" : "border-line bg-surface")}
              >
                {s.nome}
              </button>
            ))}
          </nav>
          <p className="mt-3 text-sm text-muted">{setor.descricao}</p>

          <div className="mt-4">
            <Indicadores setor={setor.id} regs={regsSetor} />
          </div>
          {setor.id === "trafego" && (
            <PainelRelatorios
              regs={regsSetor}
              relatorios={d.relatorios ?? []}
              gestor={d.gestor}
              automatico={!!d.config?.relatorioAuto}
              mesFechado={d.mesFechado ?? new Date().toISOString().slice(0, 7)}
              enviar={enviar}
              onMudou={ler}
              onErro={(st, j) => erroDe(st, j as { erro?: string })}
            />
          )}
          {setor.id === "suporte_rede" && <PainelSuporte token={d.config?.suporteToken ?? null} gestor={d.gestor} regs={regsSetor} enviar={enviar} onMudou={ler} onErro={(st, j) => erroDe(st, j as { erro?: string })} />}

          <div className="mt-6 grid gap-6 lg:grid-cols-[minmax(0,1fr)_380px]">
            <section className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                {setor.tipos.length > 1 &&
                  setor.tipos.map((t) => (
                    <button key={t.id} type="button" onClick={() => (setTipoId(t.id), setEditando(null))} className={cn("rounded-lg px-3 py-1.5 text-sm", t.id === tipo.id ? "bg-primary/10 font-medium text-primary" : "text-muted")}>
                      {t.plural}
                    </button>
                  ))}
                <input value={busca} onChange={(e) => setBusca(e.target.value)} placeholder="Buscar" className="order-last h-9 w-full min-w-0 rounded-lg sm:order-none sm:w-auto sm:flex-1 border border-line bg-bg px-3 text-sm outline-none focus:border-primary" />
                <button type="button" onClick={() => setEditando("novo")} className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-primary px-3 text-sm font-medium text-white">
                  <Plus size={15} /> {tipo.nome}
                </button>
                <button type="button" onClick={() => arquivo.current?.click()} disabled={salvando} title="Importar planilha CSV (ou XML da nota fiscal no estoque)" className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-line px-3 text-sm">
                  {salvando ? <Loader2 size={15} className="animate-spin" /> : <FileUp size={15} />} Importar
                </button>
                <input ref={arquivo} type="file" accept={setor.id === "estoque" ? ".csv,.xml,text/csv,text/xml" : ".csv,text/csv"} hidden onChange={(e) => e.target.files?.[0] && importar(e.target.files[0])} />
              </div>
              <p className="mt-2 text-xs text-muted">
                Importar: planilha salva como CSV, com as colunas {tipo.campos.map((c) => c.nome).join(", ")}.{setor.id === "estoque" && " No estoque, o XML da nota fiscal (NF-e) dá entrada nos produtos."}
              </p>

              {editando && (
                <div className="mt-4">
                  <Formulario key={editando === "novo" ? "novo" : editando.id} tipo={tipo} inicial={editando === "novo" ? null : editando.dados} onSalvar={salvar} onFechar={() => setEditando(null)} salvando={salvando} />
                </div>
              )}

              <div className="mt-4 overflow-x-auto rounded-2xl border border-line">
                <table className="w-full text-sm">
                  <thead className="bg-surface text-left text-xs text-muted">
                    <tr>
                      {tipo.campos.filter((c) => c.lista).map((c) => (
                        <th key={c.id} className="whitespace-nowrap px-3 py-2 font-medium">
                          {c.nome}
                        </th>
                      ))}
                      <th className="w-16" />
                    </tr>
                  </thead>
                  <tbody>
                    {regsTipo.slice(0, 300).map((r) => (
                      <tr key={r.id} className="border-t border-line">
                        {tipo.campos.filter((c) => c.lista).map((c) => (
                          <td key={c.id} className={cn("max-w-[220px] truncate whitespace-nowrap px-3 py-2", setor.id === "estoque" && c.id === "quantidade" && num(r.dados.minimo) > 0 && num(r.dados.quantidade) < num(r.dados.minimo) && "font-semibold text-red-500")}>
                            {mostrar(c, r.dados[c.id])}
                          </td>
                        ))}
                        <td className="whitespace-nowrap px-2 py-1 text-right">
                          <button type="button" onClick={() => setEditando(r)} aria-label="Editar" className="rounded p-1.5 text-muted hover:text-text">
                            <Pencil size={14} />
                          </button>
                          {(d.espaco === "pessoal" || d.gestor) && (
                            <button type="button" onClick={() => apagar(r)} aria-label="Apagar" className="rounded p-1.5 text-muted hover:text-red-500">
                              <Trash2 size={14} />
                            </button>
                          )}
                        </td>
                      </tr>
                    ))}
                    {!regsTipo.length && (
                      <tr>
                        <td colSpan={9} className="px-3 py-8 text-center text-muted">
                          Nada aqui ainda. Cadastre o primeiro ou importe uma planilha.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
              {regsTipo.length > 300 && <p className="mt-2 text-xs text-muted">Mostrando 300 de {regsTipo.length}. Use a busca para achar os outros.</p>}
            </section>

            <aside className="rounded-2xl border border-line bg-surface p-4 lg:sticky lg:top-4 lg:self-start">
              <h2 className="flex items-center gap-2 font-semibold">
                <Sparkles size={16} className="text-primary" /> Assistente de {setor.nome.toLowerCase()}
              </h2>
              <p className="mt-1 text-xs text-muted">Lê os registros deste setor e faz as contas. Não inventa número que não está aqui.</p>
              <div className="mt-3 flex flex-col gap-2">
                {setor.acoes.map((a) => (
                  <button key={a.id} type="button" disabled={pensando} onClick={() => perguntar(a.pedido)} className="rounded-lg border border-line bg-bg px-3 py-2 text-left text-sm hover:border-primary disabled:opacity-50">
                    {a.nome}
                  </button>
                ))}
              </div>
              <form
                className="mt-3"
                onSubmit={(e) => {
                  e.preventDefault();
                  perguntar(pedido);
                }}
              >
                <textarea value={pedido} onChange={(e) => setPedido(e.target.value)} rows={3} maxLength={4000} placeholder="Pergunte qualquer coisa sobre este setor" className="w-full resize-y rounded-lg border border-line bg-bg p-2 text-sm outline-none focus:border-primary" />
                <button type="submit" disabled={pensando || pedido.trim().length < 3} className="mt-2 inline-flex h-9 w-full items-center justify-center gap-2 rounded-lg bg-primary text-sm font-medium text-white disabled:opacity-50">
                  {pensando ? <Loader2 size={14} className="animate-spin" /> : <Sparkles size={14} />} {pensando ? "Analisando…" : "Perguntar"}
                </button>
              </form>
              {resposta && (
                <div className="mt-4 max-h-[60vh] overflow-y-auto border-t border-line pt-3 text-sm">
                  <Markdown>{resposta}</Markdown>
                </div>
              )}
            </aside>
          </div>
        </>
      )}
    </div>
  );
}

/** Pessoas que só veem a própria unidade (gerente de loja ou franqueado). */
function Restricoes({ inicial, onSalvar }: { inicial: Record<string, string>; onSalvar: (r: Record<string, string>) => void }) {
  const [linhas, setLinhas] = useState<[string, string][]>(Object.entries(inicial).length ? Object.entries(inicial) : [["", ""]]);
  return (
    <div className="mt-5 border-t border-line pt-4">
      <p className="text-sm font-semibold">Quem vê só a própria unidade</p>
      <p className="text-xs text-muted">Coloque o e-mail com que a pessoa foi convidada e o nome da unidade: ela verá e mexerá só nos registros daquela unidade. Para alguém da franqueadora ver todas, escreva * no lugar da unidade. Em rede de franquias, quem não estiver nesta lista não vê nada até ser liberado.</p>
      <div className="mt-2 space-y-2">
        {linhas.map(([e, u], i) => (
          <div key={i} className="flex gap-2">
            <input value={e} onChange={(x) => setLinhas(linhas.map((l, j) => (j === i ? [x.target.value, l[1]] : l)))} placeholder="email@empresa.com" className="h-9 min-w-0 flex-1 rounded-lg border border-line bg-bg px-3 text-sm" />
            <input value={u} onChange={(x) => setLinhas(linhas.map((l, j) => (j === i ? [l[0], x.target.value] : l)))} placeholder="Unidade" className="h-9 min-w-0 flex-1 rounded-lg border border-line bg-bg px-3 text-sm" />
          </div>
        ))}
      </div>
      <div className="mt-2 flex gap-2">
        <button type="button" onClick={() => setLinhas([...linhas, ["", ""]])} className="h-9 rounded-lg border border-line px-3 text-sm">
          + Pessoa
        </button>
        <button type="button" onClick={() => onSalvar(Object.fromEntries(linhas.filter(([e, u]) => e.trim() && u.trim()).map(([e, u]) => [e.trim().toLowerCase(), u.trim()])))} className="h-9 rounded-lg bg-primary px-4 text-sm font-medium text-white">
          Salvar
        </button>
      </div>
    </div>
  );
}
