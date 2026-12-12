import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { sameOrigin, isJson, jsonComLimite } from "@/lib/security";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Liga ou desliga o aviso de vídeo pronto (WhatsApp/e-mail). */
export async function POST(req: Request) {
  if (!sameOrigin(req) || !isJson(req)) return Response.json({ erro: "origem" }, { status: 403 });
  const lido = await jsonComLimite(req, 2_000);
  if (lido.grande) return Response.json({ erro: "pedido" }, { status: 413 });
  const raw = lido.dados as { avisar?: unknown } | null;
  if (typeof raw?.avisar !== "boolean") return Response.json({ erro: "pedido" }, { status: 400 });
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser().catch(() => ({ data: { user: null } }));
  if (!user) return Response.json({ erro: "conta" }, { status: 401 });
  const admin = createAdminClient();
  if (!admin) return Response.json({ erro: "banco" }, { status: 500 });
  await admin.from("studio_perfil").update({ avisar: raw.avisar }).eq("user_id", user.id);
  return Response.json({ ok: true });
}
