import { createAdminClient } from "@/lib/supabase/admin";
import { avisoValido } from "@/lib/fal";
import { atualizarVideo, CAMPOS_VIDEO, type VideoLinha } from "@/lib/studio-servidor";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * Aviso do fal.ai quando um vídeo termina. Não confia no conteúdo do aviso: confere a assinatura do endereço
 * e relê o resultado na fila do fal com a nossa chave (atualizarVideo). Assim um aviso falso não muda nada.
 */
export async function POST(req: Request) {
  const u = new URL(req.url);
  const id = u.searchParams.get("v") ?? "";
  const k = u.searchParams.get("k") ?? "";
  if (!/^[0-9a-f-]{36}$/i.test(id) || !avisoValido(id, k)) return new Response(null, { status: 401 });
  const admin = createAdminClient();
  if (!admin) return new Response(null, { status: 500 });
  const { data } = await admin.from("studio_videos").select(CAMPOS_VIDEO).eq("id", id).maybeSingle();
  if (data) await atualizarVideo(admin, data as VideoLinha);
  return new Response(null, { status: 200 });
}
