import { randomUUID } from "node:crypto";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { hit } from "@/lib/ratelimit";
import { sameOrigin, isJson, clientIp, jsonComLimite } from "@/lib/security";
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
/** Cota do editor por conta: tudo o que a pessoa enviou (editor/) e exportou (exportados/) somado. */
const COTA_BYTES = 2 * 1024 * 1024 * 1024; // 2 GB
const COTA_ARQUIVOS = 500;

/** Soma o que a conta já guardou nas pastas do editor (lista do armazenamento, em páginas de 1000). */
async function usoDoEditor(admin: NonNullable<ReturnType<typeof createAdminClient>>, userId: string) {
  let bytes = 0;
  let arquivos = 0;
  for (const pasta of ["editor", "exportados"]) {
    for (let offset = 0; offset < 5000; offset += 1000) {
      const { data, error } = await admin.storage.from(BUCKET).list(`${userId}/${pasta}`, { limit: 1000, offset });
      if (error) throw error;
      for (const f of data ?? []) {
        bytes += Number((f.metadata as { size?: number } | null)?.size ?? 0);
        arquivos++;
      }
      if (!data || data.length < 1000) break;
    }
  }
  return { bytes, arquivos };
}

/**
 * Autoriza o envio de um arquivo do computador (ou do vídeo exportado) direto para o armazenamento,
 * sem passar pelo servidor da Aura: devolve um endereço de envio de uso único.
 * O tipo e o tamanho declarados aqui são só a primeira conferência: o próprio armazenamento "studio" recusa tipos fora
 * da lista e arquivos acima de 100 MB (migração 2026-12-16_seguranca_studio.sql). Cota por conta: 2 GB / 500 arquivos.
 */
export async function POST(req: Request) {
  if (!sameOrigin(req)) return resp({ erro: "origem" }, 403);
  if (!isJson(req)) return resp({ erro: "formato" }, 415);
  if (!hit(`studio-envio:${clientIp(req)}`, 60, 10 * 60_000).ok) return resp({ erro: "devagar" }, 429);
  const lido = await jsonComLimite(req, 20_000);
  if (lido.grande) return resp({ erro: "pedido" }, 413);
  const raw: unknown = lido.dados;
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
  // Por conta também (não só por IP): cada autorização pode virar até 100 MB guardados.
  if (!hit(`studio-envio-conta:${user.id}`, 60, 60 * 60_000).ok) return resp({ erro: "devagar" }, 429);
  const admin = createAdminClient();
  if (!admin) return resp({ erro: "banco" }, 500);
  const uso = await usoDoEditor(admin, user.id).catch(() => null);
  if (!uso) return resp({ erro: "banco" }, 500);
  if (uso.arquivos >= COTA_ARQUIVOS || uso.bytes + tamanho > COTA_BYTES) return resp({ erro: "cota" }, 413);
  const pasta = raw.destino === "exportado" ? "exportados" : "editor";
  const caminho = `${user.id}/${pasta}/${randomUUID()}.${ext}`;
  const { data, error } = await admin.storage.from(BUCKET).createSignedUploadUrl(caminho);
  if (error || !data) return resp({ erro: "banco" }, 500);
  const { data: leitura } = await admin.storage.from(BUCKET).createSignedUrl(caminho, 6 * 3600);
  return resp({ caminho, token: data.token, envio: data.signedUrl, url: leitura?.signedUrl ?? null });
}
