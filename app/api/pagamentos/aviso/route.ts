import { jsonComLimite } from "@/lib/security";
import { createAdminClient } from "@/lib/supabase/admin";
import {
  avisoAutentico,
  buscarAssinatura,
  buscarCobrancaAssinatura,
  buscarPagamento,
  cancelarAssinatura,
  lerReferencia,
  type AssinaturaMp,
  type PagamentoMp,
  type Referencia,
} from "@/lib/mercadopago";
import { CREDITOS_PLANO, PACOTE, valorCobrado, type PlanoPago } from "@/lib/precos";
import { log } from "@/lib/log";
import { COMBO_STUDIO, CREDITOS_INDICACAO, PACOTE_STUDIO, planoStudio, precoStudio } from "@/lib/studio";
import { concederCreditos } from "@/lib/studio-servidor";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type Admin = NonNullable<ReturnType<typeof createAdminClient>>;

/** Estados que desfazem o que um pagamento aprovado concedeu. "cancelled" só conta se ele chegou a ser aprovado aqui. */
const ESTORNOS = ["refunded", "charged_back", "cancelled"];

/** Erro do banco vira exceção: o aviso responde 500 e o MP manda de novo (tudo aqui pode rodar de novo sem dobrar). */
function ok<T extends { error: unknown }>(r: T): T {
  if (r.error) throw r.error;
  return r;
}

/**
 * Aviso automático (webhook) do Mercado Pago. Configure no painel do MP:
 *   URL: https://SEU-DOMINIO/api/pagamentos/aviso   Eventos: Pagamentos e Planos e assinaturas
 *   (payment, subscription_preapproval e subscription_authorized_payment).
 * Segurança: confere a assinatura do aviso e SEMPRE relê o pagamento/assinatura na API do MP antes de mudar o plano.
 * Respostas: 200 quando processou ou quando o aviso não interessa; 401 com assinatura inválida;
 * 500 quando o processamento falhou ou o pagamento ainda não aparece na API (o MP tenta de novo; pagamentos já
 * processados ficam em pagamentos_mp e são pulados).
 */
export async function POST(req: Request) {
  const url = new URL(req.url);
  const lido = await jsonComLimite(req, 64_000);
  if (lido.grande) return new Response(null, { status: 413 });
  const body = (lido.dados ?? {}) as { type?: string; data?: { id?: string | number } };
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
    if (tipo === "payment") await tratarPagamento(admin, await buscarPagamento(dataId));
    else if (tipo === "subscription_preapproval" || tipo === "preapproval") await tratarAssinatura(admin, await buscarAssinatura(dataId));
    else if (tipo === "subscription_authorized_payment") await tratarCobranca(admin, dataId);
  } catch (err) {
    const n404 = (err as Error)?.message === "mercadopago_404";
    // Pagamento que a API ainda não devolve (o aviso pode chegar antes de o pagamento aparecer na leitura):
    // 500 para o MP tentar de novo por um tempo, em vez de perder um pagamento aprovado.
    if (n404 && tipo === "payment") {
      log.warn("aviso_mp_pagamento_404", { id: dataId });
      return new Response(null, { status: 500 });
    }
    // Outro id que o MP não conhece (ex.: aviso de teste do painel) ou conta já excluída: não adianta repetir.
    if (n404 || (err as { code?: string })?.code === "23503") {
      log.warn("aviso_mp_ignorado", { tipo, id: dataId, motivo: (err as Error)?.message ?? (err as { code?: string }).code });
      return new Response(null, { status: 200 });
    }
    log.error("aviso_mp_falhou", { err, tipo });
    return new Response(null, { status: 500 });
  }
  return new Response(null, { status: 200 });
}

// ---------------------------------------------------------------- Pagamentos

/**
 * Pagamento relido na API do MP. Aprovado: concede (plano, créditos, pacote). Estornado, contestado (chargeback)
 * ou cancelado depois de aprovado: desfaz o que ele concedeu. `refReserva` é a referência da assinatura,
 * para a cobrança recorrente que chegar sem external_reference.
 */
async function tratarPagamento(admin: Admin, p: PagamentoMp, refReserva?: string) {
  const ref = lerReferencia(p.external_reference) ?? lerReferencia(refReserva);
  if (!ref) return;
  const id = String(p.id);
  const estorno = ESTORNOS.includes(p.status);
  if (p.status !== "approved" && !estorno) return; // pendente, recusado, em disputa: nada muda

  // Aviso repetido (mesmo pagamento, mesmo status): já foi feito.
  const { data: visto } = ok(await admin.from("pagamentos_mp").select("payment_id").eq("payment_id", id).eq("status", p.status).maybeSingle());
  if (visto) return;

  let premiou = false;
  if (estorno) {
    const { data: aprovado } = ok(await admin.from("pagamentos_mp").select("premiou_indicacao").eq("payment_id", id).eq("status", "approved").maybeSingle());
    if (p.status === "cancelled" && !aprovado) return; // Pix vencido também vira "cancelled": nada foi concedido
    await desfazerPagamento(admin, ref, p, Boolean(aprovado?.premiou_indicacao));
  } else {
    const r = await aplicarPagamento(admin, ref, p, p.operation_type === "recurring_payment" || refReserva !== undefined);
    if (!r) return; // valor divergente: nada concedido
    premiou = r.premiou;
  }
  ok(
    await admin
      .from("pagamentos_mp")
      .upsert(
        { payment_id: id, status: p.status, user_id: ref.userId, produto: ref.produto, payer_id: p.payer?.id ? String(p.payer.id) : null, premiou_indicacao: premiou },
        { onConflict: "payment_id,status", ignoreDuplicates: true },
      ),
  );
}

/**
 * Concede o que o pagamento aprovado comprou. Devolve null se o valor não confere (nada é concedido).
 * `cartao`: cobrança de uma assinatura no cartão (o vencimento segue a próxima cobrança, não soma ao atual).
 */
async function aplicarPagamento(admin: Admin, ref: Referencia, p: PagamentoMp, cartao: boolean): Promise<{ premiou: boolean } | null> {
  const pago = Math.round(p.transaction_amount * 100);
  const id = String(p.id);
  // O vencimento conta da aprovação (date_approved), não da hora em que o aviso chegou, ou do vencimento atual quando
  // renova o mesmo plano antes do fim (periodoPago, abaixo). Repetir o aviso dá o mesmo resultado.
  const aprovado = dataValida(p.date_approved) ?? new Date();
  const agora = new Date().toISOString();

  // Aura Studio: cada pagamento aprovado soma créditos (ref "mp:<id>" impede somar duas vezes).
  if (ref.produto === "studio" || ref.produto === "studio-pacote" || ref.produto === "combo") {
    const combo = ref.produto === "combo";
    const ps = ref.produto === "studio" ? planoStudio(ref.plano) : combo ? planoStudio(COMBO_STUDIO.studio) : null;
    const ciclo = ref.produto === "studio" ? ref.ciclo : "mensal";
    const preco = combo ? COMBO_STUDIO.centavos : ps ? precoStudio(ps, ciclo) : PACOTE_STUDIO.centavos;
    if (pago < preco) {
      log.security("aviso_mp_valor_divergente", { pagamento: p.id });
      return null;
    }
    await concederCreditos(admin, ref.userId, ps ? ps.creditos : PACOTE_STUDIO.creditos, ps ? "plano" : "pacote", `mp:${id}`, pago);
    if (ps) {
      const { data: atual } = ok(
        await admin.from("studio_assinaturas").select("plano, status, ciclo, current_period_end, proxima_recarga, ultimo_pagamento_id, provider_subscription_id").eq("user_id", ref.userId).maybeSingle(),
      );
      const periodo = periodoPago(atual, atual?.plano === ps.id, id, aprovado, ciclo === "anual" ? 12 : 1, cartao);
      if (periodo === "manter") log.info("studio_plano_mantido", { user: ref.userId, pagamento: p.id, plano: atual?.plano });
      else if (periodo) {
        // Anual em curso do mesmo plano: continua anual e as recargas mensais seguem até o novo vencimento. Somando a ele,
        // vão uma casa adiante (os créditos deste pagamento, concedidos acima, ocupam a próxima recarga); cobrança do cartão
        // por cima de um anual não mexe nas recargas. Senão, anual novo começa a recarregar um mês depois do início pago.
        const fimAtual = dataValida(atual?.current_period_end);
        const anualEmCurso = atual?.ciclo === "anual" && atual.plano === ps.id && atual.status === "active" && !!fimAtual && fimAtual > aprovado;
        const recargaAtual = dataValida(atual?.proxima_recarga);
        const cicloFinal = anualEmCurso ? "anual" : ciclo;
        const proxima = anualEmCurso
          ? periodo.estende
            ? somaMeses(recargaAtual ?? periodo.inicio, 1)
            : recargaAtual
          : cicloFinal === "anual"
            ? somaMeses(periodo.inicio, 1)
            : null;
        ok(
          await admin.from("studio_assinaturas").upsert(
            {
              user_id: ref.userId,
              plano: ps.id,
              status: "active",
              ciclo: cicloFinal,
              combo,
              current_period_end: periodo.fim.toISOString(),
              proxima_recarga: proxima ? proxima.toISOString() : null,
              ultimo_pagamento_id: id,
              updated_at: agora,
            },
            { onConflict: "user_id" },
          ),
        );
      }
    }
    if (combo) {
      // O combinado também ativa o plano Pro do chat por 1 mês (somado ao Pro que ainda vale; um plano que vale mais tempo fica).
      const { data: sub } = ok(
        await admin.from("subscriptions").select("plan, status, current_period_end, ultimo_pagamento_id, provider_subscription_id").eq("user_id", ref.userId).maybeSingle(),
      );
      const periodo = periodoPago(sub, sub?.plan === COMBO_STUDIO.chat, id, aprovado, 1, cartao);
      if (periodo === "manter") log.info("plano_mantido", { user: ref.userId, pagamento: p.id, plano: sub?.plan });
      else if (periodo) {
        ok(
          await admin
            .from("subscriptions")
            .update({ plan: COMBO_STUDIO.chat, status: "active", provider: "mercadopago", current_period_end: periodo.fim.toISOString(), ultimo_pagamento_id: id, updated_at: agora })
            .eq("user_id", ref.userId),
        );
      }
    }
    const premiou = await premiarIndicacao(admin, ref.userId, p);
    log.info("studio_creditos_pagos", { user: ref.userId, produto: ref.produto, ciclo, pagamento: p.id });
    return { premiou };
  }

  // Pacote de mensagens extras: soma ao teto do mês da aprovação. payment_id único impede crédito em dobro.
  if (ref.produto === "pacote") {
    if (pago < PACOTE.centavos) {
      log.security("aviso_mp_valor_divergente", { pagamento: p.id });
      return null;
    }
    const mes = `${aprovado.toISOString().slice(0, 7)}-01`;
    const { error } = await admin.from("pacotes_extras").insert({ user_id: ref.userId, payment_id: id, usd: PACOTE.usd, mes });
    if (error && error.code !== "23505") throw error; // 23505 = já creditado
    log.info("pacote_extra_creditado", { user: ref.userId, pagamento: p.id });
    return { premiou: false };
  }

  // Plano do chat. Confere o valor: um pagamento menor que o preço do plano não ativa nada.
  if (pago < valorCobrado(ref.plano, ref.ciclo, ref.assentos)) {
    log.security("aviso_mp_valor_divergente", { pagamento: p.id });
    return null;
  }
  const { data: sub } = ok(
    await admin.from("subscriptions").select("plan, status, current_period_end, ultimo_pagamento_id, provider_subscription_id").eq("user_id", ref.userId).maybeSingle(),
  );
  // Business com outro número de lugares conta como outro plano: somar ao vencimento daria os lugares novos ao período inteiro.
  let mesmoPlano = sub?.plan === ref.plano;
  if (mesmoPlano && ref.plano === "business") {
    const { data: eq } = ok(await admin.from("equipes").select("assentos").eq("dono", ref.userId).maybeSingle());
    mesmoPlano = eq?.assentos === ref.assentos;
  }
  const periodo = periodoPago(sub, mesmoPlano, id, aprovado, ref.ciclo === "anual" ? 12 : 1, cartao);
  if (periodo === "manter") {
    // Plano que vale até mais longe fica; o pagamento não muda a conta (pode ser devolvido pelo suporte).
    log.warn("plano_mantido", { user: ref.userId, pagamento: p.id, plano: sub?.plan, comprado: ref.plano });
    return { premiou: false };
  }
  if (periodo) {
    ok(
      await admin
        .from("subscriptions")
        .update({
          plan: ref.plano,
          status: "active",
          provider: "mercadopago",
          provider_customer_id: p.payer?.id ? String(p.payer.id) : null,
          current_period_end: periodo.fim.toISOString(),
          ultimo_pagamento_id: id,
          updated_at: agora,
        })
        .eq("user_id", ref.userId),
    );
  }
  if (ref.plano === "business") await garantirEquipe(admin, ref.userId, ref.assentos);
  // Créditos do Studio inclusos no plano (1 mês). A ref "mp:<id>" impede somar duas vezes e faz o estorno devolvê-los.
  const lugares = ref.plano === "business" ? Math.max(1, ref.assentos) : 1;
  await concederCreditos(admin, ref.userId, CREDITOS_PLANO[ref.plano] * lugares, "plano", `mp:${id}`, pago);
  if (periodo) {
    // Anual: os próximos meses de créditos entram pela rotina diária, a partir de um mês depois do início pago.
    // Se este pagamento só estendeu um anual em curso, a recarga marcada vai uma casa adiante (os créditos dados agora
    // ocupam a próxima recarga), como no Studio.
    const { data: atual } = ok(await admin.from("subscriptions").select("proxima_recarga").eq("user_id", ref.userId).maybeSingle());
    const marcada = dataValida(atual?.proxima_recarga);
    const proxima = ref.ciclo === "anual" ? (periodo.estende && marcada ? somaMeses(marcada, 1) : somaMeses(periodo.inicio, 1)) : null;
    ok(await admin.from("subscriptions").update({ proxima_recarga: proxima ? proxima.toISOString() : null }).eq("user_id", ref.userId));
  }
  log.info("plano_ativado", { user: ref.userId, plano: ref.plano, ciclo: ref.ciclo, assentos: ref.assentos, pagamento: p.id });
  return { premiou: false };
}

/**
 * Estorno (refunded), chargeback (charged_back) ou cancelamento depois de aprovado: desfaz o que o pagamento deu.
 * Tudo com ref única ou condição no banco, então repetir não desconta duas vezes.
 */
async function desfazerPagamento(admin: Admin, ref: Referencia, p: PagamentoMp, premiouIndicacao: boolean) {
  const id = String(p.id);
  const agora = new Date().toISOString();

  // 1) Créditos do Studio: debita exatamente o que este pagamento deu (o saldo pode ficar negativo).
  const { data: credito } = ok(await admin.from("studio_creditos").select("delta, valor_centavos").eq("ref", `mp:${id}`).maybeSingle());
  if (credito && credito.delta > 0) await debitarCreditos(admin, ref.userId, credito.delta, `estorno:mp:${id}`, credito.valor_centavos ? -credito.valor_centavos : null);

  // 2) Bônus de indicação pago por este pagamento: sai dos dois lados.
  if (premiouIndicacao) {
    const { data: bonus } = ok(
      await admin.from("studio_creditos").select("user_id, delta, ref").in("ref", [`indicacao:${ref.userId}:indicado`, `indicacao:${ref.userId}:quem-indicou`]),
    );
    for (const b of bonus ?? []) {
      if (b.delta > 0) await debitarCreditos(admin, b.user_id, b.delta, `estorno:mp:${id}:${String(b.ref).split(":").pop()}`);
    }
  }

  // 3) Plano do chat, combinado e assinatura do Studio: só voltam se foi este pagamento que os ativou.
  const { data: chat } = ok(
    await admin.from("subscriptions").update({ plan: "free", status: p.status, updated_at: agora }).eq("user_id", ref.userId).eq("ultimo_pagamento_id", id).select("provider_subscription_id"),
  );
  const { data: studio } = ok(
    await admin.from("studio_assinaturas").update({ status: p.status, updated_at: agora }).eq("user_id", ref.userId).eq("ultimo_pagamento_id", id).select("provider_subscription_id"),
  );

  // 4) Pacote de mensagens extras comprado com este pagamento.
  ok(await admin.from("pacotes_extras").delete().eq("payment_id", id));

  // 5) Chargeback: cancela no MP a assinatura no cartão ligada ao que foi derrubado, para não cobrar o cartão de novo.
  if (p.status === "charged_back") {
    const ids = new Set([...(chat ?? []), ...(studio ?? [])].map((r) => r.provider_subscription_id as string | null).filter((x): x is string => !!x));
    for (const sid of ids) await cancelarAssinatura(sid);
  }
  log.security("pagamento_desfeito", { user: ref.userId, produto: ref.produto, pagamento: p.id, status: p.status, plano: (chat ?? []).length > 0, studio: (studio ?? []).length > 0 });
}

/** Débito de créditos do Studio com ref única (o mesmo estorno não debita duas vezes). */
async function debitarCreditos(admin: Admin, userId: string, qtd: number, refDebito: string, valorCentavos: number | null = null) {
  const { error } = await admin.from("studio_creditos").insert({ user_id: userId, delta: -qtd, motivo: "ajuste", ref: refDebito, valor_centavos: valorCentavos });
  if (error && error.code !== "23505") throw error;
}

// ---------------------------------------------------------------- Assinaturas no cartão (preapproval)

/** Cobrança recorrente: processa o pagamento gerado (créditos, vencimento) e relê a assinatura. */
async function tratarCobranca(admin: Admin, id: string) {
  const c = await buscarCobrancaAssinatura(id);
  const a = c.preapproval_id ? await buscarAssinatura(c.preapproval_id) : null;
  if (c.payment?.id) await tratarPagamento(admin, await buscarPagamento(String(c.payment.id)), c.external_reference ?? a?.external_reference);
  if (a) await tratarAssinatura(admin, a);
}

/**
 * Assinatura no cartão. authorized: ativa e vale até a próxima cobrança (next_payment_date; cada cobrança nova
 * empurra a data). pending: ignorada (a pessoa ainda não pôs o cartão). paused/cancelled: derruba só se for a
 * assinatura que está na conta (outro pagamento válido não é desfeito por uma assinatura velha ou abandonada).
 */
async function tratarAssinatura(admin: Admin, a: AssinaturaMp) {
  const ref = lerReferencia(a.external_reference);
  if (!ref || (ref.produto !== "plano" && ref.produto !== "studio" && ref.produto !== "combo")) return;
  const agora = new Date().toISOString();
  ok(await admin.from("assinaturas_mp").upsert({ preapproval_id: a.id, user_id: ref.userId, produto: ref.produto, status: a.status, updated_at: agora }, { onConflict: "preapproval_id" }));
  if (a.status === "pending") return;
  const ativa = a.status === "authorized";
  const proxima = dataValida(a.next_payment_date);

  if (ref.produto === "studio" || ref.produto === "combo") {
    // Assinatura do Studio (ou do combinado): os créditos entram a cada pagamento aprovado (acima).
    const combo = ref.produto === "combo";
    const plano = combo ? COMBO_STUDIO.studio : ref.plano;
    const { data: atual } = ok(await admin.from("studio_assinaturas").select("provider_subscription_id, current_period_end").eq("user_id", ref.userId).maybeSingle());
    if (ativa) {
      await cancelarAntiga(ref.userId, atual?.provider_subscription_id, a.id);
      ok(
        await admin
          .from("studio_assinaturas")
          .upsert(
            { user_id: ref.userId, plano, combo, ciclo: "mensal", status: "active", provider_subscription_id: a.id, current_period_end: vencimento(atual?.current_period_end, proxima), updated_at: agora },
            { onConflict: "user_id" },
          ),
      );
    } else if (atual?.provider_subscription_id === a.id) {
      ok(await admin.from("studio_assinaturas").update({ status: a.status, updated_at: agora }).eq("user_id", ref.userId));
    } else {
      log.info("studio_assinatura_ignorada", { user: ref.userId, assinatura: a.id, status: a.status });
    }
    if (combo) await atualizarChat(admin, ref.userId, COMBO_STUDIO.chat, a, ativa, proxima);
    log.info("studio_assinatura_atualizada", { user: ref.userId, status: a.status });
    return;
  }

  await atualizarChat(admin, ref.userId, ref.plano, a, ativa, proxima);
  if (ativa && ref.plano === "business") await garantirEquipe(admin, ref.userId, ref.assentos);
  log.info("assinatura_atualizada", { user: ref.userId, status: a.status });
}

/**
 * Uma assinatura nova do mesmo produto foi autorizada (ex.: duas abas de checkout, autorizadas uma depois da outra):
 * a antiga é cancelada no Mercado Pago, senão o cartão seria cobrado duas vezes por mês. Falha aqui não derruba o
 * aviso (a nova já vale); fica o alerta no log para o suporte cancelar à mão.
 */
async function cancelarAntiga(userId: string, antiga: string | null | undefined, nova: string) {
  if (!antiga || antiga === nova) return;
  try {
    await cancelarAssinatura(antiga);
    log.info("assinatura_antiga_cancelada", { user: userId, antiga, nova });
  } catch (err) {
    log.alert("assinatura_antiga_nao_cancelada", { user: userId, antiga, nova, err });
  }
}

/** Plano do chat a partir de uma assinatura no cartão (mesma regra do Studio acima). */
async function atualizarChat(admin: Admin, userId: string, plano: PlanoPago, a: AssinaturaMp, ativa: boolean, proxima: Date | null) {
  const agora = new Date().toISOString();
  const { data: sub } = ok(await admin.from("subscriptions").select("provider_subscription_id, current_period_end").eq("user_id", userId).maybeSingle());
  if (ativa) {
    await cancelarAntiga(userId, sub?.provider_subscription_id, a.id);
    ok(
      await admin
        .from("subscriptions")
        .update({ plan: plano, status: "active", provider: "mercadopago", provider_subscription_id: a.id, current_period_end: vencimento(sub?.current_period_end, proxima), updated_at: agora })
        .eq("user_id", userId),
    );
  } else if (sub?.provider_subscription_id === a.id) {
    ok(await admin.from("subscriptions").update({ plan: "free", status: a.status, updated_at: agora }).eq("user_id", userId));
  } else {
    log.info("assinatura_ignorada", { user: userId, assinatura: a.id, status: a.status });
  }
}

/**
 * Vencimento de uma assinatura autorizada: a próxima cobrança. Se já havia um vencimento mais longe (ex.: Pix anual), fica o maior.
 * Sem a data no MP: fica o vencimento que já havia; sem nenhum, vazio, e a assinatura vale enquanto estiver autorizada
 * (assinaturaVale, lib/plans.ts).
 */
function vencimento(atual: string | null | undefined, proxima: Date | null): string | null {
  const a = dataValida(atual);
  if (!proxima) return a ? a.toISOString() : null; // sem a data no MP, o vencimento que já existia fica
  return a && a > proxima ? a.toISOString() : proxima.toISOString();
}

type LinhaPlano = {
  status?: string | null;
  current_period_end?: string | null;
  ultimo_pagamento_id?: string | null;
  provider_subscription_id?: string | null;
} | null;

/**
 * Período comprado por um pagamento único (Pix/cartão à vista) de `meses` meses, sem perder o que já foi pago
 * (mesma ideia do vencimento() do cartão: nunca encurta):
 *  - mesmo plano ainda valendo na aprovação: soma a partir do vencimento atual (renovar antes do fim não perde dias).
 *    Cobrança de assinatura no cartão (ou linha com assinatura no cartão ativa) não soma: o vencimento é a próxima
 *    cobrança, e somar daria um mês a mais a cada cobrança; fica o maior entre o atual e aprovação + meses;
 *  - outro plano: começa na aprovação; se o atual vale até mais longe, devolve "manter" e a linha fica como está
 *    (sem proporcional: estender o plano novo até o fim do atual daria meses de um plano mais caro de graça).
 * Devolve null quando este pagamento já está na linha (aviso repetido depois de uma falha no meio: não soma duas vezes).
 */
function periodoPago(
  atual: LinhaPlano,
  mesmoPlano: boolean,
  id: string,
  aprovado: Date,
  meses: number,
  cartao: boolean,
): { inicio: Date; fim: Date; estende: boolean } | "manter" | null {
  if (atual?.ultimo_pagamento_id === id) return null;
  const fimAtual = atual?.status === "active" ? dataValida(atual.current_period_end) : null;
  const vigente = fimAtual && fimAtual > aprovado ? fimAtual : null;
  const fim = somaMeses(aprovado, meses);
  if (vigente && mesmoPlano) {
    if (cartao || atual?.provider_subscription_id) return { inicio: aprovado, fim: vigente > fim ? vigente : fim, estende: false };
    return { inicio: vigente, fim: somaMeses(vigente, meses), estende: true };
  }
  if (vigente && vigente > fim) return "manter";
  return { inicio: aprovado, fim, estende: false };
}

function dataValida(v: string | null | undefined): Date | null {
  if (!v) return null;
  const d = new Date(v);
  return Number.isNaN(d.getTime()) ? null : d;
}

function somaMeses(d: Date, meses: number): Date {
  const r = new Date(d);
  r.setMonth(r.getMonth() + meses);
  return r;
}

// ---------------------------------------------------------------- Equipe e indicação

/** Business: cria a equipe do gestor (ou atualiza os lugares) e coloca o próprio gestor como membro ativo. */
async function garantirEquipe(admin: Admin, dono: string, assentos: number) {
  const { data: eq } = ok(await admin.from("equipes").upsert({ dono, assentos }, { onConflict: "dono" }).select("id").single());
  if (!eq) return;
  const { data: u } = await admin.auth.admin.getUserById(dono);
  const email = (u?.user?.email ?? "").toLowerCase();
  if (email)
    ok(
      await admin
        .from("equipe_membros")
        .upsert({ equipe_id: eq.id, user_id: dono, email, papel: "gestor", status: "ativo" }, { onConflict: "equipe_id,email" }),
    );
}

/**
 * Indique e ganhe: no primeiro pagamento do Studio de quem foi indicado, os dois ganham créditos (uma vez só).
 * Autoindicação não ganha: mesma conta, mesmo e-mail (inclusive com +apelido ou pontos no Gmail) ou mesmo pagador no MP
 * que quem indicou. Devolve true se pagou o bônus.
 */
async function premiarIndicacao(admin: Admin, userId: string, p: PagamentoMp): Promise<boolean> {
  const { data: perfil } = ok(await admin.from("studio_perfil").select("indicado_por").eq("user_id", userId).eq("indicacao_paga", false).not("indicado_por", "is", null).maybeSingle());
  if (!perfil?.indicado_por) return false;
  const autoindicacao = await mesmaPessoa(admin, userId, perfil.indicado_por, p);
  // Marca como usada (uma vez só, também na autoindicação). O filtro em indicacao_paga impede pagar duas vezes em avisos simultâneos.
  const { data: marcou } = ok(await admin.from("studio_perfil").update({ indicacao_paga: true }).eq("user_id", userId).eq("indicacao_paga", false).select("user_id").maybeSingle());
  if (!marcou) return false;
  if (autoindicacao) {
    log.security("studio_indicacao_recusada", { indicado: userId, motivo: "autoindicacao" });
    return false;
  }
  await concederCreditos(admin, userId, CREDITOS_INDICACAO, "indicacao", `indicacao:${userId}:indicado`);
  await concederCreditos(admin, perfil.indicado_por, CREDITOS_INDICACAO, "indicacao", `indicacao:${userId}:quem-indicou`);
  log.info("studio_indicacao_premiada", { indicado: userId });
  return true;
}

/** A conta nova e quem indicou são a mesma pessoa? Compara contas, e-mails e o pagador no Mercado Pago. */
async function mesmaPessoa(admin: Admin, indicado: string, quemIndicou: string, p: PagamentoMp): Promise<boolean> {
  if (indicado === quemIndicou) return true;
  const [ra, rb] = await Promise.all([admin.auth.admin.getUserById(indicado), admin.auth.admin.getUserById(quemIndicou)]);
  if (ra.error || rb.error) throw ra.error ?? rb.error;
  const emailQuem = normalizarEmail(rb.data.user?.email);
  if (emailQuem && (emailQuem === normalizarEmail(ra.data.user?.email) || emailQuem === normalizarEmail(p.payer?.email))) return true;
  const pagador = p.payer?.id ? String(p.payer.id) : null;
  if (pagador) {
    const { data: sub } = ok(await admin.from("subscriptions").select("provider_customer_id").eq("user_id", quemIndicou).maybeSingle());
    if (sub?.provider_customer_id === pagador) return true;
    const { count } = ok(await admin.from("pagamentos_mp").select("payment_id", { count: "exact", head: true }).eq("user_id", quemIndicou).eq("payer_id", pagador));
    if (count) return true;
  }
  return false;
}

/** E-mail comparável: minúsculas, sem "+apelido" e, no Gmail, sem pontos (todos chegam na mesma caixa). */
function normalizarEmail(e: string | null | undefined): string | null {
  const [local, dominio] = (e ?? "").trim().toLowerCase().split("@");
  if (!local || !dominio) return null;
  const base = local.split("+")[0];
  if (dominio === "gmail.com" || dominio === "googlemail.com") return `${base.replace(/\./g, "")}@gmail.com`;
  return `${base}@${dominio}`;
}
