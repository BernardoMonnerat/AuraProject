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

    const [chats, messages, requests, feedback, usage] = await Promise.all([
      supabase.from("chats").select("*").eq("user_id", user.id),
      supabase.from("messages").select("*").eq("user_id", user.id),
      supabase.from("model_requests").select("*").eq("user_id", user.id),
      supabase.from("feedback").select("*").eq("user_id", user.id),
      supabase.from("usage").select("*").eq("user_id", user.id),
    ]);

    const payload = {
      exported_at: new Date().toISOString(),
      user: { id: user.id, email: user.email, created_at: user.created_at },
      chats: chats.data ?? [],
      messages: messages.data ?? [],
      model_requests: requests.data ?? [],
      feedback: feedback.data ?? [],
      usage: usage.data ?? [],
    };

    const date = payload.exported_at.slice(0, 10);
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
