/**
 * Chamados da central de atendimento (só conta logada).
 *   GET  → os chamados da pessoa (mais novos primeiro), com a resposta da equipe quando houver.
 *   POST {assunto, mensagem, conversa?} → abre um chamado. Até LIMITES_ATENDIMENTO.chamadosPorDia por dia.
 * A equipe responde pelo painel (service role): preenche `resposta`, `respondido_em` e `status`.
 */
import { createClient } from "@/lib/supabase/server";
import { hit } from "@/lib/ratelimit";
import { isJson, lerJson, sameOrigin } from "@/lib/security";
import { ASSUNTOS_CHAMADO, LIMITES_ATENDIMENTO as L, type AssuntoChamado } from "@/lib/atendimento";
import { log } from "@/lib/log";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const semCache = { "Cache-Control": "no-store" };
const erro = (status: number, mensagem: string) => Response.json({ erro: mensagem }, { status, headers: semCache });

async function usuario() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser().catch(() => ({ data: { user: null } }));
  return { supabase, user };
}

export async function GET() {
  const { supabase, user } = await usuario();
  if (!user) return erro(401, "login");
  const { data, error } = await supabase
    .from("chamados")
    .select("id, assunto, mensagem, status, resposta, respondido_em, criado_em")
    .eq("user_id", user.id)
    .order("criado_em", { ascending: false })
    .limit(30);
  if (error) {
    log.warn("chamados_ler_falhou", { err: error });
    return erro(500, "geral");
  }
  return Response.json({ chamados: data ?? [] }, { headers: semCache });
}

export async function POST(req: Request) {
  if (!sameOrigin(req)) return erro(403, "forbidden");
  if (!isJson(req)) return erro(400, "invalid");
  const { supabase, user } = await usuario();
  if (!user) return erro(401, "login");
  if (!hit(`chamado:${user.id}`, 3, 600_000).ok) return erro(429, "limite");

  const leitura = await lerJson(req, 24_000);
  if (!leitura.ok) return erro(400, "invalid");
  const c = (leitura.dados ?? {}) as { assunto?: unknown; mensagem?: unknown; conversa?: unknown };
  const assunto = (ASSUNTOS_CHAMADO as readonly string[]).includes(String(c.assunto)) ? (c.assunto as AssuntoChamado) : null;
  const mensagem = typeof c.mensagem === "string" ? c.mensagem.trim().slice(0, 2000) : "";
  if (!assunto) return erro(400, "assunto");
  if (mensagem.length < 5) return erro(400, "mensagem");
  // Junta a conversa com a central (curta) para a equipe não ter de perguntar tudo de novo.
  const conversa = Array.isArray(c.conversa)
    ? (c.conversa as { role?: unknown; content?: unknown }[])
        .filter((m) => (m.role === "user" || m.role === "assistant") && typeof m.content === "string")
        .slice(-10)
        .map((m) => ({ role: m.role as string, content: (m.content as string).slice(0, 1000) }))
    : [];

  const desde = new Date(Date.now() - 86_400_000).toISOString();
  const { count } = await supabase.from("chamados").select("id", { count: "exact", head: true }).eq("user_id", user.id).gte("criado_em", desde);
  if ((count ?? 0) >= L.chamadosPorDia) return erro(429, "limite_dia");

  const { data, error } = await supabase.from("chamados").insert({ user_id: user.id, assunto, mensagem, conversa }).select("id, assunto, mensagem, status, resposta, respondido_em, criado_em").single();
  if (error || !data) {
    log.warn("chamado_abrir_falhou", { err: error });
    return erro(500, "geral");
  }
  log.info("chamado_aberto", { assunto });
  return Response.json({ chamado: data }, { status: 201, headers: semCache });
}
