/**
 * Limites de quem usa a Aura sem conta (plano "visitante" em lib/plans.ts).
 * Com SUPABASE_SERVICE_ROLE_KEY: conta no banco (tabela uso_visitantes), vale entre servidores.
 * Sem ela: conta na memória deste servidor (bom para teste; em produção configure a chave).
 * A pessoa é identificada por um resumo do IP; nada pessoal fica gravado.
 */
import "server-only";
import { createHash } from "node:crypto";
import { createAdminClient } from "@/lib/supabase/admin";
import { PLANS } from "@/lib/plans";
import { log } from "@/lib/log";

/** Teto de gasto de TODOS os visitantes juntos por dia (US$). Passou disso, o chat pede para criar conta. */
export const TETO_VISITANTES_DIA_USD = Number(process.env.AURA_TETO_VISITANTES_USD ?? 1) || 1;
/** Teto de gasto de TODAS as contas do plano grátis juntas por dia (US$). Passou disso, o grátis pausa até amanhã. */
export const TETO_GRATIS_DIA_USD = Number(process.env.AURA_TETO_GRATIS_USD ?? 3) || 3;
const TOTAL = "__total__";
const TOTAL_GRATIS = "__gratis__";

const hoje = () => new Date().toISOString().slice(0, 10);
export function chaveVisitante(ip: string): string {
  const sal = process.env.AURA_SAL_VISITANTE ?? "aura";
  return "v:" + createHash("sha256").update(`${sal}|${ip}`).digest("hex").slice(0, 32);
}

type Uso = { pedidos: number; custo: number };
const memoria = new Map<string, Uso>(); // chave|dia → uso

async function ler(chave: string): Promise<Uso> {
  const admin = createAdminClient();
  if (admin) {
    const { data, error } = await admin.from("uso_visitantes").select("pedidos, custo").eq("chave", chave).eq("dia", hoje()).maybeSingle();
    if (!error) return { pedidos: Number(data?.pedidos ?? 0), custo: Number(data?.custo ?? 0) };
    log.warn("uso_visitante_leitura_falhou", { err: error });
  }
  return memoria.get(`${chave}|${hoje()}`) ?? { pedidos: 0, custo: 0 };
}

async function somar(chave: string, pedidos: number, custo: number) {
  const admin = createAdminClient();
  if (admin) {
    const { error } = await admin.rpc("somar_uso_visitante", { p_chave: chave, p_pedidos: pedidos, p_custo: custo });
    if (!error) return;
    log.warn("uso_visitante_gravacao_falhou", { err: error });
  }
  const k = `${chave}|${hoje()}`;
  const u = memoria.get(k) ?? { pedidos: 0, custo: 0 };
  memoria.set(k, { pedidos: Math.max(0, u.pedidos + pedidos), custo: u.custo + custo });
  if (memoria.size > 20_000) memoria.clear(); // nunca cresce sem limite
}

export type SituacaoVisitante = { usadas: number; limite: number; restantes: number; bloqueio: null | "daily_limit" | "servidor_cheio" };

/** Quanto este visitante já usou hoje e se pode perguntar de novo. */
export async function situacaoVisitante(ip: string): Promise<SituacaoVisitante> {
  const plano = PLANS.visitante;
  const [eu, total] = await Promise.all([ler(chaveVisitante(ip)), ler(TOTAL)]);
  const restantes = Math.max(0, plano.dailyRequests - eu.pedidos);
  let bloqueio: SituacaoVisitante["bloqueio"] = null;
  if (restantes <= 0 || eu.custo >= plano.dailyCostUsd) bloqueio = "daily_limit";
  else if (total.custo >= TETO_VISITANTES_DIA_USD) bloqueio = "servidor_cheio";
  return { usadas: eu.pedidos, limite: plano.dailyRequests, restantes: bloqueio === "daily_limit" ? 0 : restantes, bloqueio };
}

/** Registra um pedido de visitante (conta o pedido já no início; o custo chega no fim). */
export const contarPedidoVisitante = (ip: string) => somar(chaveVisitante(ip), 1, 0);
/** Devolve a pergunta quando a resposta falhou (não foi culpa do visitante). */
export const devolverPedidoVisitante = (ip: string) => somar(chaveVisitante(ip), -1, 0);
export async function somarCustoVisitante(ip: string, custoUsd: number) {
  if (!(custoUsd > 0)) return;
  await Promise.all([somar(chaveVisitante(ip), 0, custoUsd), somar(TOTAL, 0, custoUsd)]);
}

/** O plano grátis inteiro já gastou o teto de hoje? (Protege o caixa quando muita gente entra de uma vez.) */
export async function gratisNoTeto(): Promise<boolean> {
  return (await ler(TOTAL_GRATIS)).custo >= TETO_GRATIS_DIA_USD;
}
export async function somarCustoGratis(custoUsd: number) {
  if (custoUsd > 0) await somar(TOTAL_GRATIS, 0, custoUsd);
}
