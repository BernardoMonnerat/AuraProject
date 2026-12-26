import "server-only";
import { randomBytes } from "node:crypto";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Registro } from "./empresa-setores";
import { porUnidade, relatorioDaUnidade, type RelatorioUnidade } from "./empresa-trafego";
import { log } from "./log";

/**
 * Relatórios de tráfego dos franqueados (2.21.0). Um por unidade e por mês, com link próprio (token longo e
 * aleatório) que mostra só a unidade dela. Gerados pelo botão da central ou sozinhos no dia 1 (rotina diária).
 * Gerar de novo o mesmo mês atualiza os números e mantém o link.
 */
export type Espaco = { equipe_id: string | null; dono: string };
export type RelatorioSalvo = { id: string; unidade: string; mes: string; token: string; automatico: boolean; created_at: string };

export const novoToken = () => randomBytes(24).toString("base64url");
export const TOKEN = /^[A-Za-z0-9_-]{24,64}$/;

// eslint-disable-next-line @typescript-eslint/no-explicit-any -- filtro genérico sobre os construtores do Supabase
function doEspaco<Q>(q: Q, e: Espaco): Q {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const x = q as any;
  return (e.equipe_id ? x.eq("equipe_id", e.equipe_id) : x.eq("dono", e.dono).is("equipe_id", null)) as Q;
}

/** Gera (ou atualiza) o relatório de cada unidade com resultado no mês. Devolve quantos ficaram prontos. */
export async function gerarRelatorios(admin: SupabaseClient, e: Espaco, mes: string, automatico: boolean): Promise<{ prontos: number; unidades: string[] }> {
  const { data, error } = await doEspaco(admin.from("empresa_registros").select("id, setor, tipo, dados, unidade, updated_at").eq("setor", "trafego").limit(5000), e);
  if (error) throw new Error(`ler_trafego: ${error.message}`);
  const regs = (data ?? []) as Registro[];
  const unidades = [...porUnidade(regs, mes).keys()];
  if (!unidades.length) return { prontos: 0, unidades: [] };
  const { data: existentes } = await doEspaco(admin.from("empresa_relatorios").select("id, unidade").eq("mes", mes), e);
  const jaTem = new Map((existentes ?? []).map((r) => [r.unidade as string, r.id as string]));
  let prontos = 0;
  for (const u of unidades) {
    const rel = relatorioDaUnidade(regs, u, mes);
    if (!rel) continue;
    const id = jaTem.get(u);
    const q = id
      ? admin.from("empresa_relatorios").update({ dados: rel, automatico }).eq("id", id)
      : admin.from("empresa_relatorios").insert({ ...e, unidade: u.slice(0, 120), mes, dados: rel, token: novoToken(), automatico });
    const { error: err } = await q;
    if (err) log.warn("empresa_relatorio_falhou", { err: err.message, mes });
    else prontos++;
  }
  return { prontos, unidades };
}

export async function listarRelatorios(admin: SupabaseClient, e: Espaco, unidade: string | null): Promise<RelatorioSalvo[]> {
  let q = doEspaco(admin.from("empresa_relatorios").select("id, unidade, mes, token, automatico, created_at").order("mes", { ascending: false }).order("unidade").limit(300), e);
  if (unidade) q = q.eq("unidade", unidade);
  const { data } = await q;
  return (data ?? []) as RelatorioSalvo[];
}

/** Para a página pública: o relatório pelo token (só ele, sem nada de outra unidade). */
export async function relatorioPorToken(admin: SupabaseClient, token: string): Promise<{ dados: RelatorioUnidade; equipe: string | null } | null> {
  if (!TOKEN.test(token)) return null;
  const { data } = await admin.from("empresa_relatorios").select("dados, equipe_id").eq("token", token).maybeSingle();
  if (!data) return null;
  let equipe: string | null = null;
  if (data.equipe_id) {
    const { data: eq } = await admin.from("equipes").select("nome").eq("id", data.equipe_id).maybeSingle();
    equipe = (eq?.nome as string) ?? null;
  }
  return { dados: data.dados as RelatorioUnidade, equipe };
}

/** Mês fechado anterior a hoje (AAAA-MM), no fuso de Brasília. */
export function mesFechado(agora = new Date()): string {
  const br = new Date(agora.getTime() - 3 * 3600_000);
  return new Date(Date.UTC(br.getUTCFullYear(), br.getUTCMonth() - 1, 1)).toISOString().slice(0, 7);
}
