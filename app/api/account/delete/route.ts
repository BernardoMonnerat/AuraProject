import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { EnvError } from "@/lib/env";
import { log } from "@/lib/log";
import { hit } from "@/lib/ratelimit";
import { sameOrigin, clientIp } from "@/lib/security";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type Admin = NonNullable<ReturnType<typeof createAdminClient>>;

/** Remove tudo em studio/<id>/ e studio/<id>/videos/ (o armazenamento não apaga em cascata com a conta). */
async function apagarArquivosStudio(admin: Admin, userId: string) {
  try {
    for (const pasta of [userId, `${userId}/videos`]) {
      for (let i = 0; i < 50; i++) {
        const { data, error } = await admin.storage.from("studio").list(pasta, { limit: 100 });
        if (error || !data) break;
        const arquivos = data.filter((f) => f.id).map((f) => `${pasta}/${f.name}`);
        if (!arquivos.length) break;
        await admin.storage.from("studio").remove(arquivos);
      }
    }
  } catch (err) {
    log.error("account_delete_storage_failed", { userId, err });
  }
}

function reply(body: Record<string, unknown>, status = 200) {
  return Response.json(body, { status, headers: { "Cache-Control": "no-store" } });
}

/**
 * LGPD/GDPR: deletes the signed-in user only. The id comes from the session cookie, never from the
 * request, so no user can delete another. Every table cascades on user_id (see supabase/schema.sql).
 * Requires SUPABASE_SERVICE_ROLE_KEY on the server; the key never leaves this file.
 */
export async function POST(req: Request) {
  try {
    if (!sameOrigin(req)) {
      log.security("origin_mismatch", { route: "/api/account/delete", origin: req.headers.get("origin"), ip: clientIp(req) });
      return reply({ error: "Cross-site requests are not allowed." }, 403);
    }

    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return reply({ error: "Unauthorized" }, 401);

    const limit = hit(`delete:${user.id}`, 3, 60 * 60_000);
    if (!limit.ok) return reply({ error: "Too many attempts. Try again later." }, 429);

    const admin = createAdminClient();
    if (!admin) {
      log.alert("account_delete_unavailable", { reason: "SUPABASE_SERVICE_ROLE_KEY not set" });
      return reply({ error: "Account deletion is not enabled on this deployment yet. Ask support to delete your account." }, 501);
    }

    // Arquivos do Studio (fotos enviadas, logos e vídeos gerados) ficam no armazenamento, fora das tabelas:
    // apagamos antes da conta. Se falhar, segue e registra, para não travar o pedido do titular.
    await apagarArquivosStudio(admin, user.id);

    const { error } = await admin.auth.admin.deleteUser(user.id);
    if (error) {
      log.error("account_delete_failed", { userId: user.id, message: error.message });
      return reply({ error: "Could not delete the account. Try again later." }, 500);
    }
    log.info("account_deleted", { userId: user.id });
    return reply({ ok: true });
  } catch (err) {
    if (err instanceof EnvError) {
      log.alert("env_missing", { route: "/api/account/delete", missing: err.missing });
      return reply({ error: "Service unavailable. Try again later." }, 503);
    }
    log.error("account_delete_crash", { err });
    return reply({ error: "Something went wrong. Try again later." }, 500);
  }
}
