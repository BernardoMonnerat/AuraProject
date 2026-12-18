import { after } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { processarFila } from "@/lib/pagamentos";
import { hit } from "@/lib/ratelimit";
import { createClient } from "@/lib/supabase/server";
import { PLANS, type PlanId } from "@/lib/plans";
import { planoDaConta } from "@/lib/plano-conta";
import { clientIp } from "@/lib/security";
import { situacaoVisitante } from "@/lib/visitante";
import { tokenMp } from "@/lib/mercadopago";
import { log } from "@/lib/log";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * O que a tela de chat mostra sobre o plano: nome, quanto usou hoje, quanto do mês já foi
 * e se as IAs top (premium) ainda estão liberadas. Nunca mostra valores em dólar ao cliente.
 */
export type UsoPlano = {
  plano: PlanId;
  logado: boolean;
  hoje: { usadas: number; limite: number; restantes: number };
  /** 0 a 100: quanto do limite do mês já foi usado (só contas). */
  mesPct: number;
  /** IAs top liberadas agora? */
  premium: boolean;
  /** Já gastou a cota das IAs top deste mês (Pro/Business)? */
  premiumEsgotado: boolean;
  /** 0 a 100: quanto da cota das IAs top deste mês já foi usado (Pro/Business; 0 nos outros). */
  premiumPct?: number;
  /** Ciclo do plano pago (o mensal tem cota maior). */
  ciclo?: "mensal" | "anual" | null;
};

const semCache = { headers: { "Cache-Control": "no-store" } };

export async function GET(req: Request) {
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser().catch(() => ({ data: { user: null } }));

    if (!user) {
      const s = await situacaoVisitante(clientIp(req));
      const corpo: UsoPlano = { plano: "visitante", logado: false, hoje: { usadas: s.usadas, limite: s.limite, restantes: s.restantes }, mesPct: 0, premium: false, premiumEsgotado: false };
      return Response.json(corpo, semCache);
    }

    // Pagamento que falhou e espera nova tentativa não precisa aguardar a rotina diária: o uso do app também empurra a fila
    // (no máximo uma vez por minuto em cada servidor, depois da resposta).
    const admin = tokenMp() ? createAdminClient() : null;
    if (admin && hit("fila-pagamentos", 1, 60_000).ok) after(() => processarFila(admin, 8_000));

    const conta = await planoDaConta(supabase, user.id);
    const id = conta.id;
    const p = conta.limites;
    const hoje = new Date().toISOString().slice(0, 10);
    const { data: linhas } = await supabase.from("usage").select("day, requests, estimated_cost").eq("user_id", user.id).gte("day", `${hoje.slice(0, 7)}-01`);
    const dia = (linhas ?? []).find((l) => l.day === hoje);
    const usadas = Number(dia?.requests ?? 0);
    const mes = (linhas ?? []).reduce((t, l) => t + Number(l.estimated_cost ?? 0), 0);
    const corpo: UsoPlano = {
      plano: id,
      logado: true,
      hoje: { usadas, limite: p.dailyRequests, restantes: Math.max(0, p.dailyRequests - usadas) },
      mesPct: Math.min(100, Math.round((mes / p.monthlyMaxUsd) * 100)),
      premium: p.premiumModels && mes < p.monthlyPremiumUsd,
      premiumEsgotado: p.premiumModels && mes >= p.monthlyPremiumUsd,
      premiumPct: p.premiumModels && p.monthlyPremiumUsd > 0 ? Math.min(100, Math.round((mes / p.monthlyPremiumUsd) * 100)) : 0,
      ciclo: conta.ciclo,
    };
    return Response.json(corpo, semCache);
  } catch (err) {
    log.error("uso_falhou", { err });
    const p = PLANS.visitante;
    return Response.json({ plano: "visitante", logado: false, hoje: { usadas: 0, limite: p.dailyRequests, restantes: p.dailyRequests }, mesPct: 0, premium: false, premiumEsgotado: false }, semCache);
  }
}
