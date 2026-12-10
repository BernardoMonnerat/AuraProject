import { createAdminClient } from "@/lib/supabase/admin";
import { avisoValido } from "@/lib/fal";
import { atualizarVideo, CAMPOS_VIDEO, type VideoLinha } from "@/lib/studio-servidor";
import { avancarProjeto, CAMPOS_PROJETO, type Projeto } from "@/lib/studio-fluxo";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

/**
 * Aviso do fal.ai quando um trabalho termina. Não confia no conteúdo do aviso: confere a assinatura do endereço
 * e relê o resultado na fila do fal com a nossa chave (atualizarVideo). Assim um aviso falso não muda nada.
 * Se o trabalho é parte de um vídeo completo, já dá o próximo passo da montagem.
 */
export async function POST(req: Request) {
  const u = new URL(req.url);
  const id = u.searchParams.get("v") ?? "";
  const k = u.searchParams.get("k") ?? "";
  if (!/^[0-9a-f-]{36}$/i.test(id) || !avisoValido(id, k)) return new Response(null, { status: 401 });
  const admin = createAdminClient();
  if (!admin) return new Response(null, { status: 500 });
  const { data } = await admin.from("studio_videos").select(CAMPOS_VIDEO).eq("id", id).maybeSingle();
  if (data) {
    const v = await atualizarVideo(admin, data as VideoLinha);
    if (v.projeto_id) {
      const { data: p } = await admin.from("studio_projetos").select(CAMPOS_PROJETO).eq("id", v.projeto_id).eq("user_id", v.user_id).maybeSingle();
      if (p) await avancarProjeto(admin, p as Projeto);
    }
  }
  return new Response(null, { status: 200 });
}
