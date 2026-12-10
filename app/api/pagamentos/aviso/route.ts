import { createAdminClient } from "@/lib/supabase/admin";
import { avisoAutentico, buscarAssinatura, buscarPagamento, lerReferencia } from "@/lib/mercadopago";
import { PACOTE, valorCobrado } from "@/lib/precos";
import { log } from "@/lib/log";
import { PACOTE_STUDIO, planoStudio } from "@/lib/studio";
import { concederCreditos } from "@/lib/studio-servidor";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * Aviso automático (webhook) do Mercado Pago. Configure no painel do MP:
 *   URL: https://SEU-DOMINIO/api/pagamentos/aviso   Eventos: Pagamentos e Planos e assinaturas
 * Segurança: confere a assinatura do aviso e SEMPRE relê o pagamento na API do MP antes de mudar o plano.
 * Responde 200 rápido para o MP não repetir à toa; erros ficam no log.
 */
export async function POST(req: Request) {
  const url = new URL(req.url);
  const body = (await req.json().catch(() => ({}))) as { type?: string; data?: { id?: string | number } };
  const tipo = body.type ?? url.searchParams.get("type") ?? "";
  const dataId = String(body.data?.id ?? url.searchParams.get("data.id") ?? "");
  if (!/^[\w-]{1,64}$/.test(dataId)) return new Response(null, { status: 200 });

  if (!avisoAutentico(req, dataId)) {
    log.security("aviso_mp_assinatura_invalida", { tipo });
    return new Response(null, { status: 401 });
  }

  const admin = createAdminClient();
  if (!admin) {
    log.alert("aviso_mp_sem_service_role", {});
    return new Response(null, { status: 500 });
  }

  try {
    const agora = new Date();
    if (tipo === "payment") {
      const p = await buscarPagamento(dataId);
      const ref = lerReferencia(p.external_reference);
      if (!ref || p.status !== "approved") return new Response(null, { status: 200 });
      const pago = Math.round(p.transaction_amount * 100);

      // Aura Studio: cada pagamento aprovado soma créditos (ref "mp:<id>" impede somar duas vezes).
      if (ref.produto === "studio" || ref.produto === "studio-pacote") {
        const ps = ref.produto === "studio" ? planoStudio(ref.plano) : null;
        const preco = ps ? ps.centavos : PACOTE_STUDIO.centavos;
        if (pago < preco) {
          log.security("aviso_mp_valor_divergente", { pagamento: p.id });
          return new Response(null, { status: 200 });
        }
        await concederCreditos(admin, ref.userId, ps ? ps.creditos : PACOTE_STUDIO.creditos, ps ? "plano" : "pacote", `mp:${p.id}`);
        if (ps) {
          const fim = new Date(agora);
          fim.setMonth(fim.getMonth() + 1);
          await admin.from("studio_assinaturas").upsert({ user_id: ref.userId, plano: ps.id, status: "active", current_period_end: fim.toISOString(), updated_at: agora.toISOString() }, { onConflict: "user_id" });
        }
        log.info("studio_creditos_pagos", { user: ref.userId, produto: ref.produto, pagamento: p.id });
        return new Response(null, { status: 200 });
      }

      // Pacote de mensagens extras: soma ao teto do mês. payment_id único impede crédito em dobro.
      if (ref.produto === "pacote") {
        if (pago < PACOTE.centavos) {
          log.security("aviso_mp_valor_divergente", { pagamento: p.id });
          return new Response(null, { status: 200 });
        }
        const mes = `${agora.toISOString().slice(0, 7)}-01`;
        const { error } = await admin.from("pacotes_extras").insert({ user_id: ref.userId, payment_id: String(p.id), usd: PACOTE.usd, mes });
        if (error && error.code !== "23505") throw error; // 23505 = já creditado
        log.info("pacote_extra_creditado", { user: ref.userId, pagamento: p.id });
        return new Response(null, { status: 200 });
      }

      // Confere o valor: um pagamento menor que o preço do plano não ativa nada.
      if (pago < valorCobrado(ref.plano, ref.ciclo, ref.assentos)) {
        log.security("aviso_mp_valor_divergente", { pagamento: p.id });
        return new Response(null, { status: 200 });
      }
      const fim = new Date(agora);
      fim.setMonth(fim.getMonth() + (ref.ciclo === "anual" ? 12 : 1));
      await admin
        .from("subscriptions")
        .update({ plan: ref.plano, status: "active", provider: "mercadopago", provider_customer_id: p.payer?.id ? String(p.payer.id) : null, current_period_end: fim.toISOString(), updated_at: agora.toISOString() })
        .eq("user_id", ref.userId);
      if (ref.plano === "business") await garantirEquipe(admin, ref.userId, ref.assentos);
      log.info("plano_ativado", { user: ref.userId, plano: ref.plano, ciclo: ref.ciclo, assentos: ref.assentos, pagamento: p.id });
    } else if (tipo === "subscription_preapproval" || tipo === "preapproval") {
      const a = await buscarAssinatura(dataId);
      const ref = lerReferencia(a.external_reference);
      if (ref?.produto === "studio") {
        // Assinatura do Studio no cartão: só muda o status. Os créditos entram a cada pagamento aprovado (acima).
        await admin.from("studio_assinaturas").upsert({ user_id: ref.userId, plano: ref.plano, status: a.status === "authorized" ? "active" : a.status, provider_subscription_id: a.id, updated_at: agora.toISOString() }, { onConflict: "user_id" });
        log.info("studio_assinatura_atualizada", { user: ref.userId, status: a.status });
        return new Response(null, { status: 200 });
      }
      if (!ref || ref.produto !== "plano") return new Response(null, { status: 200 });
      const ativa = a.status === "authorized";
      await admin
        .from("subscriptions")
        .update({ plan: ativa ? ref.plano : "free", status: ativa ? "active" : a.status, provider: "mercadopago", provider_subscription_id: a.id, updated_at: agora.toISOString() })
        .eq("user_id", ref.userId);
      if (ativa && ref.plano === "business") await garantirEquipe(admin, ref.userId, ref.assentos);
      log.info("assinatura_atualizada", { user: ref.userId, status: a.status });
    }
  } catch (err) {
    log.error("aviso_mp_falhou", { err, tipo });
  }
  return new Response(null, { status: 200 });
}

/** Business: cria a equipe do gestor (ou atualiza os lugares) e coloca o próprio gestor como membro ativo. */
async function garantirEquipe(admin: NonNullable<ReturnType<typeof createAdminClient>>, dono: string, assentos: number) {
  const { data: eq } = await admin.from("equipes").upsert({ dono, assentos }, { onConflict: "dono" }).select("id").single();
  if (!eq) return;
  const { data: u } = await admin.auth.admin.getUserById(dono);
  const email = (u?.user?.email ?? "").toLowerCase();
  if (email)
    await admin
      .from("equipe_membros")
      .upsert({ equipe_id: eq.id, user_id: dono, email, papel: "gestor", status: "ativo" }, { onConflict: "equipe_id,email" });
}
