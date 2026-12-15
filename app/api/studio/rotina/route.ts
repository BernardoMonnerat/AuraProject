import { timingSafeEqual } from "node:crypto";
import { createAdminClient } from "@/lib/supabase/admin";
import { log } from "@/lib/log";
import { planoStudio, VALIDADE_CREDITOS_DIAS } from "@/lib/studio";
import { processarFila } from "@/lib/pagamentos";
import { CREDITOS_PLANO, isPlanoPago } from "@/lib/precos";
import { atualizarVideo, CAMPOS_VIDEO, falhou, type VideoLinha } from "@/lib/studio-servidor";
import { avancarProjeto, CAMPOS_PROJETO, type Projeto } from "@/lib/studio-fluxo";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

function autorizado(req: Request) {
  const segredo = process.env.CRON_SECRET;
  if (!segredo) return false;
  const a = Buffer.from(req.headers.get("authorization") ?? "");
  const b = Buffer.from(`Bearer ${segredo}`);
  return a.length === b.length && timingSafeEqual(a, b);
}

/** Crédito do mês e data da próxima recarga mudam juntos no banco. Rodar duas vezes não entrega em dobro. */
async function recarregar(admin: NonNullable<ReturnType<typeof createAdminClient>>, onde: "chat" | "studio", user: string, marcada: string, creditos: number, ref: string) {
  const expira = new Date(Date.now() + VALIDADE_CREDITOS_DIAS * 86_400_000).toISOString();
  const { data, error } = await admin.rpc("entregar_recarga", { p_user: user, p_onde: onde, p_marcada: marcada, p_creditos: creditos, p_ref: ref, p_expira: expira });
  if (error) log.error("rotina_recarga_falhou", { user, onde, message: error.message });
  return data === true;
}

/**
 * Rotina diária do Studio (Vercel Cron, vercel.json). Precisa de CRON_SECRET nas variáveis da Vercel.
 * 1) Plano anual (do Studio e do chat, que inclui créditos): entrega os créditos do mês.
 * 2) Créditos de plano com mais de 60 dias: o que sobrou deles vence.
 * 3) Vídeos e vídeos completos parados (o aviso do fal não chegou e ninguém abriu a tela): confere e segue a montagem.
 *    Débito de créditos que ficou sem entrega confirmada (o servidor caiu no meio): devolve. E a fila de pagamentos que sobrou.
 * 4) Registros de acesso com mais de 6 meses são apagados (Marco Civil, art. 15); contagem de visitantes, com mais de 30 dias.
 */
export async function GET(req: Request) {
  if (!autorizado(req)) return new Response(null, { status: 401 });
  const admin = createAdminClient();
  if (!admin) return new Response(null, { status: 500 });
  const agora = new Date();
  const r = { pagamentos: 0, devolvidos: 0, anual: 0, vencidos: 0, projetos: 0, clipes: 0 };

  // 0) Pagamentos que ficaram na fila (novas tentativas)
  r.pagamentos = await processarFila(admin, 15_000);

  // 1) Anual: créditos do mês
  const { data: anuais } = await admin
    .from("studio_assinaturas")
    .select("user_id,plano,proxima_recarga,current_period_end")
    .eq("ciclo", "anual")
    .eq("status", "active")
    .lte("proxima_recarga", agora.toISOString())
    .gt("current_period_end", agora.toISOString())
    .limit(500);
  for (const a of anuais ?? []) {
    const p = planoStudio(a.plano);
    if (!p || !a.proxima_recarga) continue;
    const mes = String(a.proxima_recarga).slice(0, 7);
    if (await recarregar(admin, "studio", a.user_id, a.proxima_recarga, p.creditos, `anual:${a.user_id}:${mes}`)) r.anual++;
  }

  // 1b) Planos do chat no anual (Pro e Business): créditos do Studio inclusos, um mês por vez.
  const { data: chats } = await admin
    .from("subscriptions")
    .select("user_id,plan,proxima_recarga,current_period_end")
    .in("plan", ["pro", "business"])
    .eq("status", "active")
    .lte("proxima_recarga", agora.toISOString())
    .gt("current_period_end", agora.toISOString())
    .limit(500);
  for (const a of chats ?? []) {
    if (!isPlanoPago(a.plan) || !a.proxima_recarga) continue;
    let lugares = 1;
    if (a.plan === "business") {
      const { data: eq } = await admin.from("equipes").select("assentos").eq("dono", a.user_id).maybeSingle();
      lugares = Math.max(1, Number(eq?.assentos) || 1);
    }
    const mes = String(a.proxima_recarga).slice(0, 7);
    if (await recarregar(admin, "chat", a.user_id, a.proxima_recarga, CREDITOS_PLANO[a.plan] * lugares, `anual-chat:${a.user_id}:${mes}`)) r.anual++;
  }

  // 2) Vencimento: o que sobrou de cada entrega de plano com mais de 60 dias.
  //    Conta como se os créditos mais antigos fossem gastos primeiro; pacote, teste e indicação nunca vencem.
  const { data: vencendo } = await admin
    .from("studio_creditos")
    .select("id,user_id,delta,created_at")
    .eq("motivo", "plano")
    .eq("vencimento_feito", false)
    .lte("expira_em", agora.toISOString())
    .order("created_at")
    .limit(500);
  //    A conta e o débito "vencido" rodam no banco (vencer_creditos_studio), com a mesma trava da conta que o débito de
  //    vídeo usa: um vídeo gerado no mesmo instante não deixa o saldo negativo nem vence crédito já gasto.
  for (const g of vencendo ?? []) {
    const { data: sobra, error } = await admin.rpc("vencer_creditos_studio", { p_id: g.id });
    if (error) {
      log.error("rotina_vencimento_falhou", { id: g.id, message: error.message });
      continue;
    }
    if (Number(sobra) > 0) r.vencidos += Number(sobra);
  }

  const { data: devolvidos, error: erroDevolver } = await admin.rpc("devolver_debitos_sem_entrega");
  if (erroDevolver) log.error("rotina_devolucao_falhou", { message: erroDevolver.message });
  r.devolvidos = Number(devolvidos) || 0;

  // 3) Parados
  const antes = new Date(agora.getTime() - 3 * 60_000).toISOString();
  // Envio que não chegou ao fal (o servidor caiu entre gravar e enviar): sem status_url há 15 min, vira erro e devolve os créditos.
  const { data: semEnvio } = await admin.from("studio_videos").select(CAMPOS_VIDEO).in("status", ["fila", "gerando"]).is("status_url", null).lt("updated_at", new Date(agora.getTime() - 15 * 60_000).toISOString()).limit(80);
  for (const v of (semEnvio ?? []) as VideoLinha[]) await falhou(admin, v, "envio").catch(() => {});
  await admin.from("studio_projetos").update({ etapa: "final" }).eq("etapa", "guardando").lt("updated_at", new Date(agora.getTime() - 10 * 60_000).toISOString());
  const { data: projetos } = await admin.from("studio_projetos").select(CAMPOS_PROJETO).in("status", ["gerando", "montando"]).lt("updated_at", antes).limit(40);
  for (const p of (projetos ?? []) as Projeto[]) {
    await avancarProjeto(admin, p).catch((err) => log.warn("rotina_projeto_falhou", { projeto: p.id, err }));
    r.projetos++;
  }
  const { data: clipes } = await admin.from("studio_videos").select(CAMPOS_VIDEO).in("status", ["fila", "gerando"]).is("projeto_id", null).lt("created_at", antes).limit(80);
  for (const v of (clipes ?? []) as VideoLinha[]) {
    await atualizarVideo(admin, v).catch(() => {});
    r.clipes++;
  }

  log.info("studio_rotina", r);
  // 4) Registros de acesso: guardar 6 meses e depois apagar
  const seisMeses = new Date(agora);
  seisMeses.setMonth(seisMeses.getMonth() - 6);
  const { error: erroRegistros } = await admin.from("registros_acesso").delete().lt("em", seisMeses.toISOString());
  if (erroRegistros) log.error("rotina_registros_falhou", { message: erroRegistros.message });
  const trintaDias = new Date(agora.getTime() - 30 * 86_400_000).toISOString().slice(0, 10);
  const { error: erroVisitantes } = await admin.from("uso_visitantes").delete().lt("dia", trintaDias);
  if (erroVisitantes) log.error("rotina_visitantes_falhou", { message: erroVisitantes.message });

  return Response.json(r);
}
