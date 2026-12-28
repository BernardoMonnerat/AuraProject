"use client";

/**
 * Painéis da rede de franquias na central da empresa (2.21.0):
 * - Relatórios de tráfego: tabela por unidade do mês, relatório de cada franqueado com link próprio, automático no dia 1.
 * - Suporte aos franqueados: link aberto onde a Aura responde pela base e abre chamado quando não sabe.
 */
import { useMemo, useState } from "react";
import { Check, Copy, ExternalLink, FileBarChart2, KeyRound, LifeBuoy, Loader2, MessageCircle, RefreshCw } from "lucide-react";
import type { Registro } from "@/lib/empresa-setores";
import { CHAVES, formatar, mesesComDados, nomeMes, porUnidade } from "@/lib/empresa-trafego";
import { cn } from "@/lib/utils";

export type RelatorioSalvo = { id: string; unidade: string; mes: string; token: string; automatico: boolean; created_at: string };
type Envio = (corpo: Record<string, unknown>) => Promise<{ ok: boolean; status: number; j: Record<string, unknown> }>;

function useCopiar() {
  const [copiado, setCopiado] = useState<string | null>(null);
  return {
    copiado,
    copiar: async (id: string, texto: string) => {
      await navigator.clipboard.writeText(texto).catch(() => undefined);
      setCopiado(id);
      setTimeout(() => setCopiado(null), 1800);
    },
  };
}

const origem = () => (typeof window === "undefined" ? "" : window.location.origin);

export function PainelRelatorios({ regs, relatorios, gestor, automatico, mesFechado, enviar, onMudou, onErro }: {
  regs: Registro[];
  relatorios: RelatorioSalvo[];
  gestor: boolean;
  automatico: boolean;
  mesFechado: string;
  enviar: Envio;
  onMudou: () => void;
  onErro: (s: number, j: Record<string, unknown>) => void;
}) {
  const meses = useMemo(() => mesesComDados(regs), [regs]);
  const [mes, setMes] = useState<string>(meses[0] ?? mesFechado);
  const mesAtivo = meses.includes(mes) ? mes : (meses[0] ?? mesFechado);
  const tabela = useMemo(() => [...porUnidade(regs, mesAtivo)].sort((a, b) => b[1].investimento - a[1].investimento), [regs, mesAtivo]);
  const doMes = relatorios.filter((r) => r.mes === mesAtivo);
  const [gerando, setGerando] = useState(false);
  const { copiado, copiar } = useCopiar();

  const gerar = async () => {
    setGerando(true);
    const r = await enviar({ acao: "relatorios", mes: mesAtivo });
    setGerando(false);
    if (!r.ok) return onErro(r.status, r.j);
    onMudou();
  };
  const ligar = async () => {
    const r = await enviar({ acao: "relatorio_auto", ligado: !automatico });
    if (!r.ok) return onErro(r.status, r.j);
    onMudou();
  };

  return (
    <section className="mt-6 rounded-2xl border border-line bg-surface p-4 sm:p-5" aria-labelledby="rel-franq">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 id="rel-franq" className="flex items-center gap-2 font-semibold"><FileBarChart2 size={18} className="text-primary" /> Relatórios dos franqueados</h2>
          <p className="mt-1 max-w-2xl text-sm text-muted">
            Cada unidade recebe um link com os próprios números, a mediana da rede e o que melhorar. Nenhum franqueado vê o número de outra unidade.
          </p>
        </div>
        {meses.length > 0 && (
          <select value={mesAtivo} onChange={(e) => setMes(e.target.value)} className="h-9 rounded-lg border border-line bg-bg px-3 text-sm" aria-label="Mês">
            {meses.map((m) => <option key={m} value={m}>{nomeMes(m)}</option>)}
          </select>
        )}
      </div>

      {tabela.length === 0 ? (
        <p className="mt-4 rounded-xl border border-dashed border-line p-4 text-sm text-muted">
          Lance os resultados de campanha (à esquerda, ou importe a planilha do gerenciador de anúncios em CSV) com mês e unidade. A tabela e os relatórios aparecem aqui.
        </p>
      ) : (
        <div className="mt-4 overflow-x-auto rounded-xl border border-line">
          <table className="w-full min-w-[760px] text-sm">
            <thead className="bg-bg text-left text-xs text-muted">
              <tr>
                <th className="px-3 py-2 font-medium">Unidade</th>
                <th className="px-3 py-2 font-medium">Investimento</th>
                <th className="px-3 py-2 font-medium">Leads</th>
                <th className="px-3 py-2 font-medium">MQL</th>
                {CHAVES.map((c) => <th key={c.id} className="px-3 py-2 font-medium">{c.nome}</th>)}
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {tabela.map(([u, m]) => (
                <tr key={u}>
                  <td className="px-3 py-2 font-medium">{u}</td>
                  <td className="px-3 py-2">{formatar("investimento", m.investimento)}</td>
                  <td className="px-3 py-2">{formatar("leads", m.leads)}</td>
                  <td className="px-3 py-2">{formatar("mql", m.mql)}</td>
                  {CHAVES.map((c) => <td key={c.id} className="px-3 py-2">{formatar(c.id, m[c.id])}</td>)}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {gestor && (
        <div className="mt-4 flex flex-wrap items-center gap-2">
          <button type="button" onClick={gerar} disabled={gerando || !tabela.length} className="inline-flex h-9 items-center gap-2 rounded-lg bg-primary px-4 text-sm font-medium text-white disabled:opacity-50">
            {gerando ? <Loader2 size={14} className="animate-spin" /> : <RefreshCw size={14} />} {doMes.length ? "Atualizar" : "Gerar"} relatórios de {nomeMes(mesAtivo)}
          </button>
          <label className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-line px-3 py-1.5 text-sm">
            <input type="checkbox" checked={automatico} onChange={ligar} className="accent-[var(--color-primary,#2563eb)]" />
            Gerar sozinho todo dia 1 (mês que fechou)
          </label>
        </div>
      )}

      {doMes.length > 0 && (
        <ul className="mt-4 grid gap-2 sm:grid-cols-2">
          {doMes.map((r) => {
            const link = `${origem()}/franquia/relatorio/${r.token}`;
            const msg = `Olá! Segue o relatório de tráfego da unidade ${r.unidade} de ${nomeMes(r.mes)}: ${link}`;
            return (
              <li key={r.id} className="flex items-center justify-between gap-2 rounded-xl border border-line bg-bg px-3 py-2">
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium">{r.unidade}</p>
                  <p className="text-[11px] text-muted">{r.automatico ? "Gerado sozinho" : "Gerado agora"} · {new Date(r.created_at).toLocaleDateString("pt-BR")}</p>
                </div>
                <div className="flex shrink-0 gap-1">
                  <a href={link} target="_blank" rel="noreferrer" className="grid h-8 w-8 place-items-center rounded-lg border border-line" title="Abrir"><ExternalLink size={14} /></a>
                  <button type="button" onClick={() => copiar(r.id, link)} className="grid h-8 w-8 place-items-center rounded-lg border border-line" title="Copiar link">
                    {copiado === r.id ? <Check size={14} className="text-emerald-600" /> : <Copy size={14} />}
                  </button>
                  <a href={`https://wa.me/?text=${encodeURIComponent(msg)}`} target="_blank" rel="noreferrer" className="grid h-8 w-8 place-items-center rounded-lg border border-line" title="Mandar no WhatsApp"><MessageCircle size={14} /></a>
                  {gestor && (
                    <button
                      type="button"
                      title="Trocar o link (o antigo para de abrir)"
                      onClick={async () => {
                        const res = await enviar({ acao: "relatorio_trocar_link", id: r.id });
                        if (res.ok) onMudou();
                        else onErro(res.status, res.j);
                      }}
                      className="grid h-8 w-8 place-items-center rounded-lg border border-line"
                    >
                      <KeyRound size={14} />
                    </button>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}

export function PainelSuporte({ token, gestor, regs, enviar, onMudou, onErro }: {
  token: string | null;
  gestor: boolean;
  regs: Registro[];
  enviar: Envio;
  onMudou: () => void;
  onErro: (s: number, j: Record<string, unknown>) => void;
}) {
  const { copiado, copiar } = useCopiar();
  const [mexendo, setMexendo] = useState(false);
  const chamados = regs.filter((r) => r.tipo === "chamado");
  const pelaAura = chamados.filter((r) => r.dados.status === "Respondido pela Aura").length;
  const base = regs.filter((r) => r.tipo === "artigo").length;
  if (!gestor) return null;
  const link = token ? `${origem()}/franquia/suporte/${token}` : null;
  const mudar = async (desligar: boolean) => {
    setMexendo(true);
    const r = await enviar({ acao: "suporte_link", desligar });
    setMexendo(false);
    if (!r.ok) return onErro(r.status, r.j);
    onMudou();
  };
  return (
    <section className="mt-6 rounded-2xl border border-line bg-surface p-4 sm:p-5" aria-labelledby="sup-franq">
      <h2 id="sup-franq" className="flex items-center gap-2 font-semibold"><LifeBuoy size={18} className="text-primary" /> Suporte automático aos franqueados</h2>
      <p className="mt-1 max-w-2xl text-sm text-muted">
        Mande este link para a rede. O franqueado escolhe a unidade e pergunta; a Aura responde só com a sua base de respostas. Quando a base não cobre, vira chamado aqui.
        {chamados.length > 0 && ` Até agora: ${chamados.length} chamado(s), ${pelaAura} resolvido(s) pela Aura.`}
      </p>
      {base === 0 && <p className="mt-3 rounded-xl border border-amber-500/40 bg-amber-500/10 px-3 py-2 text-sm">Cadastre a base de respostas (aba “Base de respostas”) antes de mandar o link: sem ela, toda pergunta vira chamado.</p>}
      <div className={cn("mt-4 flex flex-wrap items-center gap-2", !link && "justify-start")}>
        {link ? (
          <>
            <code className="max-w-full truncate rounded-lg border border-line bg-bg px-3 py-2 text-xs">{link}</code>
            <button type="button" onClick={() => copiar("sup", link)} className="inline-flex h-9 items-center gap-2 rounded-lg border border-line px-3 text-sm">
              {copiado === "sup" ? <Check size={14} className="text-emerald-600" /> : <Copy size={14} />} Copiar
            </button>
            <button type="button" onClick={() => mudar(false)} disabled={mexendo} className="h-9 rounded-lg border border-line px-3 text-sm">Trocar link</button>
            <button type="button" onClick={() => mudar(true)} disabled={mexendo} className="h-9 rounded-lg px-3 text-sm text-muted hover:text-text">Desligar</button>
          </>
        ) : (
          <button type="button" onClick={() => mudar(false)} disabled={mexendo} className="inline-flex h-9 items-center gap-2 rounded-lg bg-primary px-4 text-sm font-medium text-white disabled:opacity-50">
            {mexendo && <Loader2 size={14} className="animate-spin" />} Criar link de suporte
          </button>
        )}
      </div>
    </section>
  );
}
