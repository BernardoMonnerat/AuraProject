import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { log } from "@/lib/log";
import { hit } from "@/lib/ratelimit";
import { sameOrigin, isJson, bodyTooLarge, clientIp, jsonComLimite } from "@/lib/security";
import { isRecord } from "@/lib/validate";
import { chaveFal, rodarFal } from "@/lib/fal";
import { concederCreditos, confirmarDebito, gastarCreditos, saldoStudio } from "@/lib/studio-servidor";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

const resp = (b: unknown, status = 200) => Response.json(b, { status, headers: { "Cache-Control": "no-store" } });
const CREDITOS_LEGENDA_EDITOR = 1;
type Pedaco = { timestamp: [number, number | null]; text: string };

/**
 * Legenda automática do editor: recebe o som da edição (WAV 16 kHz, até 3 min), transcreve com o Whisper (fal)
 * e devolve palavra por palavra com o tempo, para o editor montar frases que a pessoa pode corrigir.
 * Custa 1 crédito; se a transcrição falhar, o crédito volta.
 */
export async function POST(req: Request) {
  if (!sameOrigin(req)) return resp({ erro: "origem" }, 403);
  if (!isJson(req)) return resp({ erro: "formato" }, 415);
  if (bodyTooLarge(req, 8_000_000)) return resp({ erro: "longo" }, 413);
  if (!hit(`studio-legenda:${clientIp(req)}`, 10, 10 * 60_000).ok) return resp({ erro: "devagar" }, 429);
  const lido = await jsonComLimite(req, 8_000_000);
  if (lido.grande) return resp({ erro: "longo" }, 413);
  const raw: unknown = lido.dados;
  if (!isRecord(raw) || typeof raw.audio !== "string" || !/^data:audio\/wav;base64,[A-Za-z0-9+/=]+$/.test(raw.audio)) return resp({ erro: "pedido" }, 400);
  const lang = raw.lang === "en" ? "en" : "pt";
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser().catch(() => ({ data: { user: null } }));
  if (!user) return resp({ erro: "conta" }, 401);
  const admin = createAdminClient();
  if (!chaveFal() || !admin) return resp({ erro: "demo" }, 503);

  const ref = `legenda-editor:${user.id}:${Date.now()}`;
  const saldo = await gastarCreditos(admin, user.id, CREDITOS_LEGENDA_EDITOR, ref).catch(() => undefined);
  if (saldo === undefined) return resp({ erro: "banco" }, 500);
  if (saldo === null) return resp({ erro: "sem_creditos", precisa: CREDITOS_LEGENDA_EDITOR, saldo: await saldoStudio(admin, user.id) }, 402);
  try {
    const r = await rodarFal<{ text?: string; chunks?: Pedaco[] }>("fal-ai/whisper", { audio_url: raw.audio, task: "transcribe", language: lang, chunk_level: "word", version: "3" });
    const palavras = (r.chunks ?? [])
      .filter((c) => c.text?.trim() && typeof c.timestamp?.[0] === "number")
      .map((c) => ({ inicio: c.timestamp[0], fim: c.timestamp[1] ?? c.timestamp[0] + 0.4, texto: c.text.trim() }));
    if (!palavras.length) {
      await concederCreditos(admin, user.id, CREDITOS_LEGENDA_EDITOR, "devolucao", `devolucao:${ref}`);
      return resp({ palavras: [], saldo: await saldoStudio(admin, user.id) });
    }
    await confirmarDebito(admin, ref);
    return resp({ palavras, saldo: await saldoStudio(admin, user.id) });
  } catch (err) {
    log.error("studio_legenda_editor_falhou", { err });
    await concederCreditos(admin, user.id, CREDITOS_LEGENDA_EDITOR, "devolucao", `devolucao:${ref}`);
    return resp({ erro: "envio", saldo: await saldoStudio(admin, user.id) }, 502);
  }
}
