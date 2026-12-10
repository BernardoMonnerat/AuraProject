import { createClient } from "@/lib/supabase/server";
import { buscarPagamento, lerReferencia, tokenMp } from "@/lib/mercadopago";
import { log } from "@/lib/log";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Situação de um Pix, só para o dono do pagamento. A ativação do plano é feita pelo aviso do MP. */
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
    return Response.json({ status: p.status }, no);
  } catch (err) {
    log.error("checkout_status_falhou", { err });
    return Response.json({ status: "unknown" }, { ...no, status: 502 });
  }
}
