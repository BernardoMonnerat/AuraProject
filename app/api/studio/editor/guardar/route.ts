import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { sameOrigin, isJson } from "@/lib/security";
import { isRecord } from "@/lib/validate";
import { BUCKET, urlAssinada } from "@/lib/studio-servidor";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const resp = (b: unknown, status = 200) => Response.json(b, { status, headers: { "Cache-Control": "no-store" } });

/** Depois de enviar o vídeo exportado: registra na galeria do Studio (não gasta créditos). */
export async function POST(req: Request) {
  if (!sameOrigin(req)) return resp({ erro: "origem" }, 403);
  if (!isJson(req)) return resp({ erro: "formato" }, 415);
  const raw: unknown = await req.json().catch(() => null);
  if (!isRecord(raw)) return resp({ erro: "pedido" }, 400);
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser().catch(() => ({ data: { user: null } }));
  if (!user) return resp({ erro: "conta" }, 401);
  const admin = createAdminClient();
  if (!admin) return resp({ erro: "banco" }, 500);
  const caminho = String(raw.caminho ?? "");
  if (!caminho.startsWith(`${user.id}/exportados/`) || caminho.includes("..")) return resp({ erro: "pedido" }, 400);
  const pasta = caminho.slice(0, caminho.lastIndexOf("/"));
  const nome = caminho.slice(caminho.lastIndexOf("/") + 1);
  const { data: lista } = await admin.storage.from(BUCKET).list(pasta, { search: nome, limit: 1 });
  if (!lista?.some((f) => f.name === nome)) return resp({ erro: "nao_encontrado" }, 404);
  const titulo = typeof raw.titulo === "string" && raw.titulo.trim() ? raw.titulo.trim().slice(0, 200) : "Vídeo editado";
  const formato = ["9:16", "16:9", "1:1", "4:5"].includes(String(raw.formato)) ? String(raw.formato) : "9:16";
  const duracao = Math.max(1, Math.min(3600, Math.round(Number(raw.duracao) || 1)));
  const { data, error } = await admin
    .from("studio_videos")
    .insert({ user_id: user.id, tipo: "edicao", modelo: "editor", endpoint: "editor", pedido: titulo, duracao, formato, som: true, creditos: 0, status: "pronto", arquivo_path: caminho, lang: raw.lang === "en" ? "en" : "pt" })
    .select("id")
    .single();
  if (error || !data) return resp({ erro: "banco" }, 500);
  return resp({ id: data.id, url: await urlAssinada(admin, caminho, 6 * 3600) });
}
