import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { CODIGO_VALIDADE_MS, gerarCodigoVinculo, numeroAura, whatsappConfigurado } from "@/lib/whatsapp";
import { sameOrigin, clientIp } from "@/lib/security";
import { hit } from "@/lib/ratelimit";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * GET: situação (ligado? com qual final de número). POST: gera código de 8 caracteres, letras e números sem 0/O/1/I
 * (vale 15 min; um código novo substitui o anterior), e o link wa.me com a mensagem pronta "AURA K7PX3QMA".
 * DELETE: desliga o WhatsApp da conta.
 */
const resp = (b: unknown, status = 200) => Response.json(b, { status, headers: { "Cache-Control": "no-store" } });

async function quem() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  return { user, admin: createAdminClient() };
}

export async function GET() {
  const { user, admin } = await quem();
  if (!user) return resp({ erro: "conta" }, 401);
  if (!whatsappConfigurado() || !admin || !numeroAura()) return resp({ disponivel: false });
  const { data } = await admin.from("whatsapp_vinculos").select("telefone, verificado_em").eq("user_id", user.id).maybeSingle();
  return resp({ disponivel: true, ligado: Boolean(data?.telefone), final: data?.telefone ? String(data.telefone).slice(-4) : null });
}

export async function POST(req: Request) {
  if (!sameOrigin(req)) return resp({ erro: "origem" }, 403);
  if (!hit(`wa-cod:${clientIp(req)}`, 5, 10 * 60_000).ok) return resp({ erro: "devagar" }, 429);
  const { user, admin } = await quem();
  if (!user) return resp({ erro: "conta" }, 401);
  if (!hit(`wa-cod-conta:${user.id}`, 5, 10 * 60_000).ok) return resp({ erro: "devagar" }, 429);
  if (!whatsappConfigurado() || !admin || !numeroAura()) return resp({ erro: "indisponivel" }, 503);
  const codigo = gerarCodigoVinculo();
  const expira = new Date(Date.now() + CODIGO_VALIDADE_MS).toISOString();
  const { error } = await admin.from("whatsapp_vinculos").upsert({ user_id: user.id, codigo, codigo_expira: expira }, { onConflict: "user_id" });
  if (error) return resp({ erro: "falhou" }, 500);
  return resp({ codigo, link: `https://wa.me/${numeroAura()}?text=${encodeURIComponent(`AURA ${codigo}`)}`, expira });
}

export async function DELETE(req: Request) {
  if (!sameOrigin(req)) return resp({ erro: "origem" }, 403);
  const { user, admin } = await quem();
  if (!user) return resp({ erro: "conta" }, 401);
  if (!admin) return resp({ erro: "indisponivel" }, 503);
  await admin.from("whatsapp_vinculos").update({ telefone: null, codigo: null, codigo_expira: null }).eq("user_id", user.id);
  return resp({ ok: true });
}
