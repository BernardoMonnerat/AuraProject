import { randomUUID } from "node:crypto";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { hit } from "@/lib/ratelimit";
import { sameOrigin, isJson, clientIp } from "@/lib/security";
import { isRecord } from "@/lib/validate";
import { BUCKET } from "@/lib/studio-servidor";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const resp = (b: unknown, status = 200) => Response.json(b, { status, headers: { "Cache-Control": "no-store" } });
const TIPOS: Record<string, string> = {
  "video/mp4": "mp4", "video/quicktime": "mov", "video/webm": "webm",
  "image/png": "png", "image/jpeg": "jpg", "image/webp": "webp",
  "audio/mpeg": "mp3", "audio/mp4": "m4a", "audio/x-m4a": "m4a", "audio/wav": "wav", "audio/x-wav": "wav", "audio/ogg": "ogg", "audio/webm": "webm",
};
const LIMITE = 100 * 1024 * 1024; // igual ao limite do armazenamento "studio"

/**
 * Autoriza o envio de um arquivo do computador (ou do vídeo exportado) direto para o armazenamento,
 * sem passar pelo servidor da Aura: devolve um endereço de envio de uso único.
 */
export async function POST(req: Request) {
  if (!sameOrigin(req)) return resp({ erro: "origem" }, 403);
  if (!isJson(req)) return resp({ erro: "formato" }, 415);
  if (!hit(`studio-envio:${clientIp(req)}`, 60, 10 * 60_000).ok) return resp({ erro: "devagar" }, 429);
  const raw: unknown = await req.json().catch(() => null);
  if (!isRecord(raw)) return resp({ erro: "pedido" }, 400);
  const ext = TIPOS[String(raw.tipo)];
  const tamanho = Number(raw.tamanho);
  if (!ext) return resp({ erro: "tipo_arquivo" }, 400);
  if (!(tamanho > 0) || tamanho > LIMITE) return resp({ erro: "arquivo_grande" }, 413);
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser().catch(() => ({ data: { user: null } }));
  if (!user) return resp({ erro: "conta" }, 401);
  const admin = createAdminClient();
  if (!admin) return resp({ erro: "banco" }, 500);
  const pasta = raw.destino === "exportado" ? "exportados" : "editor";
  const caminho = `${user.id}/${pasta}/${randomUUID()}.${ext}`;
  const { data, error } = await admin.storage.from(BUCKET).createSignedUploadUrl(caminho);
  if (error || !data) return resp({ erro: "banco" }, 500);
  const { data: leitura } = await admin.storage.from(BUCKET).createSignedUrl(caminho, 6 * 3600);
  return resp({ caminho, token: data.token, envio: data.signedUrl, url: leitura?.signedUrl ?? null });
}
