import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { temSegundoFator } from "@/lib/segundo-fator";
import { log } from "@/lib/log";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Segurança da conta: situação da segunda etapa, códigos que sobram e as últimas entradas (só da própria pessoa). */
export async function GET() {
  const no = { headers: { "Cache-Control": "no-store" } };
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return Response.json({ erro: "entrar" }, { ...no, status: 401 });
  const fator = temSegundoFator(user);
  const admin = createAdminClient();
  if (!admin) return Response.json({ segundoFator: fator, codigos: 0, acessos: [] }, no);
  const [acessos, codigos] = await Promise.all([
    admin.from("registros_acesso").select("em, ip, navegador").eq("user_id", user.id).order("em", { ascending: false }).limit(8),
    admin.from("codigos_recuperacao").select("id", { count: "exact", head: true }).eq("user_id", user.id).is("usado_em", null),
  ]);
  if (acessos.error || codigos.error) log.error("seguranca_leitura_falhou", { err: acessos.error ?? codigos.error });
  return Response.json({ segundoFator: fator, codigos: codigos.count ?? 0, acessos: acessos.data ?? [] }, no);
}
