/**
 * Limites de quem usa a Aura sem conta (plano "visitante" em lib/plans.ts).
 * Com SUPABASE_SERVICE_ROLE_KEY: conta no banco (tabela uso_visitantes), vale entre servidores.
 * Sem ela: conta na memória deste servidor (bom para teste; em produção configure a chave).
 * A pessoa é identificada por um resumo (HMAC) do IP; IPv6 conta por rede /64. Nada pessoal fica gravado.
 */
import "server-only";
import { createHmac, randomBytes } from "node:crypto";
import { createAdminClient } from "@/lib/supabase/admin";
import { PLANS } from "@/lib/plans";
import { ipParaLimite } from "@/lib/security";
import { log } from "@/lib/log";

/** Teto de gasto de TODOS os visitantes juntos por dia (US$). Passou disso, o chat pede para criar conta. */
export const TETO_VISITANTES_DIA_USD = Number(process.env.AURA_TETO_VISITANTES_USD ?? 1) || 1;
/** Teto de gasto de TODAS as contas do plano grátis juntas por dia (US$). Passou disso, o grátis pausa até amanhã. */
export const TETO_GRATIS_DIA_USD = Number(process.env.AURA_TETO_GRATIS_USD ?? 3) || 3;
const TOTAL = "__total__";
const TOTAL_GRATIS = "__gratis__";
const MAX_MEMORIA = 20_000;

const hoje = () => new Date().toISOString().slice(0, 10);

/**
 * Sal do resumo do IP. Ordem: AURA_SAL_VISITANTE; senão, derivado da SUPABASE_SERVICE_ROLE_KEY (segredo que sempre
 * existe em produção); senão, aleatório por processo (só acontece sem chave de serviço, quando a contagem já é
 * por memória deste servidor). Nunca uma constante fixa: com sal conhecido, dá para reverter o hash testando os IPs.
 */
let salCache: string | null = null;
function sal(): string {
  if (salCache) return salCache;
  const proprio = process.env.AURA_SAL_VISITANTE?.trim();
  if (proprio) return (salCache = proprio);
  const servico = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim();
  if (servico) {
    if (process.env.NODE_ENV === "production") log.alert("sal_visitante_derivado", { dica: "defina AURA_SAL_VISITANTE (texto aleatório longo)" });
    return (salCache = createHmac("sha256", servico).update("aura:sal-visitante:v1").digest("hex"));
  }
  log.alert("sal_visitante_aleatorio", { dica: "sem AURA_SAL_VISITANTE nem SUPABASE_SERVICE_ROLE_KEY: sal muda a cada reinício" });
  return (salCache = randomBytes(32).toString("hex"));
}

function resumo(prefixo: string, ip: string): string {
  return prefixo + createHmac("sha256", sal()).update(ipParaLimite(ip)).digest("hex").slice(0, 32);
}

export function chaveVisitante(ip: string): string {
  return resumo("v:", ip);
}
/** Chave do limite diário por visitante na demonstração do site (app/api/demo). */
export function chaveDemo(ip: string): string {
  return resumo("d:", ip);
}

type Uso = { pedidos: number; custo: number };
const memoria = new Map<string, Uso>(); // chave|dia → uso (ordem de inserção = mais antigo primeiro)

/** Nunca cresce sem limite e nunca zera tudo: sai primeiro o que é de outro dia, depois o mais antigo. */
function guardarNaMemoria(k: string, u: Uso) {
  memoria.delete(k);
  memoria.set(k, u);
  if (memoria.size <= MAX_MEMORIA) return;
  const dia = `|${hoje()}`;
  for (const chave of memoria.keys()) if (!chave.endsWith(dia)) memoria.delete(chave);
  let sobra = memoria.size - Math.floor(MAX_MEMORIA * 0.9);
  for (const chave of memoria.keys()) {
    if (sobra-- <= 0) break;
    if (!chave.startsWith("__")) memoria.delete(chave); // os totais do servidor ficam
  }
}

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
  guardarNaMemoria(k, { pedidos: Math.max(0, u.pedidos + pedidos), custo: u.custo + custo });
}

/**
 * Gasta 1 da cota diária `limite` de `chave` só se ainda houver (atômico no banco: consumir_uso_visitante).
 * Devolve false quando a cota do dia acabou. Sem chave de serviço (ou sem a função), conta na memória.
 */
export async function consumirCota(chave: string, limite: number): Promise<boolean> {
  if (limite <= 0) return false;
  const admin = createAdminClient();
  if (admin) {
    const { data, error } = await admin.rpc("consumir_uso_visitante", { p_chave: chave, p_limite: limite });
    if (!error) return data === true;
    log.warn("uso_visitante_consumo_falhou", { err: error });
  }
  const k = `${chave}|${hoje()}`;
  const u = memoria.get(k) ?? { pedidos: 0, custo: 0 };
  if (u.pedidos >= limite) return false;
  guardarNaMemoria(k, { ...u, pedidos: u.pedidos + 1 });
  return true;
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

/**
 * Gasta um pedido da cota do visitante no início (o custo chega no fim). Atômico no banco: numa rajada, só passam
 * os que ainda cabem no limite do dia. Devolve false quando a cota acabou.
 */
export const contarPedidoVisitante = (ip: string) => consumirCota(chaveVisitante(ip), PLANS.visitante.dailyRequests);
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
