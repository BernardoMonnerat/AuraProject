import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { sameOrigin, isJson, clientIp } from "@/lib/security";
import { hit } from "@/lib/ratelimit";
import { isRecord } from "@/lib/validate";
import { log } from "@/lib/log";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Aceita um convite de equipe. A conta logada precisa ter o mesmo e-mail do convite. */
export async function POST(req: Request) {
  const resp = (b: unknown, status = 200) => Response.json(b, { status, headers: { "Cache-Control": "no-store" } });
  if (!sameOrigin(req) || !isJson(req)) return resp({ erro: "origem" }, 403);
  if (!hit(`convite:${clientIp(req)}`, 10, 10 * 60_000).ok) return resp({ erro: "devagar" }, 429);
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return resp({ erro: "conta" }, 401);
  const admin = createAdminClient();
  if (!admin) return resp({ erro: "servico" }, 503);
  const raw: unknown = await req.json().catch(() => null);
  const token = isRecord(raw) ? String(raw.token ?? "") : "";
  if (!/^[\w-]{20,64}$/.test(token)) return resp({ erro: "convite" }, 400);

  const { data: m } = await admin.from("equipe_membros").select("id, email, equipe_id").eq("convite_token", token).eq("status", "convidado").maybeSingle();
  if (!m) return resp({ erro: "convite" }, 404);
  if ((user.email ?? "").toLowerCase() !== m.email) return resp({ erro: "outro_email", email: m.email.replace(/^(.).*(@.*)$/, "$1•••$2") }, 403);
  const { data: jaTem } = await admin.from("equipe_membros").select("id").eq("user_id", user.id).maybeSingle();
  if (jaTem) return resp({ erro: "ja_membro" }, 409);

  const { error } = await admin.from("equipe_membros").update({ user_id: user.id, status: "ativo", convite_token: null }).eq("id", m.id);
  if (error) return resp({ erro: "falhou" }, 500);
  log.info("equipe_convite_aceito", { equipe: m.equipe_id });
  return resp({ ok: true });
}
