import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { hit } from "@/lib/ratelimit";
import { sameOrigin, isJson, clientIp, jsonComLimite } from "@/lib/security";
import { isRecord } from "@/lib/validate";
import { BUCKET, medirDuracao, urlAssinada } from "@/lib/studio-servidor";
import { conferirPedido, respostaBloqueio } from "@/lib/studio-moderacao";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const resp = (b: unknown, status = 200) => Response.json(b, { status, headers: { "Cache-Control": "no-store" } });

/**
 * Depois de enviar o vídeo exportado: registra na galeria do Studio (não gasta créditos).
 * O vídeo registrado pode virar origem de ações pagas (outro formato, versão final, continuar, acabamento), então:
 * - a duração é medida no próprio arquivo (a que o navegador manda é ignorada); sem conseguir medir, não registra;
 * - o título vira o "pedido" do vídeo e pode ir para a IA de vídeo: passa pela mesma moderação dos pedidos.
 */
export async function POST(req: Request) {
  if (!sameOrigin(req)) return resp({ erro: "origem" }, 403);
  if (!isJson(req)) return resp({ erro: "formato" }, 415);
  if (!hit(`studio-guardar:${clientIp(req)}`, 20, 10 * 60_000).ok) return resp({ erro: "devagar" }, 429);
  const lido = await jsonComLimite(req, 20_000);
  if (lido.grande) return resp({ erro: "pedido" }, 413);
  const raw: unknown = lido.dados;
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
  const lang = raw.lang === "en" ? "en" : "pt";
  const titulo = typeof raw.titulo === "string" && raw.titulo.trim() ? raw.titulo.trim().slice(0, 200) : "Vídeo editado";
  const vered = await conferirPedido(titulo, lang);
  if (!vered.ok) return respostaBloqueio(vered);
  const formato = ["9:16", "16:9", "1:1", "4:5"].includes(String(raw.formato)) ? String(raw.formato) : "9:16";
  const medida = await medirDuracao(admin, caminho);
  if (medida === null) return resp({ erro: "arquivo_invalido" }, 422);
  if (medida > 3600) return resp({ erro: "longo" }, 422);
  const duracao = Math.max(1, Math.ceil(medida)); // arredonda para cima: o preço nunca sai menor que o vídeo
  const { data, error } = await admin
    .from("studio_videos")
    .insert({ user_id: user.id, tipo: "edicao", modelo: "editor", endpoint: "editor", pedido: titulo, duracao, formato, som: true, creditos: 0, status: "pronto", arquivo_path: caminho, lang })
    .select("id")
    .single();
  if (error || !data) return resp({ erro: "banco" }, 500);
  return resp({ id: data.id, url: await urlAssinada(admin, caminho, 6 * 3600) });
}
