import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { hit } from "@/lib/ratelimit";
import { saldoStudio, urlAssinada } from "@/lib/studio-servidor";
import { avancarProjeto, CAMPOS_PROJETO, projetoPublico, type Projeto } from "@/lib/studio-fluxo";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

const resp = (b: unknown, status = 200) => Response.json(b, { status, headers: { "Cache-Control": "no-store" } });

/** Andamento de um vídeo completo: confere as etapas e já dá o próximo passo da montagem. */
export async function GET(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) return resp({ erro: "id" }, 400);
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser().catch(() => ({ data: { user: null } }));
  if (!user) return resp({ erro: "conta" }, 401);
  // O navegador pergunta a cada 6-8 s; mais que isso é abuso (cada pergunta consulta o fal e pode dar o próximo passo).
  if (!hit(`studio-andamento-projeto:${user.id}:${id}`, 20, 60_000).ok || !hit(`studio-andamento-projeto:${user.id}`, 240, 60_000).ok) return resp({ erro: "devagar" }, 429);
  const admin = createAdminClient();
  if (!admin) return resp({ erro: "banco" }, 500);
  const { data } = await admin.from("studio_projetos").select(CAMPOS_PROJETO).eq("id", id).eq("user_id", user.id).maybeSingle();
  if (!data) return resp({ erro: "nao_encontrado" }, 404);
  const p = await avancarProjeto(admin, data as Projeto);
  return resp({ projeto: projetoPublico(p, await urlAssinada(admin, p.arquivo_path)), saldo: await saldoStudio(admin, user.id) });
}
