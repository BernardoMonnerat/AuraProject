/**
 * Créditos do Aura Code (lib/precos.ts → PACOTES_CODE). O Code usa primeiro a cota do plano; quando ela não cobre
 * (grátis, cota top do mês usada, limite do dia ou do mês) ou a pessoa escolhe gastar créditos, o pedido sai deles.
 * Antes do pedido reserva uma estimativa (reservar_creditos_code); no fim acerta pelo custo real (acertar_creditos_code):
 * a sobra volta e a falta só sai até o saldo. Nada disso passa pelo navegador.
 */
import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Nivel } from "@/lib/models";
import { CREDITO_CODE_USD } from "@/lib/precos";

/** Saldo de créditos do Code (0 sem banco ou com erro). */
export async function saldoCode(admin: SupabaseClient | null, userId: string): Promise<number> {
  if (!admin) return 0;
  const { data, error } = await admin.rpc("saldo_code", { p_user: userId });
  return error ? 0 : Number(data ?? 0);
}

/** Quanto reservar antes do pedido: perto do custo típico de cada tipo (o acerto corrige depois). */
export function reservaCode(nivel: Nivel, modo: "criar" | "planejar" | "conversar", comDiretor: boolean): number {
  if (modo === "conversar") return 1;
  if (modo === "planejar") return nivel === "top" ? 6 : nivel === "medio" ? 2 : 1;
  if (comDiretor) return nivel === "top" ? 80 : nivel === "medio" ? 22 : 3;
  return nivel === "top" ? 25 : nivel === "medio" ? 6 : 1;
}

/** Custo real (US$) em créditos: arredonda para cima, mínimo 1 quando a IA respondeu. `fator` = correção do dólar (lib/cambio). */
export function creditosDoCusto(custoUsd: number, fator: number, respondeu: boolean): number {
  if (!(custoUsd > 0)) return respondeu ? 1 : 0;
  return Math.max(1, Math.ceil((custoUsd * fator) / CREDITO_CODE_USD - 1e-9));
}

export async function reservarCode(admin: SupabaseClient, userId: string, qtd: number, ref: string): Promise<boolean> {
  const { data, error } = await admin.rpc("reservar_creditos_code", { p_user: userId, p_qtd: qtd, p_ref: ref });
  return !error && Number(data) >= 0;
}

export async function acertarCode(admin: SupabaseClient, userId: string, ref: string, diferenca: number, custoUsd: number) {
  if (diferenca === 0) return;
  await admin.rpc("acertar_creditos_code", { p_user: userId, p_ref: ref, p_diferenca: diferenca, p_custo: custoUsd });
}
