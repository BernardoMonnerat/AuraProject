import { after } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { planoDaConta } from "@/lib/plano-conta";
import { routeTask } from "@/lib/router";
import { MODELS, modelForTier, type AuraModel } from "@/lib/models";
import { completar } from "@/lib/ia-simples";
import { assinaturaValida, chaveTentativa, CODIGO_VALIDADE_MS, enviarTexto, lerCodigoVinculo, paraWhatsapp, whatsappConfigurado } from "@/lib/whatsapp";
import { siteUrl } from "@/lib/seo";
import { hit } from "@/lib/ratelimit";
import { log } from "@/lib/log";
import { gratisNoTeto, somarCustoGratis } from "@/lib/visitante";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

/**
 * Aviso automático (webhook) do WhatsApp Cloud API.
 * Painel da Meta → WhatsApp → Configuração: URL https://SEU-DOMINIO/api/whatsapp, token de verificação = WHATSAPP_VERIFY_TOKEN,
 * assinar o campo "messages". Responde 200 na hora e processa depois (after), como a Meta pede.
 */
export async function GET(req: Request) {
  const u = new URL(req.url);
  const ok = u.searchParams.get("hub.mode") === "subscribe" && u.searchParams.get("hub.verify_token") === process.env.WHATSAPP_VERIFY_TOKEN && !!process.env.WHATSAPP_VERIFY_TOKEN;
  return ok ? new Response(u.searchParams.get("hub.challenge") ?? "", { status: 200 }) : new Response("forbidden", { status: 403 });
}

type MsgWa = { from: string; id: string; type: string; text?: { body?: string } };
type Admin = NonNullable<ReturnType<typeof createAdminClient>>;

/**
 * Tentativas erradas de código, contadas no banco (whatsapp_tentativas) na janela de validade do código.
 * Por número de origem: passou do limite, aquele número espera. O código tem 8 caracteres (~8e11 combinações), então o
 * limite por número basta; o total só gera alerta no log (pausar ou invalidar para todos deixaria qualquer um derrubar
 * a ligação dos outros mandando códigos errados).
 */
const MAX_ERROS_NUMERO = 5;
const MAX_ERROS_TOTAL = 100;
const vistos = new Set<string>(); // a Meta pode repetir o mesmo aviso

export async function POST(req: Request) {
  if (!whatsappConfigurado()) return new Response(null, { status: 200 });
  const corpo = await req.text();
  if (corpo.length > 200_000 || !assinaturaValida(corpo, req.headers.get("x-hub-signature-256"))) {
    log.security("whatsapp_assinatura_invalida", {});
    return new Response(null, { status: 401 });
  }
  let j: { entry?: { changes?: { value?: { messages?: MsgWa[] } }[] }[] };
  try {
    j = JSON.parse(corpo);
  } catch {
    return new Response(null, { status: 200 });
  }
  const msgs = (j.entry ?? []).flatMap((e) => e.changes ?? []).flatMap((c) => c.value?.messages ?? []);
  for (const m of msgs) {
    if (!m?.id || vistos.has(m.id)) continue;
    vistos.add(m.id);
    if (vistos.size > 5_000) vistos.clear();
    after(() => atender(m).catch((err) => log.error("whatsapp_falhou", { err })));
  }
  return new Response(null, { status: 200 });
}

async function atender(m: MsgWa) {
  const admin = createAdminClient();
  const de = String(m.from ?? "").replace(/\D/g, "");
  if (!admin || !de) return;
  if (!hit(`wa:${de}`, 6, 60_000).ok) return; // rajada: ignora em silêncio

  if (m.type !== "text" || !m.text?.body?.trim()) {
    await enviarTexto(de, "Por enquanto a Aura no WhatsApp entende só mensagens de texto. Para arquivos, use o app: " + siteUrl() + "/app");
    return;
  }
  const texto = m.text.body.trim().slice(0, 4_000);

  // 1) Vincular: "AURA K7PX3QMA" (aceita "K7PX-3QMA"; o formato antigo, de 6 dígitos, também cai aqui e conta como erro).
  //    O código sempre tem número, então "Aura obrigado" segue para a conversa normal.
  const pedido = texto.match(/^aura\s*[:\-]?\s*([a-z0-9]{4}-?[a-z0-9]{4}|\d{6})$/i)?.[1];
  if (pedido && /\d/.test(pedido)) {
    await vincular(admin, de, pedido);
    return;
  }

  // 2) Quem é?
  const { data: vinc } = await admin.from("whatsapp_vinculos").select("user_id, chat_id").eq("telefone", de).maybeSingle();
  if (!vinc) {
    await enviarTexto(de, `Oi! Eu sou a Aura. Para conversar comigo aqui, ligue este número à sua conta (grátis): entre em ${siteUrl()}/app/settings, toque em "Ligar WhatsApp" e me mande o código.`);
    return;
  }
  const userId = vinc.user_id as string;

  // 3) Limites do plano (os mesmos do app)
  const conta = await planoDaConta(admin, userId);
  const plan = conta.limites;
  const nomePlano = conta.id === "free" ? "Grátis" : plan.label; // a resposta sai em português
  // Teto do plano grátis inteiro (o mesmo do chat do app, app/api/chat/limites.ts): protege o caixa num pico.
  if (conta.id === "free" && (await gratisNoTeto())) {
    log.alert("teto_gratis_do_dia", { canal: "whatsapp" });
    await enviarTexto(de, `O plano Grátis chegou ao limite de hoje. Amanhã libera de novo, ou veja os planos: ${siteUrl()}/precos`);
    return;
  }
  const hoje = new Date().toISOString().slice(0, 10);
  const { data: linhas } = await admin.from("usage").select("day, requests, estimated_cost").eq("user_id", userId).gte("day", `${hoje.slice(0, 7)}-01`);
  const dia = (linhas ?? []).find((l) => l.day === hoje);
  const mes = (linhas ?? []).reduce((t, l) => t + Number(l.estimated_cost ?? 0), 0);
  if (Number(dia?.requests ?? 0) >= plan.dailyRequests || Number(dia?.estimated_cost ?? 0) >= plan.dailyCostUsd) {
    await enviarTexto(de, `Você chegou ao limite de hoje do plano ${nomePlano}. Amanhã libera de novo, ou veja os planos: ${siteUrl()}/precos`);
    return;
  }
  if (mes >= plan.monthlyMaxUsd) {
    await enviarTexto(de, `Você chegou ao limite deste mês do plano ${nomePlano}. Dá para comprar um pacote extra em ${siteUrl()}/app/settings`);
    return;
  }

  // 4) Conversa "WhatsApp" no histórico do app
  let chatId = vinc.chat_id as string | null;
  if (!chatId) {
    const { data: c } = await admin.from("chats").insert({ user_id: userId, title: "WhatsApp", mode: "auto" }).select("id").single();
    chatId = c?.id ?? null;
    if (chatId) await admin.from("whatsapp_vinculos").update({ chat_id: chatId }).eq("user_id", userId);
  }
  // A conversa guardada no vínculo precisa ser desta conta (a chave de serviço passa por cima do RLS).
  if (chatId) {
    const { data: dono } = await admin.from("chats").select("id").eq("id", chatId).eq("user_id", userId).maybeSingle();
    if (!dono) {
      log.security("whatsapp_chat_de_outra_conta", { userId });
      const { data: c } = await admin.from("chats").insert({ user_id: userId, title: "WhatsApp", mode: "auto" }).select("id").single();
      chatId = c?.id ?? null;
      await admin.from("whatsapp_vinculos").update({ chat_id: chatId }).eq("user_id", userId);
    }
  }
  const { data: rows } = chatId
    ? await admin.from("messages").select("role, content").eq("chat_id", chatId).eq("user_id", userId).order("created_at", { ascending: false }).limit(10)
    : { data: [] };
  const historico = (rows ?? []).reverse().map((r) => ({ role: r.role as "user" | "assistant", content: String(r.content).slice(0, 6_000) }));

  // 5) Roteamento com as regras do plano (premium só com cota)
  const decision = routeTask({ prompt: texto, conversation: historico, requestedMode: "auto", kind: "chat" });
  const premiumOk = plan.premiumModels && mes < plan.monthlyPremiumUsd;
  let model: AuraModel = decision.model;
  if (model.premium && !premiumOk) model = MODELS.find((x) => !x.premium && x.provider === model.provider) ?? modelForTier("fast");

  if (chatId) await admin.from("messages").insert({ chat_id: chatId, user_id: userId, role: "user", content: texto });
  const inicio = Date.now();
  const sistema =
    `You are Aura, answering on WhatsApp through ${model.label} (${model.providerLabel}). Aura is independent and not affiliated with AI providers. ` +
    "Answer in the language the user writes in. Be clear and concise: short paragraphs and simple lists, no tables, no headings. If unsure, say so.";
  try {
    const r = await completar({ modelo: model.openRouterId, mensagens: [{ role: "system", content: sistema }, ...historico, { role: "user", content: texto }], maxTokens: Math.min(plan.maxOutputTokens, 1_500), temperatura: 0.7 });
    const resposta = r.texto.trim() || "Não consegui responder agora. Tente de novo em instantes.";
    await enviarTexto(de, paraWhatsapp(resposta) + `\n\n_— ${model.label}_`);
    let messageId: string | null = null;
    if (chatId) {
      const { data: mm } = await admin.from("messages").insert({ chat_id: chatId, user_id: userId, role: "assistant", content: resposta, provider: model.provider, model: model.openRouterId, route_category: decision.category }).select("id").single();
      messageId = mm?.id ?? null;
    }
    await admin.from("model_requests").insert({ user_id: userId, chat_id: chatId, message_id: messageId, kind: "whatsapp", requested_mode: "auto", route_category: decision.category, provider: model.provider, model: model.openRouterId, prompt_tokens: r.tokensEntrada, completion_tokens: r.tokensSaida, estimated_cost: r.custo, latency_ms: Date.now() - inicio, status: "ok" });
    if (conta.id === "free") await somarCustoGratis(r.custo ?? 0).catch((err) => log.error("teto_gratis_soma_falhou", { err }));
  } catch (err) {
    log.warn("whatsapp_ia_falhou", { err: (err as Error)?.message });
    await enviarTexto(de, "Tive um problema para responder agora. Tente de novo em alguns minutos.").catch(() => undefined);
  }
}

/** Liga o número à conta dona do código. Erros contam no banco; muitos erros bloqueiam o número (o total só alerta). */
async function vincular(admin: Admin, de: string, digitado: string) {
  const chave = chaveTentativa(de);
  const desde = new Date(Date.now() - CODIGO_VALIDADE_MS).toISOString();
  const [meus, todos] = await Promise.all([
    admin.from("whatsapp_tentativas").select("id", { count: "exact", head: true }).eq("chave", chave).gte("created_at", desde),
    admin.from("whatsapp_tentativas").select("id", { count: "exact", head: true }).gte("created_at", desde),
  ]);
  if (meus.error || todos.error) throw meus.error ?? todos.error;
  if ((meus.count ?? 0) >= MAX_ERROS_NUMERO) {
    await enviarTexto(de, "Muitas tentativas com código errado. Espere 15 minutos, gere um código novo em Configurações → WhatsApp no app da Aura e mande de novo.");
    return;
  }
  const codigo = lerCodigoVinculo(digitado);
  const { data: v } = codigo
    ? await admin.from("whatsapp_vinculos").select("user_id, codigo_expira").eq("codigo", codigo).gt("codigo_expira", new Date().toISOString()).maybeSingle()
    : { data: null };
  if (!v) {
    await admin.from("whatsapp_tentativas").insert({ chave });
    await admin.from("whatsapp_tentativas").delete().lt("created_at", new Date(Date.now() - 86_400_000).toISOString()); // faxina: mais de 1 dia
    const erros = (todos.count ?? 0) + 1;
    if (erros >= MAX_ERROS_TOTAL && erros % MAX_ERROS_TOTAL === 0) {
      // Chuva de códigos errados (vários números tentando adivinhar): só alerta (a cada 100 erros na janela).
      log.security("whatsapp_muitos_codigos_errados", { erros });
    }
    await enviarTexto(de, "Código inválido ou vencido. Gere um novo em Configurações → WhatsApp no app da Aura.");
    return;
  }
  await admin.from("whatsapp_vinculos").update({ telefone: null }).eq("telefone", de).neq("user_id", v.user_id); // número trocou de dono
  await admin.from("whatsapp_vinculos").update({ telefone: de, codigo: null, codigo_expira: null, verificado_em: new Date().toISOString() }).eq("user_id", v.user_id);
  await enviarTexto(de, "Pronto! Seu WhatsApp está ligado à sua conta da Aura. Pode perguntar o que quiser: eu escolho a melhor IA para cada pedido. ✨");
}
