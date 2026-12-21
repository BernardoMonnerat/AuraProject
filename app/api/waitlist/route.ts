import { cookies } from "next/headers";
import { COOKIE_REF, codigoValido } from "@/lib/afiliados";
import { createAdminClient } from "@/lib/supabase/admin";
import { EnvError } from "@/lib/env";
import { log } from "@/lib/log";
import { hit } from "@/lib/ratelimit";
import { sameOrigin, isJson, bodyTooLarge, clientIp, lerJson } from "@/lib/security";
import { isRecord, str, rejectUnknownKeys, ValidationError } from "@/lib/validate";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const ALLOWED_KEYS = ["name", "email", "whatsapp", "main_use", "website"] as const;
const MAX_BODY_BYTES = 8_000;

function ok() {
  return Response.json({ ok: true }, { headers: { "Cache-Control": "no-store" } });
}
function fail(message: string, status: number, headers?: Record<string, string>) {
  return Response.json({ error: message }, { status, headers: { "Cache-Control": "no-store", ...(headers ?? {}) } });
}

/**
 * Public endpoint (no session). Protections: same-origin, JSON-only, small body, per-IP limiter,
 * honeypot field, strict validation, and no email enumeration (a duplicate looks like a success).
 */
export async function POST(req: Request) {
  const ip = clientIp(req);
  try {
    if (!sameOrigin(req)) {
      log.security("origin_mismatch", { route: "/api/waitlist", origin: req.headers.get("origin"), ip });
      return fail("Cross-site requests are not allowed.", 403);
    }
    if (!isJson(req)) return fail("Unsupported content type.", 415);
    if (bodyTooLarge(req, MAX_BODY_BYTES)) return fail("Request too large.", 413);

    const limit = hit(`waitlist:${ip}`, 5, 10 * 60_000);
    if (!limit.ok) {
      log.security("waitlist_rate_limit", { ip });
      return fail("Too many attempts. Please try again later.", 429, { "Retry-After": String(limit.retryAfterSec) });
    }

    const lido = await lerJson(req, MAX_BODY_BYTES);
    if (!lido.ok) return lido.status === 413 ? fail("Request too large.", 413) : fail("Invalid request.", 400);
    const raw: unknown = lido.dados;
    if (!isRecord(raw)) return fail("Invalid request.", 400);

    let name: string, email: string, whatsapp: string, mainUse: string;
    try {
      rejectUnknownKeys(raw, ALLOWED_KEYS);
      // Honeypot: real people never see or fill this field. Bots do. Pretend it worked.
      if (str(raw.website, { field: "website", max: 200, optional: true })) {
        log.security("waitlist_honeypot", { ip });
        return ok();
      }
      name = str(raw.name, { field: "Name", max: 120, min: 1 });
      email = str(raw.email, { field: "Email", max: 200, min: 3 }).toLowerCase();
      whatsapp = str(raw.whatsapp, { field: "WhatsApp", max: 40, optional: true });
      mainUse = str(raw.main_use, { field: "Main use", max: 80, optional: true });
    } catch (err) {
      if (err instanceof ValidationError) return fail(err.message, 400);
      throw err;
    }
    if (!EMAIL.test(email)) return fail("Please enter a valid email.", 400);
    if (whatsapp && !/^[+\d\s().-]{6,40}$/.test(whatsapp)) return fail("Please enter a valid WhatsApp number.", 400);

    // Só o servidor grava na lista (a chave pública não tem acesso à tabela: migração 2026-12-15_seguranca_banco.sql).
    const admin = createAdminClient();
    if (!admin) {
      log.alert("waitlist_sem_service_role", {});
      return fail("Service unavailable. Try again later.", 503);
    }
    // Quem chegou pelo link de um afiliado (/?ref=codigo) fica marcado: no lançamento, a conta criada com o mesmo cookie
    // é ligada a ele pelo fluxo normal; aqui o código serve para o ranking da pré-venda e para conferência.
    const refCookie = (await cookies()).get(COOKIE_REF)?.value?.toLowerCase();
    const ref = codigoValido(refCookie) ? refCookie : null;
    const { error } = await admin.from("waitlist").insert({ name, email, whatsapp: whatsapp || null, main_use: mainUse || null, source: "landing", afiliado_codigo: ref });

    if (error) {
      if (error.code === "23505") return ok(); // already on the list: same answer, no enumeration
      log.error("waitlist_insert_failed", { code: error.code, message: error.message });
      return fail("Could not save your request. Try again in a moment.", 500);
    }
    return ok();
  } catch (err) {
    if (err instanceof EnvError) {
      log.alert("env_missing", { route: "/api/waitlist", missing: err.missing });
      return fail("Service unavailable. Try again later.", 503);
    }
    log.error("waitlist_crash", { err });
    return fail("Something went wrong. Try again.", 500);
  }
}
