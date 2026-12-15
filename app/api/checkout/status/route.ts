import { createClient } from "@/lib/supabase/server";
import { buscarPagamento, lerReferencia, tokenMp } from "@/lib/mercadopago";
import { createAdminClient } from "@/lib/supabase/admin";
import { tratarPagamento } from "@/lib/pagamentos";
import { log } from "@/lib/log";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 30;

/**
 * Situação de um Pix, só para o dono do pagamento. Aprovado no MP e o aviso ainda não chegou (ou se perdeu)? Aplica aqui
 * mesmo, pela mesma transação do aviso: "approved" só aparece na tela quando o plano já está valendo.
 */
export async function GET(req: Request) {
  const no = { headers: { "Cache-Control": "no-store" } };
  const id = new URL(req.url).searchParams.get("id") ?? "";
  if (!tokenMp() || !/^\d{1,20}$/.test(id)) return Response.json({ status: "unknown" }, no);
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return Response.json({ status: "unknown" }, { ...no, status: 401 });
    const p = await buscarPagamento(id);
    if (lerReferencia(p.external_reference)?.userId !== user.id) return Response.json({ status: "unknown" }, { ...no, status: 404 });
    if (p.status === "approved") {
      const admin = createAdminClient();
      if (!admin) return Response.json({ status: "processing" }, no);
      try {
        await tratarPagamento(admin, p); // repetir não dobra nada
      } catch (err) {
        log.warn("checkout_status_aplicar_falhou", { pagamento: id, err });
        return Response.json({ status: "processing" }, no); // a tela pergunta de novo em 4 s; a fila também segue tentando
      }
    }
    return Response.json({ status: p.status }, no);
  } catch (err) {
    log.error("checkout_status_falhou", { err });
    return Response.json({ status: "unknown" }, { ...no, status: 502 });
  }
}
