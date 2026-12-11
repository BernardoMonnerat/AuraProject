import { createClient } from "@/lib/supabase/server";
import { EnvError } from "@/lib/env";
import { log } from "@/lib/log";
import { hit } from "@/lib/ratelimit";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** LGPD/GDPR: everything Aura stores about the signed-in user, as a JSON download. RLS scopes every query. */
export async function GET() {
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return Response.json({ error: "Unauthorized" }, { status: 401, headers: { "Cache-Control": "no-store" } });

    const limit = hit(`export:${user.id}`, 5, 60 * 60_000);
    if (!limit.ok) return Response.json({ error: "Too many exports. Try again later." }, { status: 429, headers: { "Cache-Control": "no-store" } });

    const doUsuario = (tabela: string, coluna = "user_id") =>
      supabase.from(tabela).select("*").eq(coluna, user.id).then((r) => r.data ?? []);
    // Tudo o que a Aura guarda da pessoa (RLS limita cada consulta às linhas dela).
    const tabelas: [string, string?][] = [
      ["profiles", "id"], ["subscriptions"], ["chats"], ["messages"], ["model_requests"], ["feedback"], ["usage"],
      ["pacotes_extras"], ["whatsapp_vinculos"], ["equipe_membros"],
      ["studio_assinaturas"], ["studio_creditos"], ["studio_perfil"], ["studio_marcas"],
      ["studio_projetos"], ["studio_videos"], ["studio_edicoes"],
    ];
    const dados = await Promise.all(tabelas.map(([t, c]) => doUsuario(t, c)));

    const payload: Record<string, unknown> = {
      exported_at: new Date().toISOString(),
      user: { id: user.id, email: user.email, created_at: user.created_at, last_sign_in_at: user.last_sign_in_at },
    };
    tabelas.forEach(([t], i) => (payload[t] = dados[i]));

    const date = String(payload.exported_at).slice(0, 10);
    return new Response(JSON.stringify(payload, null, 2), {
      headers: {
        "Content-Type": "application/json; charset=utf-8",
        "Content-Disposition": `attachment; filename="aura-export-${date}.json"`,
        "Cache-Control": "private, no-store",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch (err) {
    if (err instanceof EnvError) {
      log.alert("env_missing", { route: "/api/account/export", missing: err.missing });
      return Response.json({ error: "Service unavailable." }, { status: 503 });
    }
    log.error("account_export_crash", { err });
    return Response.json({ error: "Something went wrong." }, { status: 500 });
  }
}
