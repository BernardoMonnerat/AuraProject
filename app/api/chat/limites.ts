/**
 * Checagens de uso de quem tem conta, as mesmas para todas as rotas que chamam IA (chat, divergência).
 * Tudo vem do banco, nunca do navegador:
 *  - limitesDaConta: teto do plano grátis inteiro, pedidos e gasto do dia, teto de uso justo do mês;
 *  - limitesDeRitmo: pedidos no último minuto, pedidos ainda rodando (linhas 'pending' do registro) e, de novo, os
 *    pedidos do dia somando os que ainda rodam (o `usage` só conta pedido fechado; sem isso uma rajada passava do teto).
 * Devolvem o bloqueio (código + texto + status HTTP) ou null quando pode seguir.
 */
import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { PlanLimits } from "@/lib/plans";
import type { PlanoConta } from "@/lib/plano-conta";
import { gratisNoTeto } from "@/lib/visitante";
import { log } from "@/lib/log";

export type Bloqueio = { code: string; message: string; status: number; headers?: Record<string, string> };

const IN_FLIGHT_WINDOW_MS = 3 * 60_000;

export async function limitesDaConta(supabase: SupabaseClient, userId: string, conta: PlanoConta): Promise<{ bloqueio: Bloqueio | null; monthCost: number }> {
  const plan = conta.limites;
  if (conta.id === "free" && (await gratisNoTeto())) {
    log.alert("teto_gratis_do_dia", {});
    return { bloqueio: { code: "daily_limit", message: "The free plan reached today's limit. It resets tomorrow.", status: 429 }, monthCost: 0 };
  }

  const today = new Date().toISOString().slice(0, 10);
  const { data: usage } = await supabase.from("usage").select("requests, estimated_cost").eq("user_id", userId).eq("day", today).maybeSingle();
  if ((usage?.requests ?? 0) >= plan.dailyRequests)
    return { bloqueio: { code: "daily_limit", message: `You reached today's limit of ${plan.dailyRequests} requests on the ${plan.label} plan.`, status: 429 }, monthCost: 0 };
  if (Number(usage?.estimated_cost ?? 0) >= plan.dailyCostUsd) {
    log.security("daily_budget", { userId, plan: plan.label });
    return { bloqueio: { code: "daily_limit", message: `You reached today's usage budget on the ${plan.label} plan.`, status: 429 }, monthCost: 0 };
  }

  // Gasto do mês: cota das IAs top (depois o Auto cai para as incluídas) e o teto de uso justo.
  const firstOfMonth = `${today.slice(0, 7)}-01`;
  const { data: monthRows } = await supabase.from("usage").select("estimated_cost").eq("user_id", userId).gte("day", firstOfMonth);
  const monthCost = (monthRows ?? []).reduce((t, r) => t + Number(r.estimated_cost ?? 0), 0);
  if (monthCost >= plan.monthlyMaxUsd) {
    log.security("monthly_limit", { userId, plan: plan.label });
    return { bloqueio: { code: "monthly_limit", message: `You reached this month's fair-use limit on the ${plan.label} plan.`, status: 429 }, monthCost };
  }
  return { bloqueio: null, monthCost };
}

/**
 * Pedidos por minuto, simultâneos e do dia. `proprioId` = a linha 'pending' deste pedido, já aberta no registro (o
 * chat abre antes de contar, para que dois pedidos ao mesmo tempo se vejam); aí o próprio pedido entra na conta.
 */
export async function limitesDeRitmo(supabase: SupabaseClient, admin: SupabaseClient | null, userId: string, plan: PlanLimits, proprioId: string | null): Promise<Bloqueio | null> {
  const proprio = proprioId ? 1 : 0;
  const since = new Date(Date.now() - 60_000).toISOString();
  const { count: lastMinute } = await (admin ?? supabase).from("model_requests").select("id", { count: "exact", head: true }).eq("user_id", userId).gte("created_at", since);
  if ((lastMinute ?? 0) - proprio >= plan.perMinute) {
    log.security("per_minute_limit", { userId, plan: plan.label });
    return { code: "slow_down", message: "You are sending requests too quickly.", status: 429, headers: { "Retry-After": "60" } };
  }

  // Simultâneos: pedidos ainda rodando contam uns contra os outros (precisa da chave de serviço).
  if (admin) {
    const inFlightSince = new Date(Date.now() - IN_FLIGHT_WINDOW_MS).toISOString();
    const { count: inFlight } = await admin
      .from("model_requests")
      .select("id", { count: "exact", head: true })
      .eq("user_id", userId)
      .eq("status", "pending")
      .gte("created_at", inFlightSince);
    if ((inFlight ?? 0) - proprio >= plan.maxConcurrent) {
      log.security("in_flight_limit", { userId, inFlight });
      return { code: "slow_down", message: "Too many requests at once. Wait for the current answers to finish.", status: 429, headers: { "Retry-After": "10" } };
    }

    // Pedidos do dia: os fechados (usage) mais os que ainda rodam e foram abertos ANTES deste. A ordem (hora, id)
    // decide quem fica com a última vaga, igual em todos os servidores: com 29 de 30, só o primeiro de uma rajada passa.
    if (proprioId) {
      const hoje = new Date().toISOString().slice(0, 10);
      const [{ data: usage }, { data: abertos }] = await Promise.all([
        supabase.from("usage").select("requests").eq("user_id", userId).eq("day", hoje).maybeSingle(),
        admin
          .from("model_requests")
          .select("id, created_at")
          .eq("user_id", userId)
          .eq("status", "pending")
          .gte("created_at", new Date(Math.max(Date.parse(`${hoje}T00:00:00Z`), Date.now() - IN_FLIGHT_WINDOW_MS)).toISOString())
          .order("created_at", { ascending: true })
          .order("id", { ascending: true })
          .limit(100),
      ]);
      const fila = (abertos ?? []).map((r) => r.id as string);
      const antes = fila.indexOf(proprioId);
      const naFrente = antes >= 0 ? antes : fila.length;
      if ((usage?.requests ?? 0) + naFrente >= plan.dailyRequests) {
        log.security("daily_limit_burst", { userId, naFrente });
        return { code: "daily_limit", message: `You reached today's limit of ${plan.dailyRequests} requests on the ${plan.label} plan.`, status: 429 };
      }
    }
  }
  return null;
}
