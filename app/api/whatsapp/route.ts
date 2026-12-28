import { timingSafeEqual } from "node:crypto";
import { after } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { planoDaConta } from "@/lib/plano-conta";
import { routeTask } from "@/lib/router";
import { MODELS, modelForTier, type AuraModel } from "@/lib/models";
import { completar, extrairJson } from "@/lib/ia-simples";
import { randomUUID } from "node:crypto";
import { baixarMidia, enviarDocumento, formatoAudio, iaComMidia, MidiaErro } from "@/lib/whatsapp-midia";
import { confirmacao, hojeBrasilia, lerEvento, montarIcs, pareceAgenda } from "@/lib/whatsapp-agenda";
import { ArquivoErro, extrairTexto, tipoDe } from "@/lib/arquivos";
import { assinaturaValida, chaveTentativa, CODIGO_VALIDADE_MS, enviarTexto, lerCodigoVinculo, paraWhatsapp, whatsappConfigurado } from "@/lib/whatsapp";
import { siteUrl } from "@/lib/seo";
import { hit } from "@/lib/ratelimit";
import { log } from "@/lib/log";
import { gratisNoTeto, somarCustoGratis } from "@/lib/visitante";
import { saldoCode } from "@/lib/code-creditos";
import { atenderSite, classificar, MAX_FOTO_SITE, siteRecente, talvezSite, type AcaoSite, type FotoSite } from "@/lib/whatsapp-site";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
// Site pelo WhatsApp: criar um site leva 1 a 3 minutos (roda depois da resposta à Meta, com after()).
export const maxDuration = 300;

/**
 * Aviso automático (webhook) do WhatsApp Cloud API.
 * Painel da Meta → WhatsApp → Configuração: URL https://SEU-DOMINIO/api/whatsapp, token de verificação = WHATSAPP_VERIFY_TOKEN,
 * assinar o campo "messages". Responde 200 na hora e processa depois (after), como a Meta pede.
 */
export async function GET(req: Request) {
  const u = new URL(req.url);
  const esperado = Buffer.from(process.env.WHATSAPP_VERIFY_TOKEN ?? "");
  const veio = Buffer.from(u.searchParams.get("hub.verify_token") ?? "");
  const ok = u.searchParams.get("hub.mode") === "subscribe" && esperado.length > 0 && veio.length === esperado.length && timingSafeEqual(veio, esperado);
  return ok ? new Response(u.searchParams.get("hub.challenge") ?? "", { status: 200 }) : new Response("forbidden", { status: 403 });
}

type MsgWa = {
  from: string;
  id: string;
  type: string;
  text?: { body?: string };
  audio?: { id?: string; mime_type?: string; voice?: boolean };
  document?: { id?: string; filename?: string; mime_type?: string; caption?: string };
  image?: { id?: string; mime_type?: string; caption?: string };
  context?: { forwarded?: boolean; frequently_forwarded?: boolean };
};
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

  if (!["text", "audio", "document", "image"].includes(m.type)) {
    await enviarTexto(de, "Por enquanto eu entendo texto, áudio, documentos (PDF, Word, Excel) e fotos. Para outros arquivos, use o app: " + siteUrl() + "/app");
    return;
  }
  if (m.type === "text" && !m.text?.body?.trim()) return;
  const texto = m.type === "text" ? String(m.text?.body ?? "").trim().slice(0, 4_000) : "";

  // 1) Vincular: "AURA K7PX3QMA" (aceita "K7PX-3QMA"; o formato antigo, de 6 dígitos, também cai aqui e conta como erro).
  //    O código sempre tem número, então "Aura obrigado" segue para a conversa normal.
  const pedidoCodigo = texto.match(/^aura\s*[:\-]?\s*([a-z0-9]{4}-?[a-z0-9]{4}|\d{6})$/i)?.[1];
  if (pedidoCodigo && /\d/.test(pedidoCodigo)) {
    await vincular(admin, de, pedidoCodigo);
    return;
  }

  // 2) Quem é?
  const { data: vinc } = await admin.from("whatsapp_vinculos").select("user_id, chat_id, code_projeto, code_projeto_em").eq("telefone", de).maybeSingle();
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
  const limiteDia = Number(dia?.requests ?? 0) >= plan.dailyRequests || Number(dia?.estimated_cost ?? 0) >= plan.dailyCostUsd;
  const limiteMes = mes >= plan.monthlyMaxUsd;
  const avisoLimite = limiteDia
    ? `Você chegou ao limite de hoje do plano ${nomePlano}. Amanhã libera de novo, ou veja os planos: ${siteUrl()}/precos`
    : `Você chegou ao limite deste mês do plano ${nomePlano}. Dá para comprar um pacote extra em ${siteUrl()}/app/settings`;
  // Com o limite batido, só segue quem tem créditos do Aura Code (e só para pedido de site).
  const bloqueado = limiteDia || limiteMes;
  if (bloqueado && (await saldoCode(admin, userId)) <= 0) {
    await enviarTexto(de, avisoLimite);
    return;
  }

  // 4) O que chegou: texto, áudio (vira texto), documento (vira texto) ou foto (vai junto para a IA).
  let entrada: Entrada;
  try {
    entrada = await lerEntrada(m, texto);
  } catch (err) {
    const codigo = err instanceof MidiaErro || err instanceof ArquivoErro ? err.codigo : "falhou";
    await enviarTexto(de, MENSAGEM_MIDIA[codigo] ?? MENSAGEM_MIDIA.falhou);
    if (!(err instanceof MidiaErro || err instanceof ArquivoErro)) log.warn("whatsapp_midia_falhou", { err: (err as Error)?.message });
    return;
  }

  // 5) Conversa "WhatsApp" no histórico do app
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
  if (chatId) await admin.from("messages").insert({ chat_id: chatId, user_id: userId, role: "user", content: entrada.registro });

  const registrar = async (p: { resposta: string; provider: string; modelo: string; categoria: string; custo: number; tokensEntrada: number; tokensSaida: number; inicio: number }) => {
    let messageId: string | null = null;
    if (chatId) {
      const { data: mm } = await admin.from("messages").insert({ chat_id: chatId, user_id: userId, role: "assistant", content: p.resposta, provider: p.provider, model: p.modelo, route_category: p.categoria }).select("id").single();
      messageId = mm?.id ?? null;
    }
    await admin.from("model_requests").insert({ user_id: userId, chat_id: chatId, message_id: messageId, kind: "whatsapp", requested_mode: "auto", route_category: p.categoria, provider: p.provider, model: p.modelo, prompt_tokens: p.tokensEntrada, completion_tokens: p.tokensSaida, estimated_cost: p.custo, latency_ms: Date.now() - p.inicio, status: "ok" });
    if (conta.id === "free") await somarCustoGratis(p.custo).catch((err) => log.error("teto_gratis_soma_falhou", { err }));
  };

  // 6) Site pelo WhatsApp (como o Mago): "quero um site pra minha barbearia", "troca a cor", "publicar".
  // Foto: com legenda sobre site, ou logo depois de mexer num site, vai para o site (img/whats-<hora>.jpg).
  const pedidoSite = entrada.pedidoCurto;
  const fotoMatch = entrada.imagem?.match(/^data:image\/(jpeg|png|webp);base64,(.+)$/);
  const foto: FotoSite | null = fotoMatch ? { caminho: `img/whats-${Date.now().toString(36)}.${fotoMatch[1] === "jpeg" ? "jpg" : fotoMatch[1]}`, base64: fotoMatch[2] } : null;
  const recente = siteRecente(vinc);
  const fotoParaSite = Boolean(foto && (recente || (pedidoSite && talvezSite(pedidoSite, recente))));
  if (fotoParaSite && foto && foto.base64.length * 0.75 > MAX_FOTO_SITE) {
    await enviarTexto(de, `Essa foto é grande demais para o site por aqui. Mande uma menor ou coloque pelo computador: ${siteUrl()}/app/code`);
    return;
  }
  if ((pedidoSite && !foto && talvezSite(pedidoSite, recente)) || fotoParaSite) {
    const { acao, custo: custoDecisao } =
      foto && !pedidoSite ? { acao: "foto" as const, custo: 0 } : await classificar(LEVE.openRouterId, pedidoSite, Boolean(vinc.code_projeto));
    if (acao !== "conversa" || foto) {
      if (acao !== "publicar" && acao !== "foto" && !hit(`wa-site:${userId}`, 1, 90_000).ok) {
        await enviarTexto(de, "Ainda estou terminando o pedido anterior do site. Assim que acabar, mande o próximo.");
        return;
      }
      const inicio = Date.now();
      try {
        const resposta = await atenderSite({
          admin, userId, conta, gastoMes: mes, bloqueado, pedido: pedidoSite || "Use this photo on the site.", foto,
          // Foto com legenda que não é pedido de site (ex.: "linda, né?") só é guardada.
          acao: (foto && acao === "conversa" ? "foto" : acao) as Exclude<AcaoSite, "conversa">,
          projetoAtual: (vinc.code_projeto as string | null) ?? null,
          enviar: (t) => enviarTexto(de, t),
        });
        await enviarTexto(de, resposta);
        if (chatId) await admin.from("messages").insert({ chat_id: chatId, user_id: userId, role: "assistant", content: resposta, provider: LEVE.provider, model: "aura-code", route_category: "site" });
        const custo = custoDecisao + entrada.custo;
        if (custo > 0) await admin.from("model_requests").insert({ user_id: userId, chat_id: chatId, kind: "whatsapp", requested_mode: "auto", route_category: "site-decisao", provider: LEVE.provider, model: LEVE.openRouterId, prompt_tokens: 0, completion_tokens: 0, estimated_cost: custo, latency_ms: Date.now() - inicio, status: "ok" });
      } catch (err) {
        log.warn("whatsapp_site_falhou", { err: (err as Error)?.message });
        await enviarTexto(de, "Tive um problema com o site agora. Tente de novo em alguns minutos.").catch(() => undefined);
      }
      return;
    }
  }
  if (bloqueado) {
    await enviarTexto(de, avisoLimite);
    return;
  }

  // 7) Agenda: "coloque na minha agenda" → tarefa na Aura + arquivo .ics que abre na agenda do celular.
  if (entrada.pedidoCurto && pareceAgenda(entrada.pedidoCurto)) {
    const inicio = Date.now();
    try {
      const feito = await agendar(admin, de, userId, entrada.pedidoCurto, historico);
      if (feito) {
        await registrar({ resposta: feito.resposta, provider: LEVE.provider, modelo: LEVE.openRouterId, categoria: "agenda", custo: feito.custo + entrada.custo, tokensEntrada: feito.tokensEntrada, tokensSaida: feito.tokensSaida, inicio });
        return;
      }
    } catch (err) {
      log.warn("whatsapp_agenda_falhou", { err: (err as Error)?.message });
      await enviarTexto(de, "Não consegui marcar agora. Tente de novo em alguns minutos, dizendo o dia e o horário.").catch(() => undefined);
      return;
    }
  }

  // 8) Foto: vai para uma IA que enxerga imagens.
  if (entrada.imagem) {
    const inicio = Date.now();
    try {
      const r = await iaComMidia({
        modelo: LEVE.openRouterId,
        sistema: SISTEMA_WHATSAPP(LEVE),
        partes: [{ type: "text", text: entrada.pedido }, { type: "image_url", image_url: { url: entrada.imagem } }],
        maxTokens: Math.min(plan.maxOutputTokens, 1_500),
      });
      const resposta = r.texto || "Não consegui ver essa imagem agora. Tente de novo em instantes.";
      await enviarTexto(de, paraWhatsapp(resposta) + `\n\n_— ${LEVE.label}_`);
      await registrar({ resposta, provider: LEVE.provider, modelo: LEVE.openRouterId, categoria: "imagem", custo: r.custo, tokensEntrada: r.tokensEntrada, tokensSaida: r.tokensSaida, inicio });
    } catch (err) {
      log.warn("whatsapp_foto_falhou", { err: (err as Error)?.message });
      await enviarTexto(de, "Tive um problema para ver essa foto agora. Tente de novo em alguns minutos.").catch(() => undefined);
    }
    return;
  }

  // 9) Roteamento com as regras do plano (premium só com cota)
  const decision = routeTask({ prompt: entrada.pedido, conversation: historico, requestedMode: "auto", kind: "chat" });
  const premiumOk = plan.premiumModels && mes < plan.monthlyPremiumUsd;
  let model: AuraModel = decision.model;
  if (model.premium && !premiumOk) model = MODELS.find((x) => !x.premium && x.provider === model.provider) ?? modelForTier("fast");

  const inicio = Date.now();
  try {
    const r = await completar({ modelo: model.openRouterId, mensagens: [{ role: "system", content: SISTEMA_WHATSAPP(model) }, ...historico, { role: "user", content: entrada.pedido }], maxTokens: Math.min(plan.maxOutputTokens, 1_500), temperatura: 0.7 });
    const resposta = r.texto.trim() || "Não consegui responder agora. Tente de novo em instantes.";
    await enviarTexto(de, paraWhatsapp(resposta) + `\n\n_— ${model.label}_`);
    await registrar({ resposta, provider: model.provider, modelo: model.openRouterId, categoria: decision.category, custo: (r.custo ?? 0) + entrada.custo, tokensEntrada: r.tokensEntrada, tokensSaida: r.tokensSaida, inicio });
  } catch (err) {
    log.warn("whatsapp_ia_falhou", { err: (err as Error)?.message });
    await enviarTexto(de, "Tive um problema para responder agora. Tente de novo em alguns minutos.").catch(() => undefined);
  }
}

const SISTEMA_WHATSAPP = (model: AuraModel) =>
  `You are Aura, answering on WhatsApp through ${model.label} (${model.providerLabel}). Aura is independent and not affiliated with AI providers. ` +
  "Answer in the language the user writes in. Be clear and concise: short paragraphs and simple lists, no tables, no headings. If unsure, say so. " +
  "When reviewing a contract or document, list the points of attention and give a short verdict, and remind that a lawyer should confirm important legal decisions.";

/** IA leve que ouve áudio, enxerga foto e lê pedidos de agenda (Gemini Flash; barata e rápida). */
const LEVE: AuraModel = MODELS.find((x) => x.id === "gemini-flash") ?? modelForTier("fast");

const MENSAGEM_MIDIA: Record<string, string> = {
  grande: "Esse arquivo passou de 10 MB. Mande um menor ou use o app da Aura.",
  tipo: "Esse tipo de arquivo eu ainda não leio por aqui. Mande PDF, Word (.docx), Excel (.xlsx), texto ou uma foto.",
  vazio: "Não achei texto nesse arquivo. Se for um documento escaneado, mande como foto.",
  ilegivel: "Não consegui abrir esse arquivo. Confira se ele não está protegido por senha.",
  descompactado: "Esse arquivo é grande demais por dentro. Mande uma versão menor.",
  endereco: "Não consegui baixar esse arquivo do WhatsApp. Tente mandar de novo.",
  falhou: "Não consegui abrir esse arquivo agora. Tente de novo em alguns minutos.",
};

type Entrada = {
  pedido: string; // o que vai para a IA
  pedidoCurto: string; // só o que a pessoa escreveu ou falou (sem o documento), para reconhecer pedido de agenda
  registro: string; // o que fica no histórico do app
  imagem: string | null;
  custo: number; // custo de ouvir o áudio
};

async function lerEntrada(m: MsgWa, texto: string): Promise<Entrada> {
  if (m.type === "text") return { pedido: texto, pedidoCurto: texto, registro: texto, imagem: null, custo: 0 };

  if (m.type === "audio") {
    const { buf, mime } = await baixarMidia(String(m.audio?.id ?? ""));
    const formato = formatoAudio(mime);
    if (!formato) throw new ArquivoErro("tipo");
    const r = await iaComMidia({
      modelo: LEVE.openRouterId,
      sistema: "Transcribe the audio exactly, in its original language. Return only the transcript, with no comments. If there is no speech, return an empty answer.",
      partes: [{ type: "text", text: "Transcribe this audio." }, { type: "input_audio", input_audio: { data: buf.toString("base64"), format: formato } }],
      maxTokens: 4_000,
    });
    const fala = r.texto.trim().slice(0, 12_000);
    if (!fala) throw new ArquivoErro("vazio");
    // Áudio encaminhado (de outra pessoa) → resumo. Áudio gravado pela própria pessoa → é um pedido para a Aura.
    const encaminhado = Boolean(m.context?.forwarded || m.context?.frequently_forwarded) || m.audio?.voice === false;
    if (encaminhado) {
      return {
        pedido: `Resuma este áudio que eu recebi, em poucas linhas: o que a pessoa disse, o que ela pede e se tem algo para eu fazer. Transcrição:\n\n"${fala}"`,
        pedidoCurto: "",
        registro: `[Áudio encaminhado] ${fala}`,
        imagem: null,
        custo: r.custo,
      };
    }
    return { pedido: fala, pedidoCurto: fala, registro: `[Áudio] ${fala}`, imagem: null, custo: r.custo };
  }

  if (m.type === "document") {
    const nome = String(m.document?.filename ?? "arquivo").replace(/[\r\n]/g, " ").slice(0, 120);
    if (!tipoDe(nome)) throw new ArquivoErro("tipo");
    const { buf } = await baixarMidia(String(m.document?.id ?? ""));
    const { texto: conteudo, cortado } = await extrairTexto(nome, buf);
    if (!conteudo.trim()) throw new ArquivoErro("vazio");
    const legenda = String(m.document?.caption ?? "").trim().slice(0, 2_000);
    const pedido = (legenda || "Leia este documento, resuma em poucas linhas e liste os pontos de atenção.") + `\n\n[Documento: ${nome}${cortado ? " (cortado no limite)" : ""}]\n${conteudo.slice(0, 60_000)}`;
    return { pedido, pedidoCurto: legenda, registro: `${legenda ? legenda + "\n\n" : ""}[Documento: ${nome}]\n${conteudo.slice(0, 5_000)}`, imagem: null, custo: 0 };
  }

  // Foto
  const { buf, mime } = await baixarMidia(String(m.image?.id ?? ""));
  if (!/^image\/(jpeg|png|webp)$/.test(mime)) throw new ArquivoErro("tipo");
  const legenda = String(m.image?.caption ?? "").trim().slice(0, 2_000);
  return {
    pedido: legenda || "Descreva esta imagem. Se tiver texto (nota, recibo, documento, print), transcreva o que importa.",
    pedidoCurto: legenda,
    registro: `[Foto]${legenda ? " " + legenda : ""}`,
    imagem: `data:${mime};base64,${buf.toString("base64")}`,
    custo: 0,
  };
}

/**
 * Lê o compromisso (o pedido e as últimas mensagens, onde costuma estar o convite encaminhado), grava como tarefa
 * e manda o .ics. Devolve null quando não era para marcar nada (ex.: "o que tenho na agenda?").
 */
async function agendar(admin: Admin, de: string, userId: string, pedido: string, historico: { role: "user" | "assistant"; content: string }[]) {
  const { data: hoje, semana } = hojeBrasilia();
  const contexto = historico.slice(-4).map((h) => `${h.role === "user" ? "Pessoa" : "Aura"}: ${h.content.slice(0, 1_500)}`).join("\n");
  const r = await completar({
    modelo: LEVE.openRouterId,
    mensagens: [
      {
        role: "system",
        content:
          `Today is ${hoje} (${semana}), time zone America/Sao_Paulo. The user wants to add something to their calendar. ` +
          "Read the request and the recent messages and return ONLY a JSON object: " +
          '{"agendar": true|false, "titulo": string, "data": "YYYY-MM-DD", "hora": "HH:MM" or null, "duracao_min": number, "local": string or null, "lembrete_min": number, "falta": string or null}. ' +
          '"agendar" is false when the user is not asking to create an event. Resolve relative dates ("sexta", "amanhã") to the next matching date. ' +
          "Default duration 60 and reminder 30. If the date is unknown, set falta to a short question in the user's language asking for it. Title in the user's language, short.",
      },
      { role: "user", content: `${contexto ? "Recent messages:\n" + contexto + "\n\n" : ""}Request: ${pedido}` },
    ],
    maxTokens: 300,
    temperatura: 0,
  });
  const j = extrairJson<Record<string, unknown>>(r.texto);
  if (!j || j.agendar !== true) return null;
  const evento = lerEvento(j);
  if (!evento) {
    const pergunta = typeof j.falta === "string" && j.falta.trim() ? j.falta.trim().slice(0, 200) : "Para qual dia e horário eu marco?";
    await enviarTexto(de, pergunta);
    return { resposta: pergunta, custo: r.custo, tokensEntrada: r.tokensEntrada, tokensSaida: r.tokensSaida };
  }
  const descricao = [evento.hora ? `Horário: ${evento.hora}` : "Dia inteiro", evento.local ? `Local: ${evento.local}` : "", "Criado pelo WhatsApp"].filter(Boolean).join(" · ");
  const { error } = await admin.from("tarefas").insert({ dono: userId, equipe_id: null, titulo: evento.titulo, descricao, prazo: evento.data, origem: "ia", prioridade: "media" });
  if (error) log.warn("whatsapp_tarefa_falhou", { err: error.message });
  const ics = montarIcs(evento, randomUUID());
  const nomeArquivo = (evento.titulo.normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-zA-Z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 40) || "compromisso") + ".ics";
  await enviarDocumento(de, nomeArquivo, "text/calendar", ics);
  const resposta = confirmacao(evento).replace("Anotei nas suas tarefas da Aura. ", error ? "" : "Anotei nas suas tarefas da Aura. ");
  await enviarTexto(de, resposta + `\n\n_— ${LEVE.label}_`);
  return { resposta, custo: r.custo, tokensEntrada: r.tokensEntrada, tokensSaida: r.tokensSaida };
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
