/**
 * Plano real de uma conta, usado pelo chat e pela consulta de uso:
 *  - assinatura própria (subscriptions), só se estiver ativa e dentro do vencimento (assinaturaVale, lib/plans.ts);
 *  - ou o Business da equipe da qual a pessoa é membro ativo (equipes/equipe_membros), com a mesma regra para o dono;
 *  - mais os pacotes de mensagens extras comprados neste mês (somam ao teto e à cota das IAs top).
 */
import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { createAdminClient } from "@/lib/supabase/admin";
import { assinaturaVale, planFor, type PlanId, type PlanLimits } from "@/lib/plans";
import { fatorDolar } from "@/lib/cambio";

/** Ciclo de pagamento do plano: só o anual guarda a próxima recarga mensal (proxima_recarga); sem ela, mensal. */
export type CicloConta = "mensal" | "anual";
export type PlanoConta = { id: PlanId; limites: PlanLimits; extrasUsd: number; viaEquipe: boolean; ciclo: CicloConta | null; erroTabela?: boolean };
const cicloDe = (s: { proxima_recarga?: string | null } | null | undefined): CicloConta => (s?.proxima_recarga ? "anual" : "mensal");

export async function planoDaConta(supabase: SupabaseClient, userId: string): Promise<PlanoConta> {
  const { data: sub, error } = await supabase.from("subscriptions").select("plan, status, current_period_end, provider_subscription_id, proxima_recarga").eq("user_id", userId).maybeSingle();
  // Plano pago vencido (Pix/cartão único que não foi renovado) ou cancelado volta a valer como grátis.
  let id: PlanId = (sub?.plan === "pro" || sub?.plan === "business") && assinaturaVale(sub) ? sub.plan : "free";
  let viaEquipe = false;
  let ciclo: CicloConta | null = id === "free" ? null : cicloDe(sub);

  // Membro de equipe Business herda o Business (se a própria assinatura for menor).
  if (id !== "business") {
    const admin = createAdminClient();
    if (admin) {
      const { data: m } = await admin.from("equipe_membros").select("equipe_id").eq("user_id", userId).eq("status", "ativo").maybeSingle();
      if (m?.equipe_id) {
        const { data: eq } = await admin.from("equipes").select("dono").eq("id", m.equipe_id).maybeSingle();
        if (eq?.dono) {
          const { data: subDono } = await admin.from("subscriptions").select("plan, status, current_period_end, provider_subscription_id, proxima_recarga").eq("user_id", eq.dono).maybeSingle();
          if (subDono?.plan === "business" && assinaturaVale(subDono)) {
            id = "business";
            viaEquipe = true;
            ciclo = cicloDe(subDono);
          }
        }
      }
    }
  }

  // Pacotes extras deste mês (tabela opcional: se ainda não existir, ignora).
  const mes = `${new Date().toISOString().slice(0, 7)}-01`;
  const { data: pacotes } = await supabase.from("pacotes_extras").select("usd").eq("user_id", userId).eq("mes", mes);
  const extrasUsd = (pacotes ?? []).reduce((t, p) => t + Number(p.usd ?? 0), 0);

  // Dólar acima do usado na conta de preços: os limites em US$ encolhem na mesma proporção (lib/cambio.ts).
  const f = await fatorDolar();
  const plano = planFor(id);
  // Versão de Natal: a cota maior do mensal (lib/plans.ts → mensal) fica desligada. Com o preço da promoção (e a
  // assinatura no cartão segue cobrando esse preço todo mês) ela daria prejuízo no pior caso. Vale no site normal (main).
  const base: PlanLimits = plano;
  const limites: PlanLimits = {
    ...base,
    dailyCostUsd: base.dailyCostUsd / f,
    monthlyMaxUsd: (base.monthlyMaxUsd + extrasUsd) / f,
    monthlyPremiumUsd: base.premiumModels ? (base.monthlyPremiumUsd + extrasUsd) / f : 0,
  };
  return { id, limites, extrasUsd, viaEquipe, ciclo, erroTabela: error?.code === "42P01" };
}
