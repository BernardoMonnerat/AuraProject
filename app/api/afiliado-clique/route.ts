import { createAdminClient } from "@/lib/supabase/admin";
import { sameOrigin, isJson, jsonComLimite, clientIp } from "@/lib/security";
import { hit } from "@/lib/ratelimit";
import { codigoValido } from "@/lib/afiliados";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Conta uma visita pelo link de afiliado. Só um número: nada sobre quem clicou é guardado. */
export async function POST(req: Request) {
  const fim = new Response(null, { status: 204, headers: { "Cache-Control": "no-store" } });
  if (!sameOrigin(req) || !isJson(req)) return fim;
  const lido = await jsonComLimite(req, 200);
  const codigo = (lido.dados as { codigo?: unknown } | null)?.codigo;
  if (lido.grande || !codigoValido(codigo)) return fim;
  // A mesma pessoa recarregando a página conta uma vez por dia.
  if (!hit(`ref:${clientIp(req)}:${codigo}`, 1, 86_400_000).ok) return fim;
  await createAdminClient()?.rpc("contar_clique_afiliado", { p_codigo: codigo });
  return fim;
}
