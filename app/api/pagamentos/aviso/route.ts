import { createAdminClient } from "@/lib/supabase/admin";
import { avisoAutentico, buscarAssinatura, buscarPagamento, lerReferencia } from "@/lib/mercadopago";
import { valorCobrado } from "@/lib/precos";
import { log } from "@/lib/log";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * Aviso automático (webhook) do Mercado Pago. Configure no painel do MP:
 *   URL: https://SEU-DOMINIO/api/pagamentos/aviso   Eventos: Pagamentos e Planos e assinaturas
 * Segurança: confere a assinatura do aviso e SEMPRE relê o pagamento na API do MP antes de mudar o plano.
 * Responde 200 rápido para o MP não repetir à toa; erros ficam no log.
 */
export async function POST(req: Request) {
  const url = new URL(req.url);
  const body = (await req.json().catch(() => ({}))) as { type?: string; data?: { id?: string | number } };
  const tipo = body.type ?? url.searchParams.get("type") ?? "";
  const dataId = String(body.data?.id ?? url.searchParams.get("data.id") ?? "");
  if (!/^[\w-]{1,64}$/.test(dataId)) return new Response(null, { status: 200 });

  if (!avisoAutentico(req, dataId)) {
    log.security("aviso_mp_assinatura_invalida", { tipo });
    return new Response(null, { status: 401 });
  }

  const admin = createAdminClient();
  if (!admin) {
    log.alert("aviso_mp_sem_service_role", {});
    return new Response(null, { status: 500 });
  }

  try {
    const agora = new Date();
    if (tipo === "payment") {
      const p = await buscarPagamento(dataId);
      const ref = lerReferencia(p.external_reference);
      if (!ref || p.status !== "approved") return new Response(null, { status: 200 });
      // Confere o valor: um pagamento menor que o preço do plano não ativa nada.
      if (Math.round(p.transaction_amount * 100) < valorCobrado(ref.plano, ref.ciclo)) {
        log.security("aviso_mp_valor_divergente", { pagamento: p.id });
        return new Response(null, { status: 200 });
      }
      const fim = new Date(agora);
      fim.setMonth(fim.getMonth() + (ref.ciclo === "anual" ? 12 : 1));
      await admin
        .from("subscriptions")
        .update({ plan: ref.plano, status: "active", provider: "mercadopago", provider_customer_id: p.payer?.id ? String(p.payer.id) : null, current_period_end: fim.toISOString(), updated_at: agora.toISOString() })
        .eq("user_id", ref.userId);
      log.info("plano_ativado", { user: ref.userId, plano: ref.plano, ciclo: ref.ciclo, pagamento: p.id });
    } else if (tipo === "subscription_preapproval" || tipo === "preapproval") {
      const a = await buscarAssinatura(dataId);
      const ref = lerReferencia(a.external_reference);
      if (!ref) return new Response(null, { status: 200 });
      const ativa = a.status === "authorized";
      await admin
        .from("subscriptions")
        .update({ plan: ativa ? ref.plano : "free", status: ativa ? "active" : a.status, provider: "mercadopago", provider_subscription_id: a.id, updated_at: agora.toISOString() })
        .eq("user_id", ref.userId);
      log.info("assinatura_atualizada", { user: ref.userId, status: a.status });
    }
  } catch (err) {
    log.error("aviso_mp_falhou", { err, tipo });
  }
  return new Response(null, { status: 200 });
}
