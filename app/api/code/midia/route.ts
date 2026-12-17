import { randomUUID } from "node:crypto";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { hit } from "@/lib/ratelimit";
import { sameOrigin, isJson, clientIp, jsonComLimite } from "@/lib/security";
import { isRecord, uuidOrNull } from "@/lib/validate";
import { LIMITES_CODE, MIDIA, refMidia } from "@/lib/code";
import { BUCKET_CODE, pastaDoProjeto, usoDoProjeto } from "@/lib/code-midia";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const resp = (b: unknown, status = 200) => Response.json(b, { status, headers: { "Cache-Control": "no-store" } });
const EXT_DO_TIPO = Object.fromEntries(Object.entries(MIDIA).map(([ext, tipo]) => [tipo, ext]));

/**
 * Autoriza o envio de um vídeo, áudio ou documento do projeto direto para o armazenamento (sem passar pela Vercel,
 * que só aceita 4,5 MB por pedido): { projeto, tipo, tamanho } → { ref, caminho, token, envio }.
 * O armazenamento "code" confere de novo tipo e tamanho (migração 2026-12-26_atelier_midia.sql).
 * Sem banco: { semBanco: true } e o navegador guarda arquivos pequenos dentro do projeto.
 */
export async function POST(req: Request) {
  if (!sameOrigin(req)) return resp({ erro: "origem" }, 403);
  if (!isJson(req)) return resp({ erro: "formato" }, 415);
  if (!hit(`code-midia:${clientIp(req)}`, 40, 10 * 60_000).ok) return resp({ erro: "devagar" }, 429);
  const lido = await jsonComLimite(req, 5_000);
  if (lido.grande || !isRecord(lido.dados)) return resp({ erro: "pedido" }, 400);
  const raw = lido.dados;
  const projeto = uuidOrNull(raw.projeto);
  const tipo = String(raw.tipo ?? "");
  const ext = EXT_DO_TIPO[tipo === "audio/x-m4a" ? "audio/mp4" : tipo === "audio/x-wav" ? "audio/wav" : tipo];
  const tamanho = Number(raw.tamanho);
  if (!projeto) return resp({ erro: "pedido" }, 400);
  if (!ext) return resp({ erro: "tipo_arquivo" }, 400);
  if (!(tamanho > 0) || tamanho > LIMITES_CODE.bytesMidia) return resp({ erro: "arquivo_grande" }, 413);
  const admin = createAdminClient();
  if (!admin) return resp({ semBanco: true });
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser().catch(() => ({ data: { user: null } }));
  if (!user) return resp({ erro: "conta" }, 401);
  if (!hit(`code-midia-conta:${user.id}`, 60, 60 * 60_000).ok) return resp({ erro: "devagar" }, 429);
  const { data: p } = await admin.from("code_projetos").select("user_id").eq("id", projeto).maybeSingle();
  if (!p || p.user_id !== user.id) return resp({ erro: "nao_achado" }, 404);
  const uso = await usoDoProjeto(admin, projeto).catch(() => null);
  if (!uso) return resp({ erro: "banco" }, 500);
  if (uso.arquivos >= LIMITES_CODE.midias * 2 || uso.bytes + tamanho > LIMITES_CODE.cotaMidia) return resp({ erro: "cota_midia" }, 413);
  const caminho = `${pastaDoProjeto(projeto)}/${randomUUID()}.${ext}`;
  const { data, error } = await admin.storage.from(BUCKET_CODE).createSignedUploadUrl(caminho);
  if (error || !data) return resp({ erro: "banco" }, 500);
  return resp({ ref: refMidia(caminho, tamanho), caminho, token: data.token, envio: data.signedUrl, bucket: BUCKET_CODE });
}
