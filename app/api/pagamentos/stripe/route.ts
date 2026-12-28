import { createAdminClient } from "@/lib/supabase/admin";
import { avisoStripeAutentico, pagamentoDaCobranca, pagamentoDaFatura, pagamentoDaSessao } from "@/lib/stripe";
import { tratarPagamento } from "@/lib/pagamentos";
import { log } from "@/lib/log";
import { lerCorpo } from "@/lib/security";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

/**
 * Aviso automático (webhook) da Stripe, para as compras em outra moeda (lib/stripe.ts). Configure no painel da Stripe:
 *   URL: https://SEU-DOMINIO/api/pagamentos/stripe
 *   Eventos: checkout.session.completed, checkout.session.async_payment_succeeded, invoice.paid, charge.refunded,
 *   charge.dispute.created. O segredo do aviso vai em STRIPE_WEBHOOK_SECRET.
 * Confere a assinatura, relê o objeto na API da Stripe e aplica na hora (lib/pagamentos.ts; repetir não dobra nada).
 * Respostas: 200 feito (ou aviso que não interessa); 400 assinatura inválida; 500 falhou (a Stripe manda de novo por
 * até 3 dias, com espera crescente).
 */
export async function POST(req: Request) {
  // Lê no máximo 512 KB (auditoria L7): um corpo enorme não chega a ocupar a memória do servidor.
  const bruto = await lerCorpo(req, 512_000);
  if (!bruto) return new Response(null, { status: 413 });
  const corpo = new TextDecoder().decode(bruto);
  if (!avisoStripeAutentico(corpo, req.headers.get("stripe-signature"))) {
    log.security("aviso_stripe_assinatura_invalida", {});
    return new Response(null, { status: 400 });
  }
  let ev: { type?: string; data?: { object?: { id?: string; charge?: string } } };
  try {
    ev = JSON.parse(corpo);
  } catch {
    return new Response(null, { status: 400 });
  }
  const tipo = ev.type ?? "";
  const obj = ev.data?.object;
  const id = tipo === "charge.dispute.created" ? obj?.charge : obj?.id;
  if (!id || !/^[\w-]{1,255}$/.test(id)) return new Response(null, { status: 200 });

  const admin = createAdminClient();
  if (!admin) {
    log.alert("aviso_stripe_sem_service_role", {});
    return new Response(null, { status: 500 });
  }
  try {
    const p =
      tipo === "checkout.session.completed" || tipo === "checkout.session.async_payment_succeeded"
        ? await pagamentoDaSessao(id)
        : tipo === "invoice.paid"
          ? await pagamentoDaFatura(id)
          : tipo === "charge.refunded" || tipo === "charge.dispute.created"
            ? await pagamentoDaCobranca(id)
            : null;
    if (p) await tratarPagamento(admin, p);
    return new Response(null, { status: 200 });
  } catch (err) {
    log.error("aviso_stripe_falhou", { err, tipo });
    return new Response(null, { status: 500 });
  }
}
