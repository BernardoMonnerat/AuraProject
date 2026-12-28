import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { sameOrigin, isJson, clientIp, lerJson } from "@/lib/security";
import { hit } from "@/lib/ratelimit";
import { isRecord } from "@/lib/validate";
import { log } from "@/lib/log";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Aceita um convite de equipe. A conta logada precisa ter o mesmo e-mail do convite, e o convite vale 7 dias. */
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
  const corpo = await lerJson(req, 2_000);
  const raw = corpo.ok ? corpo.dados : null;
  const token = isRecord(raw) ? String(raw.token ?? "") : "";
  if (!/^[\w-]{20,64}$/.test(token)) return resp({ erro: "convite" }, 400);

  const { data: m, error: errBusca } = await admin.from("equipe_membros").select("id, email, equipe_id, convite_expira").eq("convite_token", token).eq("status", "convidado").maybeSingle();
  if (errBusca) {
    log.alert("equipe_convite_busca_falhou", { code: errBusca.code, dica: "rode supabase/migrations/2026-12-18_seguranca_chat.sql" });
    return resp({ erro: "falhou" }, 503);
  }
  if (!m) return resp({ erro: "convite" }, 404);
  if (!m.convite_expira || new Date(m.convite_expira).getTime() <= Date.now()) return resp({ erro: "vencido" }, 410);
  // E-mail precisa estar confirmado: senão daria para criar conta com o e-mail convidado sem ser a pessoa (auditoria M3).
  if (!user.email_confirmed_at) return resp({ erro: "email_nao_confirmado" }, 403);
  if ((user.email ?? "").toLowerCase() !== m.email) return resp({ erro: "outro_email", email: m.email.replace(/^(.).*(@.*)$/, "$1•••$2") }, 403);
  const { data: jaTem } = await admin.from("equipe_membros").select("id").eq("user_id", user.id).maybeSingle();
  if (jaTem) return resp({ erro: "ja_membro" }, 409);

  // Só troca se ainda for o mesmo convite em aberto (dois cliques ao mesmo tempo não aceitam duas vezes).
  const { data: feito, error } = await admin
    .from("equipe_membros")
    .update({ user_id: user.id, status: "ativo", convite_token: null })
    .eq("id", m.id)
    .eq("status", "convidado")
    .eq("convite_token", token)
    .select("id");
  if (error) return resp({ erro: error.code === "23505" ? "ja_membro" : "falhou" }, error.code === "23505" ? 409 : 500);
  if (!feito?.length) return resp({ erro: "convite" }, 404);
  log.info("equipe_convite_aceito", { equipe: m.equipe_id });
  return resp({ ok: true });
}
