import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { hit } from "@/lib/ratelimit";
import { log } from "@/lib/log";
import { sameOrigin } from "@/lib/security";
import { atualizarVideo, BUCKET, CAMPOS_VIDEO, saldoStudio, videosPublicos, type VideoLinha } from "@/lib/studio-servidor";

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
  // O navegador pergunta a cada 6-8 s; mais que isso é abuso (cada pergunta consulta o fal e pode dar o próximo passo).
  if (!hit(`studio-andamento:${user.id}:${id}`, 20, 60_000).ok || !hit(`studio-andamento:${user.id}`, 240, 60_000).ok) return resp({ erro: "devagar" }, 429);
  const admin = createAdminClient();
  if (!admin) return resp({ erro: "banco" }, 500);
  const { data } = await admin.from("studio_videos").select(CAMPOS_VIDEO).eq("id", id).eq("user_id", user.id).maybeSingle();
  if (!data) return resp({ erro: "nao_encontrado" }, 404);
  const v = await atualizarVideo(admin, data as VideoLinha);
  const [pub] = await videosPublicos(admin, [v]);
  return resp({ video: pub, saldo: await saldoStudio(admin, user.id) });
}

/** Caminho guardado que é da própria conta (nunca apaga arquivo de outra pessoa nem sai da pasta). */
const caminhoProprio = (c: string | null, userId: string): c is string => !!c && c.startsWith(`${userId}/`) && !c.includes("..") && !c.includes("\\");

/**
 * Apaga um vídeo da galeria (clipe, outro formato ou exportado do editor): o arquivo guardado, a foto enviada (se nenhum
 * outro vídeo usa a mesma) e a linha. Libera a cota do editor (exportados/). Não devolve créditos.
 * Recusa vídeo em andamento (fila/gerando), parte de um vídeo completo, ou que é a origem de outro ainda em andamento.
 */
export async function DELETE(req: Request, ctx: { params: Promise<{ id: string }> }) {
  if (!sameOrigin(req)) return resp({ erro: "origem" }, 403);
  const { id } = await ctx.params;
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id)) return resp({ erro: "id" }, 400);
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser().catch(() => ({ data: { user: null } }));
  if (!user) return resp({ erro: "conta" }, 401);
  if (!hit(`studio-apagar:${user.id}`, 60, 10 * 60_000).ok) return resp({ erro: "devagar" }, 429);
  const admin = createAdminClient();
  if (!admin) return resp({ erro: "banco" }, 500);

  const { data: v, error } = await admin.from("studio_videos").select("id,status,projeto_id,imagem_path,arquivo_path").eq("id", id).eq("user_id", user.id).maybeSingle();
  if (error) return resp({ erro: "banco" }, 500);
  if (!v) return resp({ erro: "nao_encontrado" }, 404);
  if (v.status === "fila" || v.status === "gerando") return resp({ erro: "em_andamento" }, 409);
  if (v.projeto_id) return resp({ erro: "parte_de_projeto" }, 409);
  const { count: derivados, error: e2 } = await admin
    .from("studio_videos")
    .select("id", { count: "exact", head: true })
    .eq("user_id", user.id)
    .eq("origem_id", id)
    .in("status", ["fila", "gerando"]);
  if (e2) return resp({ erro: "banco" }, 500);
  if (derivados) return resp({ erro: "em_andamento" }, 409);

  // Arquivos primeiro (é o que ocupa a cota); se o armazenamento falhar, a linha fica e dá para tentar de novo.
  const apagar: string[] = [];
  if (caminhoProprio(v.arquivo_path, user.id)) apagar.push(v.arquivo_path);
  if (caminhoProprio(v.imagem_path, user.id)) {
    const { count: outros, error: e3 } = await admin
      .from("studio_videos")
      .select("id", { count: "exact", head: true })
      .eq("user_id", user.id)
      .eq("imagem_path", v.imagem_path)
      .neq("id", id);
    if (e3) return resp({ erro: "banco" }, 500);
    if (!outros) apagar.push(v.imagem_path);
  }
  if (apagar.length) {
    const { error: e4 } = await admin.storage.from(BUCKET).remove(apagar);
    if (e4) {
      log.error("studio_apagar_arquivo_falhou", { id, err: e4 });
      return resp({ erro: "armazenamento" }, 500);
    }
  }
  // O filtro no status impede apagar um vídeo que voltou a andar entre a leitura e aqui.
  const { data: apagado, error: e5 } = await admin.from("studio_videos").delete().eq("id", id).eq("user_id", user.id).in("status", ["pronto", "erro"]).select("id");
  if (e5) return resp({ erro: "banco" }, 500);
  if (!apagado?.length) return resp({ erro: "em_andamento" }, 409);
  log.info("studio_video_apagado", { user: user.id, id });
  return resp({ ok: true, saldo: await saldoStudio(admin, user.id) });
}
