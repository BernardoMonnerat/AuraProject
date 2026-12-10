import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { atualizarVideo, CAMPOS_VIDEO, saldoStudio, videosPublicos, type VideoLinha } from "@/lib/studio-servidor";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

const resp = (b: unknown, status = 200) => Response.json(b, { status, headers: { "Cache-Control": "no-store" } });

/** Andamento de um clipe (o navegador pergunta a cada poucos segundos até ficar pronto). */
export async function GET(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) return resp({ erro: "id" }, 400);
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser().catch(() => ({ data: { user: null } }));
  if (!user) return resp({ erro: "conta" }, 401);
  const admin = createAdminClient();
  if (!admin) return resp({ erro: "banco" }, 500);
  const { data } = await admin.from("studio_videos").select(CAMPOS_VIDEO).eq("id", id).eq("user_id", user.id).maybeSingle();
  if (!data) return resp({ erro: "nao_encontrado" }, 404);
  const v = await atualizarVideo(admin, data as VideoLinha);
  const [pub] = await videosPublicos(admin, [v]);
  return resp({ video: pub, saldo: await saldoStudio(admin, user.id) });
}
