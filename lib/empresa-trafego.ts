/**
 * Contas de tráfego pago da central da empresa (2.21.0): servem na tela, nos avisos, no relatório automático
 * de cada franqueado e na página pública do relatório. Sem IA e sem segredo: só conta em cima dos registros.
 *
 * Regras (as mesmas para todo mundo):
 * - CTR = cliques / impressões · CPC = investimento / cliques · CPL = investimento / leads
 * - Custo por MQL = investimento / MQL · ROAS = receita / investimento · CAC = investimento / vendas
 * - Taxa de MQL = MQL / leads (MQL e SQL vêm do registro; nunca são somados um dentro do outro)
 * - A rede aparece só como mediana: o franqueado nunca vê o número de outra unidade.
 */
import { mediana, num, type Registro } from "./empresa-setores";

export type Totais = { investimento: number; impressoes: number; cliques: number; leads: number; mql: number; sql: number; vendas: number; receita: number };
export type Metricas = Totais & { ctr: number | null; cpc: number | null; cpl: number | null; cpmql: number | null; taxaMql: number | null; taxaSql: number | null; roas: number | null; cac: number | null };
export type ChaveMetrica = "ctr" | "cpc" | "cpl" | "cpmql" | "taxaMql" | "roas" | "cac";

const vazio = (): Totais => ({ investimento: 0, impressoes: 0, cliques: 0, leads: 0, mql: 0, sql: 0, vendas: 0, receita: 0 });
const div = (a: number, b: number) => (b > 0 ? a / b : null);

export function metricas(t: Totais): Metricas {
  return {
    ...t,
    ctr: div(t.cliques, t.impressoes),
    cpc: div(t.investimento, t.cliques),
    cpl: div(t.investimento, t.leads),
    cpmql: div(t.investimento, t.mql),
    taxaMql: div(t.mql, t.leads),
    taxaSql: div(t.sql, t.leads),
    roas: t.receita > 0 ? div(t.receita, t.investimento) : null,
    cac: div(t.investimento, t.vendas),
  };
}

export const resultados = (regs: Registro[]) => regs.filter((r) => r.setor === "trafego" && r.tipo === "resultado");
export const unidadeDoResultado = (r: Registro) => String(r.dados.unidade ?? "").trim() || "Geral";

export function somar(regs: Registro[]): Totais {
  const t = vazio();
  for (const r of regs) for (const k of Object.keys(t) as (keyof Totais)[]) t[k] += num(r.dados[k]);
  return t;
}

/** Meses com resultado, do mais novo para o mais velho. */
export const mesesComDados = (regs: Registro[]) => [...new Set(resultados(regs).map((r) => String(r.dados.mes ?? "")).filter((m) => /^\d{4}-\d{2}$/.test(m)))].sort().reverse();

export function mesAnterior(mes: string): string {
  const [a, m] = mes.split("-").map(Number);
  const d = new Date(Date.UTC(a, m - 2, 1));
  return d.toISOString().slice(0, 7);
}

/** Métricas por unidade num mês. */
export function porUnidade(regs: Registro[], mes: string): Map<string, Metricas> {
  const grupos = new Map<string, Registro[]>();
  for (const r of resultados(regs)) {
    if (r.dados.mes !== mes) continue;
    const u = unidadeDoResultado(r);
    grupos.set(u, [...(grupos.get(u) ?? []), r]);
  }
  return new Map([...grupos].map(([u, lista]) => [u, metricas(somar(lista))]));
}

export const CHAVES: { id: ChaveMetrica; nome: string; melhor: "maior" | "menor" }[] = [
  { id: "ctr", nome: "CTR", melhor: "maior" },
  { id: "cpc", nome: "CPC", melhor: "menor" },
  { id: "cpl", nome: "CPL", melhor: "menor" },
  { id: "cpmql", nome: "Custo por MQL", melhor: "menor" },
  { id: "taxaMql", nome: "Leads que viram MQL", melhor: "maior" },
  { id: "roas", nome: "ROAS", melhor: "maior" },
  { id: "cac", nome: "CAC", melhor: "menor" },
];

export type RelatorioUnidade = {
  unidade: string;
  mes: string;
  rede: number; // quantas unidades com dados no mês
  atual: Metricas;
  anterior: Metricas | null;
  mediana: Partial<Record<ChaveMetrica, number>>;
  posicao: Partial<Record<ChaveMetrica, { lugar: number; de: number }>>;
  porCanal: { canal: string; m: Metricas }[];
  pontos: string[]; // o que foi bem e o que olhar, em frases (sem IA)
};

/** Relatório de uma unidade: os números dela, o mês anterior, a mediana e a posição na rede, por canal. */
export function relatorioDaUnidade(regs: Registro[], unidade: string, mes: string): RelatorioUnidade | null {
  const mapa = porUnidade(regs, mes);
  const atual = mapa.get(unidade);
  if (!atual) return null;
  const ant = porUnidade(regs, mesAnterior(mes)).get(unidade) ?? null;
  const med: RelatorioUnidade["mediana"] = {};
  const pos: RelatorioUnidade["posicao"] = {};
  for (const c of CHAVES) {
    const vals = [...mapa.values()].map((m) => m[c.id]).filter((v): v is number => v !== null);
    if (vals.length) med[c.id] = mediana(vals);
    const meu = atual[c.id];
    if (meu !== null && vals.length >= 2) {
      const melhores = vals.filter((v) => (c.melhor === "maior" ? v > meu : v < meu)).length;
      pos[c.id] = { lugar: melhores + 1, de: vals.length };
    }
  }
  const canais = new Map<string, Registro[]>();
  for (const r of resultados(regs)) if (r.dados.mes === mes && unidadeDoResultado(r) === unidade) canais.set(String(r.dados.canal ?? "Outro"), [...(canais.get(String(r.dados.canal ?? "Outro")) ?? []), r]);
  const porCanal = [...canais].map(([canal, l]) => ({ canal, m: metricas(somar(l)) })).sort((a, b) => b.m.investimento - a.m.investimento);
  return { unidade, mes, rede: mapa.size, atual, anterior: ant, mediana: med, posicao: pos, porCanal, pontos: pontos(atual, ant, med, porCanal) };
}

function pontos(a: Metricas, ant: Metricas | null, med: RelatorioUnidade["mediana"], canais: { canal: string; m: Metricas }[]): string[] {
  const out: string[] = [];
  const pct = (x: number) => `${Math.round(x * 100)}%`;
  if (a.investimento > 0 && a.leads === 0) out.push("Houve investimento e nenhum lead: confira o formulário, o público e se a campanha ficou no ar.");
  if (a.cpl !== null && med.cpl) {
    if (a.cpl <= med.cpl * 0.8) out.push(`CPL ${pct(1 - a.cpl / med.cpl)} abaixo da mediana da rede: a campanha está trazendo lead barato.`);
    else if (a.cpl >= med.cpl * 1.3) out.push(`CPL ${pct(a.cpl / med.cpl - 1)} acima da mediana da rede: vale trocar criativo ou público antes de aumentar a verba.`);
  }
  if (a.taxaMql !== null && med.taxaMql) {
    if (a.taxaMql < med.taxaMql * 0.7) out.push(`Só ${pct(a.taxaMql)} dos leads viraram MQL (mediana da rede: ${pct(med.taxaMql)}). O lead está chegando, mas não é o público certo ou falta qualificar.`);
    else if (a.taxaMql > med.taxaMql * 1.2) out.push(`${pct(a.taxaMql)} dos leads viraram MQL, acima da mediana da rede (${pct(med.taxaMql)}).`);
  } else if (a.leads >= 10 && a.mql === 0) out.push("Nenhum MQL marcado no mês: sem essa marcação não dá para saber a qualidade dos leads.");
  if (a.roas !== null) out.push(a.roas >= 1 ? `Cada R$ 1 investido voltou R$ ${a.roas.toFixed(2).replace(".", ",")} em vendas (ROAS).` : `ROAS de ${a.roas.toFixed(2).replace(".", ",")}: as vendas do mês não pagaram o investimento.`);
  if (ant && ant.cpl !== null && a.cpl !== null && Math.abs(a.cpl / ant.cpl - 1) >= 0.2) out.push(a.cpl < ant.cpl ? `CPL caiu ${pct(1 - a.cpl / ant.cpl)} sobre o mês anterior.` : `CPL subiu ${pct(a.cpl / ant.cpl - 1)} sobre o mês anterior.`);
  if (canais.length >= 2) {
    const comLead = canais.filter((c) => c.m.cpl !== null);
    if (comLead.length >= 2) {
      const melhor = [...comLead].sort((x, y) => x.m.cpl! - y.m.cpl!)[0];
      out.push(`Canal com o lead mais barato: ${melhor.canal}.`);
    }
  }
  if (a.cliques > 0 && a.leads > 0 && a.leads / a.cliques < 0.03) out.push("Menos de 3% dos cliques viraram lead: a página ou o formulário estão perdendo gente.");
  return out.slice(0, 6);
}

/** Formatação para a tela e a página do relatório (sempre em reais: a central da empresa é em reais). */
export function formatar(chave: ChaveMetrica | keyof Totais, v: number | null): string {
  if (v === null || !Number.isFinite(v)) return "–";
  if (chave === "ctr" || chave === "taxaMql") return `${(v * 100).toFixed(1).replace(".", ",")}%`;
  if (chave === "roas") return v.toFixed(2).replace(".", ",");
  if (["cpc", "cpl", "cpmql", "cac", "investimento", "receita"].includes(chave)) return v.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
  return Math.round(v).toLocaleString("pt-BR");
}

export const nomeMes = (mes: string) => {
  const [a, m] = mes.split("-").map(Number);
  return new Date(Date.UTC(a, m - 1, 15)).toLocaleDateString("pt-BR", { month: "long", year: "numeric", timeZone: "UTC" });
};
