import { after } from "next/server";
import { jsonComLimite } from "@/lib/security";
import { createAdminClient } from "@/lib/supabase/admin";
import { avisoAutentico } from "@/lib/mercadopago";
import { enfileirar, processarFila, tipoDoAviso } from "@/lib/pagamentos";
import { log } from "@/lib/log";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

/**
 * Aviso automático (webhook) do Mercado Pago. Configure no painel do MP:
 *   URL: https://SEU-DOMINIO/api/pagamentos/aviso   Eventos: Pagamentos e Planos e assinaturas
 *   (payment, subscription_preapproval e subscription_authorized_payment).
 * Confere a assinatura, grava na fila e responde na hora; o trabalho é feito depois da resposta (lib/pagamentos.ts).
 * Respostas: 200 gravado (ou aviso que não interessa); 401 assinatura inválida; 500 não conseguiu gravar (o MP manda de novo).
 */
export async function POST(req: Request) {
  const url = new URL(req.url);
  const lido = await jsonComLimite(req, 64_000);
  if (lido.grande) return new Response(null, { status: 413 });
  const body = (lido.dados ?? {}) as { type?: string; data?: { id?: string | number } };
  const tipo = body.type ?? url.searchParams.get("type") ?? "";
  const dataId = String(body.data?.id ?? url.searchParams.get("data.id") ?? "");
  if (!/^[\w-]{1,64}$/.test(dataId)) return new Response(null, { status: 200 });

  if (!avisoAutentico(req, dataId)) {
    log.security("aviso_mp_assinatura_invalida", { tipo });
    return new Response(null, { status: 401 });
  }
  const naFila = tipoDoAviso(tipo);
  if (!naFila) return new Response(null, { status: 200 });

  const admin = createAdminClient();
  if (!admin) {
    log.alert("aviso_mp_sem_service_role", {});
    return new Response(null, { status: 500 });
  }
  try {
    await enfileirar(admin, naFila, dataId);
  } catch (err) {
    log.error("aviso_mp_nao_gravado", { err, tipo });
    return new Response(null, { status: 500 });
  }
  after(() => processarFila(admin));
  return new Response(null, { status: 200 });
}
