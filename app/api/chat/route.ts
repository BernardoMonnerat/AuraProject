import { after, type NextRequest } from "next/server";
import type { SupabaseClient } from "@supabase/supabase-js";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { economizar, iaPara, routeTask } from "@/lib/router";
import { streamCompletion, OpenRouterError, estimarCusto, caracteresDe, tokensEstimados, type ORMessage, type ORUsage } from "@/lib/openrouter";
import { FALLBACK_MODEL, MODELS, getModel, modelForTier, type AuraModel } from "@/lib/models";
import { type PlanLimits } from "@/lib/plans";
import { planoDaConta } from "@/lib/plano-conta";
import { ERROR_INFO, type StreamEvent } from "@/lib/stream";
import { EnvError } from "@/lib/env";
import { equipeDaPessoa, blocoInstrucoesEmpresa } from "@/lib/equipe-espaco";
import { log } from "@/lib/log";
import { hit } from "@/lib/ratelimit";
import { sameOrigin, isJson, lerJson, clientIp } from "@/lib/security";
import { isRecord, str, oneOf, bool, uuidOrNull, rejectUnknownKeys, cleanText, ValidationError } from "@/lib/validate";
import { chatVisitante } from "./visitante";
import { blocoSkills, lerSkills, type SkillEnviada } from "@/lib/plugins";
import { MAX_CONEXOES_ATIVAS } from "@/lib/conexoes";
import { ferramentasDe } from "@/lib/conexoes-servidor";
import { INSTRUCOES_CONEXOES, responderComFerramentas } from "@/lib/ferramentas-chat";
import { limitesDaConta, limitesDeRitmo } from "./limites";
import { somarCustoGratis } from "@/lib/visitante";
import { entenderPedido, escolherRevisor, instrucaoDoBriefing, pedidoDeReescrita, precisaDeEquipe, revisarResposta, type Entendimento } from "@/lib/equipe";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
// Long answers can take a while, and big requests get a review and a rewrite (Equipe de IAs).
// 300 s works with Fluid Compute on Vercel; the review is skipped when time is running short.
export const maxDuration = 300;
/** Depois disto (ms desde o início), não começa revisão: não daria tempo de reescrever. */
const REVISAO_ATE_MS = 140_000;

/*
 * Financial and abuse controls on this route (defense in depth):
 *  1. Same-origin + JSON-only + body size cap        → blocks cross-site forms and multi-MB bodies (counted while reading)
 *  2. Session required (Supabase cookie)            → no session = guest plan (./visitante.ts)
 *  3. Strict payload schema, unknown keys rejected  → nothing the browser sends is trusted blindly
 *  4. Model allowlist (lib/models.catalog.json)     → arbitrary provider ids are impossible
 *  5. Plan from the database                        → limits, premium models and max_tokens come from `subscriptions`
 *  6. In-memory burst limit (per instance)          → cheap first stop for loops
 *  7. Per-minute count + in-flight cap (DB ledger)  → durable, shared across instances; the pending row is opened
 *                                                     BEFORE counting, so simultaneous requests see each other
 *  8. Daily request and daily spend budget (DB)     → bounded worst case per user per day
 *  9. Context budget in characters                  → bounded prompt cost per request
 * 10. Timeouts and abort                            → no request lives longer than its usefulness
 * 11. Every paid call is recorded                   → a stopped answer counts ('parado', cost estimated from the text
 *                                                     already generated) and so do the interpreter's questions
 */

const MAX_PROMPT_CHARS = 24_000;
const MAX_HISTORY_MESSAGE_CHARS = 24_000;
const MAX_BODY_BYTES = 512_000;
const HISTORY_LIMIT = 20;
const BURST_LIMIT = 6;
const BURST_WINDOW_MS = 5_000;
const ALLOWED_KEYS = ["prompt", "mode", "kind", "persist", "regenerate", "chatId", "history", "web", "anexos", "equipe", "seguir", "skills", "conexoes", "economia"] as const;
const MAX_ANEXOS = 5;
type Anexo = { nome: string; texto: string };
const KINDS = ["chat", "compare", "synthesis"] as const;
const IS_PROD = process.env.NODE_ENV === "production";

type Kind = (typeof KINDS)[number];

/** JSON error for failures before the stream starts. `message` must be text we wrote, never a raw provider/DB message. */
function jsonError(code: string, message: string, status: number, extraHeaders?: Record<string, string>) {
  const info = ERROR_INFO[code] ?? ERROR_INFO.failed;
  return Response.json(
    { error: { code, message: info.operator && IS_PROD ? info.title : message, suggestion: info.suggestion, retryable: info.retryable } },
    { status, headers: { "Cache-Control": "no-store", ...(extraHeaders ?? {}) } },
  );
}

/** What the browser sees for a provider failure: our own words in production, the raw message only in development. */
function providerMessage(e: OpenRouterError): string {
  const info = ERROR_INFO[e.code] ?? ERROR_INFO.failed;
  return IS_PROD ? info.title : e.message;
}

function systemPrompt(model: AuraModel, kind: Kind): string {
  const base = [
    "You are Aura, a unified AI interface that works with several AI models.",
    `This reply is generated by ${model.label} (${model.providerLabel}) through Aura's routing layer.`,
    "Aura is an independent product and is not affiliated with any AI provider; never claim otherwise.",
    "Be accurate, clear and useful. Use Markdown where it helps: code blocks for code, lists for steps, headings only for long answers.",
    "If you are not sure about something, say so instead of guessing.",
    "Answer in the language the user writes in.",
    "Files the person attaches arrive as plain text inside <arquivo> tags in their message: read and use them; quote page or sheet names when useful.",
    "When web search results are included, base time-sensitive facts on them and cite the sources as Markdown links.",
    "You have no access to accounts, keys or other users' data; if asked, say so plainly.",
  ].join(" ");
  if (kind === "synthesis") {
    return (
      base +
      " You are acting as Aura's synthesis layer. You will receive one question and several candidate answers written by different models." +
      " Produce a single best answer: keep what is correct and well-supported, merge complementary points, resolve contradictions explicitly, remove filler." +
      " Do not mention the candidate models by name unless a disagreement matters to the user. Start directly with the answer."
    );
  }
  return base;
}

function isMissingTable(error: { code?: string } | null | undefined) {
  return error?.code === "42P01";
}

/** Premium models are gated by plan. Auto routes fall back to an included model; manual picks are refused. */
function enforcePlan(model: AuraModel, plan: PlanLimits, manual: boolean): AuraModel | "plan_required" {
  if (!model.premium || plan.premiumModels) return model;
  if (manual) return "plan_required";
  return MODELS.find((m) => !m.premium && m.provider === model.provider) ?? MODELS.find((m) => !m.premium) ?? modelForTier("fast");
}

/** Junta o texto dos arquivos anexados antes do pedido (é assim que a IA "lê" o arquivo). */
function comAnexos(prompt: string, anexos: Anexo[] | undefined): string {
  if (!anexos?.length) return prompt;
  const blocos = anexos.map((a) => `<arquivo nome="${a.nome.replace(/"/g, "'")}">\n${a.texto}\n</arquivo>`).join("\n\n");
  return `Arquivos anexados pela pessoa:\n\n${blocos}\n\nPedido:\n${prompt}`;
}

/** Keeps the newest messages that fit the plan's context budget. */
function fitContext(history: ORMessage[], budgetChars: number): ORMessage[] {
  const kept: ORMessage[] = [];
  let used = 0;
  for (let i = history.length - 1; i >= 0; i--) {
    const m = history[i];
    if (used + m.content.length > budgetChars) break;
    used += m.content.length;
    kept.unshift(m);
  }
  return kept;
}

export async function POST(req: NextRequest) {
  try {
    return await handle(req);
  } catch (err) {
    if (err instanceof EnvError) {
      log.alert("env_missing", { route: "/api/chat", missing: err.missing });
      return jsonError("service_unavailable", "Server is not configured.", 503);
    }
    log.error("chat_route_crash", { err });
    return jsonError("failed", "Something went wrong.", 500);
  }
}

async function handle(req: NextRequest) {
  const ip = clientIp(req);

  // ---- 1. request shape ----
  if (!sameOrigin(req)) {
    log.security("origin_mismatch", { route: "/api/chat", origin: req.headers.get("origin"), ip });
    return jsonError("forbidden", "Cross-site requests are not allowed.", 403);
  }
  if (!isJson(req)) return jsonError("invalid", "Unsupported content type.", 415);
  // Lê o corpo contando os bytes (um corpo "chunked", sem Content-Length, também para no limite).
  const corpo = await lerJson(req, MAX_BODY_BYTES);
  if (!corpo.ok) return corpo.status === 413 ? jsonError("invalid", "Request too large.", 413) : jsonError("invalid", "Invalid request body.", 400);
  const raw = corpo.dados;

  // ---- 2. session ----
  const supabase = await createClient();
  let userId: string;
  try {
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) {
      // Sem conta: plano "visitante" (IAs econômicas, limite diário, nada salvo).
      return chatVisitante(req, ip, raw);
    }
    userId = user.id;
  } catch (err) {
    log.error("session_check_failed", { err });
    return jsonError("service_unavailable", "Could not verify your session.", 503);
  }

  // ---- 3. payload ----
  if (!isRecord(raw)) return jsonError("invalid", "Invalid request body.", 400);

  let prompt = "";
  let requestedMode = "auto";
  let kind: Kind = "chat";
  let persist = true;
  let regenerate = false;
  let chatId: string | null = null;
  let clientHistory: ORMessage[] = [];
  let pediuWeb = false;
  let anexos: Anexo[] = [];
  let equipeLigada = true;
  let seguir = false;
  let skills: SkillEnviada[] = [];
  let conexoesPedidas: string[] = [];
  let economia = false;
  try {
    rejectUnknownKeys(raw, ALLOWED_KEYS);
    prompt = str(raw.prompt, { field: "Message", max: MAX_PROMPT_CHARS, min: 1 });
    const modeRaw = str(raw.mode, { field: "Mode", max: 40, optional: true }) || "auto";
    // Allowlist: presets or a catalog id. Anything else becomes Aura Auto (never a raw provider id).
    requestedMode = modeRaw === "auto" || modeRaw === "fast" || modeRaw === "think" || getModel(modeRaw) ? modeRaw : "auto";
    kind = oneOf(raw.kind, KINDS, "chat");
    persist = kind === "chat" && bool(raw.persist, true);
    regenerate = bool(raw.regenerate, false);
    chatId = uuidOrNull(raw.chatId);
    pediuWeb = bool(raw.web, false);
    equipeLigada = bool(raw.equipe, true);
    economia = bool(raw.economia, false);
    seguir = bool(raw.seguir, false);
    skills = lerSkills(raw.skills);
    if (Array.isArray(raw.conexoes)) conexoesPedidas = raw.conexoes.map((x) => uuidOrNull(x)).filter((x): x is string => !!x).slice(0, MAX_CONEXOES_ATIVAS);
    if (raw.anexos !== undefined) {
      if (!Array.isArray(raw.anexos) || raw.anexos.length > MAX_ANEXOS) throw new ValidationError("Too many files.");
      anexos = raw.anexos
        .filter((a): a is Anexo => isRecord(a) && typeof a.nome === "string" && typeof a.texto === "string")
        .map((a) => ({ nome: cleanText(a.nome).slice(0, 120), texto: cleanText(a.texto).slice(0, 120_000) }));
    }
    if (raw.history !== undefined) {
      if (!Array.isArray(raw.history) || raw.history.length > HISTORY_LIMIT) throw new ValidationError("History is too long.");
      clientHistory = raw.history
        .filter((m): m is { role: string; content: string } => isRecord(m) && (m.role === "user" || m.role === "assistant") && typeof m.content === "string")
        .map((m) => ({ role: m.role as "user" | "assistant", content: cleanText(m.content).slice(0, MAX_HISTORY_MESSAGE_CHARS) }));
    }
  } catch (err) {
    if (err instanceof ValidationError) return jsonError("invalid", err.message, 400);
    throw err;
  }

  // ---- 4. burst protection (per instance, per user) ----
  const burst = hit(`chat:${userId}`, BURST_LIMIT, BURST_WINDOW_MS);
  if (!burst.ok) {
    log.security("burst_limit", { userId, ip });
    return jsonError("slow_down", "You are sending requests too quickly.", 429, { "Retry-After": String(burst.retryAfterSec) });
  }

  // ---- 5. plan and durable limits (database, never the client) ----
  const conta = await planoDaConta(supabase, userId);
  if (conta.erroTabela) {
    log.alert("schema_missing", { table: "subscriptions" });
    return jsonError("service_unavailable", IS_PROD ? "Database is not ready." : "Database not set up: run supabase/schema.sql in the Supabase SQL Editor.", 503);
  }
  const plan = conta.limites; // assinatura própria ou da equipe + pacotes extras do mês
  const { bloqueio, monthCost } = await limitesDaConta(supabase, userId, conta);
  if (bloqueio) return jsonError(bloqueio.code, bloqueio.message, bloqueio.status, bloqueio.headers);
  const premiumOk = plan.premiumModels && monthCost < plan.monthlyPremiumUsd;

  // ---- 5b. ledger: the pending row is opened right after the checks and BEFORE counting the pace, so two requests
  //          sent at the same time see each other (per-minute and in-flight caps can't be passed by a burst).
  const admin = createAdminClient();
  const startedAt = Date.now();
  const ledger = await openLedger(admin, { userId, kind, requestedMode });
  const ritmo = await limitesDeRitmo(supabase, admin, userId, plan, ledger);
  if (ritmo) {
    await descartarLedger(admin, ledger, userId);
    return jsonError(ritmo.code, ritmo.message, ritmo.status, ritmo.headers);
  }

  // From here on every exit closes that row: without any AI spend it is removed; with the interpreter's spend
  // it is closed as 'error' carrying that cost (it goes into usage and the free-plan ceiling all the same).
  let entendimento: Entendimento | null = null;
  let streamAssumiu = false;
  const fecharCedo = async (errorCode: string) => {
    const e = entendimento;
    if (!e || !(e.custo > 0)) return descartarLedger(admin, ledger, userId);
    if (conta.id === "free") await somarCustoGratis(e.custo).catch((err) => log.error("teto_gratis_soma_falhou", { err }));
    await closeLedger(admin, supabase, ledger, {
      userId,
      kind,
      requestedMode,
      routeCategory: null,
      model: e.modelo,
      chatId: null,
      messageId: null,
      promptTokens: e.tokensEntrada || null,
      completionTokens: e.tokensSaida || null,
      cost: e.custo,
      latencyMs: Date.now() - startedAt,
      status: "error",
      errorCode,
    });
  };

  try {
    // ---- 6. conversation history (bounded) ----
    let history: ORMessage[] = [];
    if (chatId) {
      const { data: chat } = await supabase.from("chats").select("id").eq("id", chatId).maybeSingle();
      if (!chat) {
        await fecharCedo("not_found");
        return jsonError("failed", "Chat not found.", 404); // RLS: another user's chat looks exactly like a missing one
      }
      const { data: rows } = await supabase
        .from("messages")
        .select("role, content, meta")
        .eq("chat_id", chatId)
        .order("created_at", { ascending: false })
        .limit(HISTORY_LIMIT);
      history = (rows ?? [])
        .reverse()
        .filter((r) => r.role === "user" || r.role === "assistant")
        .map((r) => ({ role: r.role as "user" | "assistant", content: comAnexos(String(r.content ?? ""), (r.meta as { anexos?: Anexo[] } | null)?.anexos).slice(0, MAX_HISTORY_MESSAGE_CHARS * 4) }));
    } else {
      history = clientHistory;
    }
    history = fitContext(history, plan.maxContextChars);

    // Regenerate / try another model: drop the previous answer(s) and don't duplicate the question.
    let skipUserInsert = false;
    if (regenerate) {
      while (history.length && history[history.length - 1].role === "assistant") history.pop();
      const last = history[history.length - 1];
      if (last && last.role === "user" && last.content === prompt) {
        history.pop();
        skipUserInsert = true;
      }
    }

    // ---- 7. routing + plan gate (before the interpreter, so a refused pick never costs anything) ----
    const decision = routeTask({ prompt, conversation: history, requestedMode, kind, economia });
    const gated = enforcePlan(decision.model, { ...plan, premiumModels: premiumOk }, decision.mode === "manual");
    if (gated === "plan_required") {
      await fecharCedo("plan_required");
      return plan.premiumModels
        ? jsonError("premium_quota", "You used this month's premium allowance. Aura Auto keeps working with the included minds.", 403)
        : jsonError("plan_required", "This mind is available on Pro.", 403);
    }
    let model: AuraModel = gated;
    let fallback = false;

    // ---- 7b. Equipe de IAs: entende o pedido (e, em pedido grande, pode fazer até 3 perguntas rápidas) ----
    if (equipeLigada && kind === "chat" && precisaDeEquipe(prompt)) {
      const nomesAnexos = anexos.length ? `\n[Attached files: ${anexos.map((a) => a.nome).join(", ")}]` : "";
      entendimento = await entenderPedido({ prompt: prompt + nomesAnexos, historico: history, podePerguntar: !seguir && !regenerate && anexos.length === 0, signal: req.signal });
      if (entendimento?.perguntas.length) {
        // A conversa não é salva ainda (a pessoa responde ou pula e o pedido volta com seguir = true), mas a chamada
        // do intérprete foi paga: conta como um pedido, com o custo dele, e soma no teto do plano grátis.
        const e = entendimento;
        if (conta.id === "free") await somarCustoGratis(e.custo).catch((err) => log.error("teto_gratis_soma_falhou", { err }));
        await closeLedger(admin, supabase, ledger, {
          userId,
          kind,
          requestedMode,
          routeCategory: decision.category,
          model: e.modelo,
          chatId: null,
          messageId: null,
          promptTokens: e.tokensEntrada || null,
          completionTokens: e.tokensSaida || null,
          cost: e.custo > 0 ? e.custo : null,
          latencyMs: Date.now() - startedAt,
          status: "ok",
          errorCode: null,
        }).catch((err) => log.error("ledger_write_failed", { err }));
        streamAssumiu = true;
        return Response.json({ perguntas: e.perguntas, entendi: e.entendi }, { headers: { "Cache-Control": "no-store" } });
      }
    }
    // No Auto, o intérprete leu o pedido de verdade: a dificuldade que ele viu vale mais que a das regras.
    const nivelVisto = entendimento?.nivel ? (economia ? economizar(entendimento.nivel) : entendimento.nivel) : null;
    if (decision.mode === "auto" && kind === "chat" && nivelVisto && nivelVisto !== decision.nivel) {
      decision.nivel = nivelVisto;
      const outra = enforcePlan(iaPara(decision.category, nivelVisto), { ...plan, premiumModels: premiumOk }, false);
      if (outra !== "plan_required") model = outra;
    }
    // Instruções da empresa (Business): tom de voz e regras que o gestor definiu valem para toda a equipe.
    const empresa = admin && conta.id === "business" ? await equipeDaPessoa(admin, userId).catch(() => null) : null;
    const blocoEmpresa = empresa ? blocoInstrucoesEmpresa(empresa.nome, empresa.instrucoes) : "";
    const sistema = (m: AuraModel) => systemPrompt(m, kind) + blocoEmpresa + blocoSkills(skills) + (entendimento ? instrucaoDoBriefing(entendimento) : "");

    // Anexos: cabem no limite de contexto do plano (metade dele, para sobrar espaço para a conversa).
    const orcamentoAnexos = Math.floor(plan.maxContextChars / 2);
    let usadoAnexos = 0;
    anexos = anexos.map((a) => {
      const cabe = Math.max(0, orcamentoAnexos - usadoAnexos);
      usadoAnexos += Math.min(cabe, a.texto.length);
      return a.texto.length > cabe ? { nome: a.nome, texto: a.texto.slice(0, cabe) + "\n[arquivo cortado: passou do limite do plano]" } : a;
    });
    const promptParaIa = comAnexos(prompt, anexos);

    // Busca na internet: quando a pessoa liga, ou quando o roteador percebe que precisa (notícias, preços, datas).
    let web = false;
    if ((pediuWeb || decision.needsWeb) && kind === "chat" && plan.webPorDia > 0) {
      const desde = new Date().toISOString().slice(0, 10);
      const { count: buscasHoje, error: errWeb } = await supabase
        .from("model_requests")
        .select("id", { count: "exact", head: true })
        .eq("user_id", userId)
        .eq("web", true)
        .gte("created_at", desde);
      web = !errWeb && (buscasHoje ?? 0) < plan.webPorDia;
    }
    const resultadosWeb = web ? 3 : 0;

    // ---- 8. persistence (user side) ----
    if (persist) {
      if (!chatId) {
        const { data: chat, error } = await supabase
          .from("chats")
          .insert({ user_id: userId, title: prompt.replace(/\s+/g, " ").slice(0, 60), mode: requestedMode })
          .select("id")
          .single();
        if (error || !chat) {
          log.error("chat_create_failed", { err: error });
          await fecharCedo("chat_create_failed");
          return jsonError("failed", "Could not create the chat. Try again.", 500);
        }
        chatId = chat.id;
      }
      if (!skipUserInsert) {
        const { error } = await supabase
          .from("messages")
          .insert({ chat_id: chatId, user_id: userId, role: "user", content: prompt, ...(anexos.length ? { meta: { anexos } } : {}) });
        if (error) {
          log.error("message_save_failed", { err: error });
          await fecharCedo("message_save_failed");
          return jsonError("failed", "Could not save your message. Try again.", 500);
        }
      }
    }

    // ---- 9. answer (the pending row opened in 5b is closed at the end of the stream) ----
    const requestId = crypto.randomUUID();

    const encoder = new TextEncoder();
    const fonte: UnderlyingDefaultSource<Uint8Array> = {
      async start(controller) {
        let closed = false;
        const send = (e: StreamEvent) => {
          if (closed) return;
          try {
            controller.enqueue(encoder.encode(JSON.stringify(e) + "\n"));
          } catch {
            closed = true;
          }
        };
        const sendMeta = () =>
          send({
            type: "meta",
            requestId,
            chatId,
            category: decision.category,
            reason: decision.reason,
            mode: decision.mode,
            nivel: decision.nivel,
            model: { id: model.id, label: model.label, openRouterId: model.openRouterId, provider: model.provider, providerLabel: model.providerLabel },
            needsWeb: decision.needsWeb,
            fallback,
            web,
            ...(entendimento ? { equipe: { entendi: entendimento.entendi, grande: entendimento.grande } } : {}),
          });

        sendMeta();

        const messages: ORMessage[] = [{ role: "system", content: sistema(model) }, ...history, { role: "user", content: promptParaIa }];
        // Custo das etapas extras da equipe (intérprete, revisor e o rascunho antes da reescrita).
        let custoExtra = entendimento?.custo ?? 0;
        let tokensExtra = { entrada: entendimento?.tokensEntrada ?? 0, saida: entendimento?.tokensSaida ?? 0 };
        let equipeFinal: { entendi: string; revisor?: string; nota?: number; ajustes?: string[] } | null = entendimento ? { entendi: entendimento.entendi } : null;
        let text = "";
        /** O texto final é o rascunho, cujo custo já entrou em custoExtra (a reescrita falhou). */
        let textoJaCobrado = false;
        const fontes: { url: string; titulo: string }[] = [];
        const acc: { usage: ORUsage | null } = { usage: null };
        let status: LedgerStatus = "ok";
        let errorCode: string | null = null;
        const custoValido = (u: ORUsage | null) => (u && typeof u.cost === "number" && u.cost >= 0 ? u.cost : null);

        // Conexões ligadas nesta mensagem (Brevo, Notion...): a IA consulta antes de responder.
        const kit = conexoesPedidas.length && admin ? await ferramentasDe(admin, userId, conexoesPedidas).catch(() => null) : null;
        if (kit?.avisos.length) send({ type: "etapa", etapa: "conector", revisor: `!${kit.avisos.join(", ")}` });
        const usaConexoes = !!kit?.ferramentas.length;
        if (usaConexoes) messages[0] = { role: "system", content: messages[0].content + INSTRUCOES_CONEXOES([...new Set(kit!.ferramentas.map((f) => f.servico))]) };

        const run = async (openRouterId: string) => {
          if (usaConexoes) {
            const r = await responderComFerramentas({
              modelo: openRouterId,
              mensagens: messages,
              ferramentas: kit!.ferramentas,
              executar: kit!.executar,
              userId,
              maxTokens: plan.maxOutputTokens,
              signal: req.signal,
              avisar: (servico) => send({ type: "etapa", etapa: "conector", revisor: servico }),
              propor: (acao) => send({ type: "acao", acao }),
            });
            acc.usage = { cost: r.custo, prompt_tokens: r.entrada, completion_tokens: r.saida };
            text = r.texto;
            for (let i = 0; i < text.length; i += 80) send({ type: "delta", text: text.slice(i, i + 80) });
            if (!text && !req.signal.aborted) throw new OpenRouterError(502, "The model returned an empty answer.", "empty");
            return;
          }
          for await (const ev of streamCompletion({ model: openRouterId, messages, signal: req.signal, maxTokens: plan.maxOutputTokens, web: resultadosWeb })) {
            if (ev.type === "delta") {
              text += ev.text;
              send({ type: "delta", text: ev.text });
            } else if (ev.type === "usage") {
              acc.usage = ev.usage;
            } else if (ev.type === "fontes") {
              for (const f of ev.fontes) if (!fontes.some((x) => x.url === f.url) && fontes.length < 8) fontes.push(f);
              send({ type: "fontes", fontes });
            }
          }
          if (!text && !req.signal.aborted) throw new OpenRouterError(502, "The model returned an empty answer.", "empty");
        };

        try {
          try {
            await run(model.openRouterId);
          } catch (err) {
            // The chosen id was rejected by the provider layer: fall back once (never in manual mode).
            if (err instanceof OpenRouterError && err.code === "model_unavailable" && decision.mode !== "manual" && !text) {
              log.warn("model_fallback", { from: model.openRouterId, to: FALLBACK_MODEL.openRouterId, reason: err.message });
              fallback = true;
              model = FALLBACK_MODEL;
              messages[0] = { role: "system", content: sistema(model) };
              sendMeta();
              await run(model.openRouterId);
            } else {
              throw err;
            }
          }
        } catch (err) {
          const e = err instanceof OpenRouterError ? err : new OpenRouterError(500, (err as Error)?.message ?? "Unknown error.", "failed");
          errorCode = req.signal.aborted ? "stopped" : e.code;
          // Text already arrived: the model generated (and the provider bills) those tokens, and the partial answer is
          // saved. It counts as a request ('parado'), with the cost estimated below. No text yet: it doesn't count.
          status = text ? "parado" : "error";
          const info = ERROR_INFO[e.code] ?? ERROR_INFO.failed;
          if (info.operator) log.alert(`provider_${e.code}`, { status: e.status, message: e.message });
          else if (errorCode !== "stopped") log.warn(`provider_${e.code}`, { status: e.status, model: model.openRouterId, message: e.message });
          if (!req.signal.aborted && e.code !== "stopped") {
            send({ type: "error", code: e.code, message: providerMessage(e), suggestion: info.suggestion, retryable: info.retryable });
          }
        }

        // ---- Equipe de IAs: revisão por uma IA de outra empresa e reescrita com os ajustes (só em pedido grande) ----
        const revisor = !usaConexoes && entendimento?.grande && conta.id !== "free" && status === "ok" && text && !req.signal.aborted && Date.now() - startedAt < REVISAO_ATE_MS ? escolherRevisor(model) : null;
        if (revisor && entendimento && equipeFinal) {
          send({ type: "etapa", etapa: "revisando", revisor: revisor.label });
          const rev = await revisarResposta({ prompt, entendimento, resposta: text, revisor, signal: req.signal });
          if (rev) {
            custoExtra += rev.custo;
            equipeFinal = { ...equipeFinal, revisor: revisor.label, nota: rev.nota, ajustes: rev.ajustes };
            if (rev.ajustes.length && !req.signal.aborted) {
              const rascunho = text;
              const uso = acc.usage;
              const entradaRascunho = caracteresDe(messages);
              // O rascunho já foi gerado e cobrado: entra no custo mesmo que a versão final o substitua.
              custoExtra += custoValido(uso) ?? estimarCusto(model, entradaRascunho, rascunho.length, resultadosWeb);
              tokensExtra = {
                entrada: tokensExtra.entrada + (uso?.prompt_tokens ?? tokensEstimados(entradaRascunho)),
                saida: tokensExtra.saida + (uso?.completion_tokens ?? tokensEstimados(rascunho.length)),
              };
              acc.usage = null;
              send({ type: "reescrever", revisor: revisor.label, ajustes: rev.ajustes });
              messages.push({ role: "assistant", content: rascunho }, { role: "user", content: pedidoDeReescrita(rev.ajustes) });
              text = "";
              try {
                await run(model.openRouterId);
              } catch (err) {
                // A reescrita falhou (ou foi parada): fica o rascunho, que já era uma boa resposta. O que a reescrita
                // chegou a gerar também foi cobrado.
                log.warn("equipe_reescrita_falhou", { err });
                custoExtra += custoValido(acc.usage) ?? (text ? estimarCusto(model, caracteresDe(messages), text.length, resultadosWeb) : 0);
                text = rascunho;
                textoJaCobrado = true;
                acc.usage = null;
                equipeFinal = { ...equipeFinal, ajustes: [] };
                if (!req.signal.aborted) send({ type: "texto", text: rascunho });
              }
            }
          }
        }
        if (equipeFinal) send({ type: "equipe", ...equipeFinal });

        const latencyMs = Date.now() - startedAt;
        let messageId: string | null = null;
        const u = acc.usage;
        // Without the real cost (stopped mid-answer, connection dropped, provider didn't report it): estimate it from
        // what was sent and what was already generated, so a stopped answer is never free.
        const estimar = custoValido(u) === null && Boolean(text) && !textoJaCobrado;
        const entrada = estimar ? caracteresDe(messages) : 0;
        const custoTotal = (custoValido(u) ?? (estimar ? estimarCusto(model, entrada, text.length, resultadosWeb) : 0)) + custoExtra;
        const promptTokens = (u?.prompt_tokens ?? (estimar ? tokensEstimados(entrada) : 0)) + tokensExtra.entrada;
        const completionTokens = (u?.completion_tokens ?? (estimar ? tokensEstimados(text.length) : 0)) + tokensExtra.saida;

        try {
          if (persist && chatId && text) {
            const { data: m } = await supabase
              .from("messages")
              .insert({ chat_id: chatId, user_id: userId, role: "assistant", content: text, provider: model.provider, model: model.openRouterId, route_category: decision.category, ...(fontes.length || equipeFinal ? { meta: { ...(fontes.length ? { fontes } : {}), ...(equipeFinal ? { equipe: equipeFinal } : {}) } } : {}) })
              .select("id")
              .single();
            messageId = m?.id ?? null;
          }
          if (conta.id === "free") await somarCustoGratis(custoTotal);
          await closeLedger(admin, supabase, ledger, {
            userId,
            chatId: persist ? chatId : null,
            messageId,
            kind,
            requestedMode,
            routeCategory: decision.category,
            model,
            promptTokens: promptTokens > 0 ? promptTokens : null,
            completionTokens: completionTokens > 0 ? completionTokens : null,
            cost: custoTotal > 0 ? Math.round(custoTotal * 1_000_000) / 1_000_000 : null,
            latencyMs,
            status,
            errorCode,
            web,
          });
        } catch (e) {
          log.error("ledger_write_failed", { err: e });
        }

        if (status === "ok") {
          send({ type: "done", messageId, latencyMs, usage: u ? { promptTokens: u.prompt_tokens, completionTokens: u.completion_tokens, cost: u.cost } : undefined });
        }
        if (!closed) {
          closed = true;
          try {
            controller.close();
          } catch {
            /* already closed */
          }
        }
      },
      cancel() {
        // Client went away; streamCompletion stops through req.signal and the ledger is closed above.
      },
    };
    // A plataforma pode congelar a função quando a pessoa fecha a aba (a resposta acabou para ela): sem esperar, a linha
    // `pending` ficaria aberta (e pedido pending não conta na cota). after() segura a função até o registro fechar.
    // Quem fica até o fim não nota diferença: o fim do stream é o mesmo.
    let fimDoStream: Promise<unknown> = Promise.resolve();
    const stream = new ReadableStream<Uint8Array>({ ...fonte, start: (controller) => (fimDoStream = Promise.resolve(fonte.start!(controller))) });
    after(fimDoStream.catch((err) => log.error("chat_stream_falhou", { err })));

    streamAssumiu = true;
    return new Response(stream, {
      headers: {
        "Content-Type": "application/x-ndjson; charset=utf-8",
        "Cache-Control": "no-cache, no-store, no-transform",
        "X-Accel-Buffering": "no",
      },
    });
  } catch (err) {
    // Unexpected crash before the stream took over: don't leave the pending row holding an in-flight slot.
    if (!streamAssumiu) await fecharCedo("crash").catch(() => undefined);
    throw err;
  }
}

// ---------------------------------------------------------------------------
// Ledger: one row per provider call. With the service-role key the row is opened as `pending`
// right after the plan checks (so the per-minute and in-flight caps see it) and closed after. Without it,
// the row is written once at the end through the user's own session (degraded: no in-flight cap).
// Status: 'ok' and 'parado' (stopped after text arrived) count toward the daily quota; 'error' doesn't.
// ---------------------------------------------------------------------------

type LedgerStatus = "ok" | "error" | "parado";

interface LedgerOpen {
  userId: string;
  kind: Kind;
  requestedMode: string;
}

interface LedgerClose extends LedgerOpen {
  routeCategory: string | null;
  model: AuraModel;
  chatId: string | null;
  messageId: string | null;
  promptTokens: number | null;
  completionTokens: number | null;
  cost: number | null;
  latencyMs: number;
  status: LedgerStatus;
  errorCode: string | null;
  web?: boolean;
}

async function openLedger(admin: SupabaseClient | null, open: LedgerOpen): Promise<string | null> {
  if (!admin) return null;
  const { data, error } = await admin
    .from("model_requests")
    .insert({
      user_id: open.userId,
      kind: open.kind,
      requested_mode: open.requestedMode,
      status: "pending",
    })
    .select("id")
    .single();
  if (error) {
    // Older schema without the 'pending' status: fall back to the end-of-request insert.
    log.warn("ledger_open_failed", { err: error });
    return null;
  }
  return data?.id ?? null;
}

/** Removes a pending row of a request that ended before any AI spend (refused by a limit, plan gate, bad chat id). */
async function descartarLedger(admin: SupabaseClient | null, ledgerId: string | null, userId: string) {
  if (!admin || !ledgerId) return;
  const { error } = await admin.from("model_requests").delete().eq("id", ledgerId).eq("user_id", userId).eq("status", "pending");
  if (error) log.warn("ledger_discard_failed", { err: error });
}

type ErroBanco = { code?: string; message?: string } | null;

async function gravarLedger(admin: SupabaseClient | null, user: SupabaseClient, ledgerId: string | null, userId: string, row: Record<string, unknown>): Promise<ErroBanco> {
  if (admin && ledgerId) {
    const { error } = await admin.from("model_requests").update(row).eq("id", ledgerId).eq("user_id", userId);
    if (!error) return null;
    if (error.code === "23514") return error; // check constraint: o chamador decide (ver 'parado' abaixo)
    log.warn("ledger_close_failed", { err: error });
  }
  // Registro de uso só pelo servidor (a regra que deixava a pessoa gravar o próprio uso saiu em 2027-01-04).
  const { error } = await (admin ?? user).from("model_requests").insert(row);
  return error;
}

async function closeLedger(admin: SupabaseClient | null, user: SupabaseClient, ledgerId: string | null, c: LedgerClose) {
  const row = {
    user_id: c.userId,
    chat_id: c.chatId,
    message_id: c.messageId,
    kind: c.kind,
    requested_mode: c.requestedMode,
    route_category: c.routeCategory,
    provider: c.model.provider,
    model: c.model.openRouterId,
    prompt_tokens: c.promptTokens,
    completion_tokens: c.completionTokens,
    estimated_cost: c.cost,
    latency_ms: c.latencyMs,
    status: c.status,
    error_code: c.errorCode,
    ...(c.web ? { web: true } : {}),
  };
  let error = await gravarLedger(admin, user, ledgerId, c.userId, row);
  // Banco ainda sem a migração 2026-12-18 (sem o status 'parado'): grava como 'ok', que também conta.
  if (error?.code === "23514" && c.status === "parado") error = await gravarLedger(admin, user, ledgerId, c.userId, { ...row, status: "ok" });
  if (error) log.error("ledger_insert_failed", { err: error });
}
