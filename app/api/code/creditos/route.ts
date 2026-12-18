import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { saldoCode } from "@/lib/code-creditos";
import { PACOTES_CODE } from "@/lib/precos";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Saldo e últimos movimentos dos créditos do Aura Code de quem está logado, e os pacotes à venda. */
export async function GET() {
  const semCache = { headers: { "Cache-Control": "no-store" } };
  const pacotes = PACOTES_CODE.map((p) => ({ id: p.id, creditos: p.creditos, centavos: p.centavos }));
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser().catch(() => ({ data: { user: null } }));
  const admin = createAdminClient();
  if (!user || !admin) return Response.json({ logado: !!user, banco: !!admin, saldo: 0, pacotes, historico: [] }, semCache);
  const [saldo, { data }] = await Promise.all([
    saldoCode(admin, user.id),
    supabase.from("code_creditos").select("delta, motivo, created_at").eq("user_id", user.id).order("created_at", { ascending: false }).limit(15),
  ]);
  return Response.json({ logado: true, banco: true, saldo, pacotes, historico: data ?? [] }, semCache);
}
