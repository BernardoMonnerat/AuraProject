import { randomBytes } from "node:crypto";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { planoDaConta } from "@/lib/plano-conta";
import { PLANS, assinaturaVale } from "@/lib/plans";
import { siteUrl } from "@/lib/seo";
import { hit } from "@/lib/ratelimit";
import { sameOrigin, isJson, clientIp, lerJson } from "@/lib/security";
import { isRecord } from "@/lib/validate";
import { log } from "@/lib/log";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * Painel do Business. GET: equipe, lugares e uso de cada pessoa no mês (só o gestor vê).
 * POST { acao: "convidar", email } → link de convite | { acao: "remover", id } | { acao: "nome", nome }.
 * Toda escrita passa por aqui (com a chave de serviço), nunca direto do navegador.
 * Convite vale 7 dias (coluna convite_expira); convite vencido não ocupa lugar. A conta de lugares é feita no banco,
 * com a equipe travada (função convidar_membro), para dois convites ao mesmo tempo não passarem do total.
 */
const DIAS_CONVITE = 7;
/** Convite sem data conta como vencido (mesma regra da aceitação e da função convidar_membro no banco). */
const vencido = (expira: string | null | undefined) => !expira || new Date(expira).getTime() <= Date.now();
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const resp = (b: unknown, status = 200) => Response.json(b, { status, headers: { "Cache-Control": "no-store" } });

async function contexto() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  const admin = createAdminClient();
  return { supabase, user, admin };
}

export async function GET() {
  const { supabase, user, admin } = await contexto();
  if (!user) return resp({ erro: "conta" }, 401);
  if (!admin) return resp({ erro: "servico" }, 503);

  const conta = await planoDaConta(supabase, user.id);
  let { data: eq } = await admin.from("equipes").select("id, nome, assentos").eq("dono", user.id).maybeSingle();

  if (!eq) {
    // Membro de equipe de outra pessoa: vê só o nome da equipe.
    const { data: m } = await admin.from("equipe_membros").select("equipe_id").eq("user_id", user.id).eq("status", "ativo").maybeSingle();
    if (m) {
      const { data: e2 } = await admin.from("equipes").select("nome").eq("id", m.equipe_id).maybeSingle();
      return resp({ papel: "membro", equipe: { nome: e2?.nome ?? "" } });
    }
    if (conta.id !== "business") return resp({ papel: "nenhum", plano: conta.id });
    // Business sem equipe criada ainda (ex.: plano ativado à mão): cria com 1 lugar.
    const criada = await admin.from("equipes").insert({ dono: user.id, assentos: 1 }).select("id, nome, assentos").single();
    eq = criada.data;
    if (!eq) return resp({ erro: "servico" }, 503);
    await admin.from("equipe_membros").insert({ equipe_id: eq.id, user_id: user.id, email: (user.email ?? "").toLowerCase(), papel: "gestor", status: "ativo" });
  }

  let { data: membros, error: errMembros } = await admin.from("equipe_membros").select("id, user_id, email, papel, status, convite_token, convite_expira, created_at").eq("equipe_id", eq.id).order("created_at");
  if (errMembros?.code === "42703") {
    // Banco sem a migração 2026-12-18 (sem convite_expira): lista sem o vencimento (os convites aparecem vencidos:
    // sem a coluna, a aceitação também recusa).
    ({ data: membros } = await admin.from("equipe_membros").select("id, user_id, email, papel, status, convite_token, created_at").eq("equipe_id", eq.id).order("created_at") as unknown as { data: typeof membros });
  }
  const ids = (membros ?? []).map((m) => m.user_id).filter(Boolean) as string[];
  const mes = `${new Date().toISOString().slice(0, 7)}-01`;
  const { data: usos } = ids.length ? await admin.from("usage").select("user_id, requests, estimated_cost").in("user_id", ids).gte("day", mes) : { data: [] };
  const teto = PLANS.business.monthlyMaxUsd;
  const porPessoa = new Map<string, { pedidos: number; custo: number }>();
  for (const u of usos ?? []) {
    const a = porPessoa.get(u.user_id) ?? { pedidos: 0, custo: 0 };
    porPessoa.set(u.user_id, { pedidos: a.pedidos + Number(u.requests ?? 0), custo: a.custo + Number(u.estimated_cost ?? 0) });
  }
  const base = siteUrl();
  // Instruções da empresa (coluna da migração 2026-12-22): lidas à parte para o painel seguir funcionando sem ela.
  const { data: ins } = await admin.from("equipes").select("instrucoes").eq("id", eq.id).maybeSingle();
  return resp({
    papel: "gestor",
    instrucoes: (ins as { instrucoes?: string | null } | null)?.instrucoes ?? "",
    // Convite vencido não ocupa lugar (o gestor pode convidar de novo o mesmo e-mail).
    equipe: { nome: eq.nome, assentos: eq.assentos, usados: (membros ?? []).filter((m) => m.status === "ativo" || !vencido(m.convite_expira)).length },
    membros: (membros ?? []).map((m) => {
      const u = m.user_id ? porPessoa.get(m.user_id) : undefined;
      const venceu = m.status === "convidado" && vencido(m.convite_expira);
      return {
        id: m.id,
        email: m.email,
        papel: m.papel,
        status: m.status,
        mensagensMes: u?.pedidos ?? 0,
        usoPct: Math.min(100, Math.round(((u?.custo ?? 0) / teto) * 100)),
        link: m.status === "convidado" && m.convite_token && !venceu ? `${base}/convite/${m.convite_token}` : null,
        vencido: venceu,
        expira: m.status === "convidado" ? (m.convite_expira ?? null) : null,
      };
    }),
  });
}

export async function POST(req: Request) {
  if (!sameOrigin(req)) return resp({ erro: "origem" }, 403);
  if (!isJson(req)) return resp({ erro: "formato" }, 415);
  if (!hit(`equipe:${clientIp(req)}`, 30, 10 * 60_000).ok) return resp({ erro: "devagar" }, 429);
  const { user, admin } = await contexto();
  if (!user) return resp({ erro: "conta" }, 401);
  if (!admin) return resp({ erro: "servico" }, 503);
  const corpo = await lerJson(req, 8_000);
  const raw = corpo.ok ? corpo.dados : null;
  if (!isRecord(raw)) return resp({ erro: "pedido" }, corpo.ok ? 400 : corpo.status);

  const { data: eq } = await admin.from("equipes").select("id, assentos").eq("dono", user.id).maybeSingle();
  if (!eq) return resp({ erro: "sem_equipe" }, 403); // só o gestor muda a equipe

  if (raw.acao === "convidar") {
    const email = String(raw.email ?? "").trim().toLowerCase().slice(0, 200);
    if (!EMAIL.test(email)) return resp({ erro: "email" }, 400);
    // Só convida com o Business do gestor valendo (vencido, o convidado entraria sem ganhar nada).
    const { data: sub } = await admin.from("subscriptions").select("plan, status, current_period_end, provider_subscription_id").eq("user_id", user.id).maybeSingle();
    if (sub?.plan !== "business" || !assinaturaVale(sub)) return resp({ erro: "plano" }, 402);
    const token = randomBytes(24).toString("base64url");
    // Checa os lugares e grava o convite numa só operação, com a equipe travada (supabase/migrations/2026-12-18).
    const { data: r, error } = await admin.rpc("convidar_membro", { p_equipe: eq.id, p_email: email, p_token: token, p_dias: DIAS_CONVITE });
    if (error) {
      log.alert("equipe_convite_rpc_falhou", { code: error.code, dica: "rode supabase/migrations/2026-12-18_seguranca_chat.sql" });
      return resp({ erro: "falhou" }, 503);
    }
    if (r === "lugares") return resp({ erro: "lugares" }, 409);
    if (r === "ja_convidado") return resp({ erro: "ja_convidado" }, 409);
    if (r !== "ok") return resp({ erro: "falhou" }, 409);
    log.info("equipe_convite", { dono: user.id });
    return resp({ ok: true, link: `${siteUrl()}/convite/${token}`, diasValidade: DIAS_CONVITE });
  }
  if (raw.acao === "remover") {
    const id = String(raw.id ?? "");
    if (!/^[0-9a-f-]{36}$/i.test(id)) return resp({ erro: "pedido" }, 400);
    const { error } = await admin.from("equipe_membros").delete().eq("id", id).eq("equipe_id", eq.id).neq("papel", "gestor");
    return resp({ ok: !error });
  }
  if (raw.acao === "instrucoes") {
    const instrucoes = String(raw.instrucoes ?? "").trim().slice(0, 4000);
    const { error } = await admin.from("equipes").update({ instrucoes: instrucoes || null }).eq("id", eq.id);
    if (error) return resp({ erro: "servico" }, 503);
    return resp({ ok: true });
  }
  if (raw.acao === "nome") {
    const nome = String(raw.nome ?? "").trim().slice(0, 80);
    if (!nome) return resp({ erro: "pedido" }, 400);
    await admin.from("equipes").update({ nome }).eq("id", eq.id);
    return resp({ ok: true });
  }
  return resp({ erro: "pedido" }, 400);
}
