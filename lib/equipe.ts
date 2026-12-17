/**
 * Equipe de IAs (só servidor): o diferencial da Aura. A pessoa escreve do jeito dela, curto e simples,
 * e as IAs trabalham juntas antes de entregar:
 *  1. Intérprete: uma IA rápida entende o pedido, completa o que faltou dizer (público, formato, tom,
 *     estrutura, critérios de qualidade) e decide se vale fazer até 3 perguntas rápidas.
 *  2. Quem responde: a IA escolhida pela Aura recebe esse briefing junto com o pedido original.
 *  3. Revisor: em pedidos grandes, uma IA de outra empresa confere a resposta contra o briefing e
 *     aponta ajustes; a primeira IA reescreve aplicando os ajustes.
 * Tudo é opcional e à prova de falha: se uma etapa não responder, a Aura segue sem ela.
 */
import "server-only";
import { completar, extrairJson } from "./ia-simples";
import { getModel, type AuraModel, type Nivel } from "./models";
import { serverEnv } from "./env";
import { log } from "./log";

export type Pergunta = { pergunta: string; opcoes: string[] };
export type Entendimento = {
  /** Pedido grande (documento, plano, campanha, código, conteúdo longo): ganha revisão. */
  grande: boolean;
  /** Dificuldade real do pedido: escolhe uma IA leve, média ou top no Aura Auto. */
  nivel: Nivel | null;
  /** Uma frase, na língua da pessoa, dizendo o que a Aura entendeu. */
  entendi: string;
  /** Briefing completo para a IA que vai responder (em inglês, que todas seguem melhor). */
  briefing: string;
  /** Critérios que o revisor vai conferir. */
  criterios: string[];
  perguntas: Pergunta[];
  custo: number;
  /** Quem fez a interpretação e quanto gastou: vai para o registro de uso (model_requests) quando a rota devolve só as perguntas. */
  modelo: AuraModel;
  tokensEntrada: number;
  tokensSaida: number;
};
export type Revisao = { nota: number; ajustes: string[]; revisor: AuraModel; custo: number };

const disponivel = () => Boolean(serverEnv().openRouterApiKey);

/** Pedidos curtos e de conversa (oi, obrigado, quanto é 2+2) não passam pela equipe: resposta direta e rápida. */
export function precisaDeEquipe(prompt: string): boolean {
  const t = prompt.trim();
  if (t.length < 18) return false;
  if (/^(oi|olá|ola|bom dia|boa tarde|boa noite|obrigad[oa]|valeu|ok|blz|beleza|hi|hello|thanks?|thank you)\b[\s!.?]*$/i.test(t)) return false;
  return true;
}

const SISTEMA_INTERPRETE = `You are the interpreter on Aura's AI team. People write short, vague requests; your job is to understand what they really want and brief the AI that will answer, so a simple request gets an excellent result.

Return ONLY JSON:
{"nivel": "leve" | "medio" | "top", "grande": boolean, "entendi": string, "briefing": string, "criterios": string[], "perguntas": [{"pergunta": string, "opcoes": string[]}]}

- "nivel": how hard the request really is, so the cheapest AI that does it very well is used. "leve": facts, definitions, chit-chat, translations, spelling, short rewrites, captions, simple math, short how-tos. "medio": everyday work such as emails, posts, summaries, explanations, normal code, ordinary plans. "top": only when a weaker AI would likely get it wrong or shallow: legal or financial analysis, hard debugging or system design, long multi-part deliverables, advanced math or science, high-stakes decisions. When torn between two levels, pick the lower one.
- "grande": true when the person wants something substantial to be built or written (document, plan, strategy, campaign, proposal, contract, course, code/app, long text, list of many items, analysis). false for quick questions, facts, chit-chat, short rewrites.
- "entendi": ONE short sentence in the user's language, starting with a verb, saying what will be delivered (e.g. "Criar um plano de marketing de 90 dias para uma doceria em bairro."). No flattery.
- "briefing": in English, 80-220 words, for the answering AI: the real goal; the likely audience; the best format and structure (sections, tables, steps, code files); the depth and length that fit; tone; the language of the answer (the user's language); reasonable assumptions for anything missing, stated as assumptions; what would make the result excellent instead of generic (concrete numbers, examples, next steps, ready-to-use text). Never change what the user asked for.
- "criterios": 3 to 6 short checks a reviewer can verify (in English).
- "perguntas": ONLY when "grande" is true AND a missing detail would change the result a lot (e.g. the business type, the audience, the platform). At most 3 questions, in the user's language, each with 2 to 4 short tappable options. If reasonable assumptions work, return []. Never ask what the user already said. If the conversation history already answers it, return [].`;

/** Etapa 1: entende o pedido. Devolve null se a IA não responder (a Aura segue com o pedido como veio). */
export async function entenderPedido(p: {
  prompt: string;
  historico: { role: string; content: string }[];
  podePerguntar: boolean;
  signal?: AbortSignal;
}): Promise<Entendimento | null> {
  if (!disponivel()) return null;
  const m = getModel("gpt-mini") ?? getModel("gemini-flash"); // a mais barata: roda em quase toda mensagem
  if (!m) return null;
  const contexto = p.historico
    .slice(-6)
    .map((x) => `${x.role === "user" ? "User" : "Assistant"}: ${x.content.slice(0, 1500)}`)
    .join("\n");
  try {
    const r = await completar({
      modelo: m.openRouterId,
      maxTokens: 900,
      temperatura: 0.2,
      signal: AbortSignal.any([AbortSignal.timeout(12_000), ...(p.signal ? [p.signal] : [])]),
      mensagens: [
        { role: "system", content: SISTEMA_INTERPRETE },
        { role: "user", content: `${contexto ? `Conversation so far:\n${contexto}\n\n` : ""}New request:\n${p.prompt.slice(0, 6000)}` },
      ],
    });
    const j = extrairJson<Record<string, unknown>>(r.texto);
    if (!j || typeof j.briefing !== "string" || j.briefing.trim().length < 30) return null;
    const grande = j.grande === true;
    const perguntas: Pergunta[] =
      grande && p.podePerguntar && Array.isArray(j.perguntas)
        ? j.perguntas
            .map((q) => q as Record<string, unknown>)
            .filter((q) => typeof q.pergunta === "string" && Array.isArray(q.opcoes))
            .slice(0, 3)
            .map((q) => ({
              pergunta: String(q.pergunta).slice(0, 160),
              opcoes: (q.opcoes as unknown[]).filter((o) => typeof o === "string").slice(0, 4).map((o) => String(o).slice(0, 60)),
            }))
            .filter((q) => q.opcoes.length >= 2)
        : [];
    return {
      grande,
      nivel: j.nivel === "leve" || j.nivel === "medio" || j.nivel === "top" ? j.nivel : null,
      entendi: String(j.entendi ?? "").trim().slice(0, 200),
      briefing: j.briefing.trim().slice(0, 2500),
      criterios: Array.isArray(j.criterios) ? j.criterios.filter((c) => typeof c === "string").slice(0, 6).map((c) => String(c).slice(0, 200)) : [],
      perguntas,
      custo: r.custo,
      modelo: m,
      tokensEntrada: r.tokensEntrada,
      tokensSaida: r.tokensSaida,
    };
  } catch (err) {
    if (!p.signal?.aborted) log.warn("equipe_interprete_falhou", { err });
    return null;
  }
}

/** Texto que entra no sistema da IA que responde. */
export function instrucaoDoBriefing(e: Entendimento): string {
  return (
    "\n\nAura's interpreter turned the user's request into this brief. Use it to deliver an excellent, complete result; " +
    "if it conflicts with the user's own words, the user's words win. Do not mention the brief.\n<brief>\n" +
    e.briefing +
    (e.criterios.length ? `\nQuality checks: ${e.criterios.join("; ")}` : "") +
    "\n</brief>" +
    (e.grande ? "\nDeliver the finished work itself (not just an outline or advice on how to do it), ready to use." : "")
  );
}

/** Revisor: uma IA de outra empresa, rápida, para olhar com outros olhos. */
export function escolherRevisor(principal: AuraModel): AuraModel | null {
  for (const id of ["gemini-flash", "claude-haiku", "gpt-mini"]) {
    const m = getModel(id);
    if (m && m.provider !== principal.provider) return m;
  }
  return null;
}

/** Etapa 3: confere a resposta. Ajustes vazios = já está ótima. */
export async function revisarResposta(p: {
  prompt: string;
  entendimento: Entendimento;
  resposta: string;
  revisor: AuraModel;
  signal?: AbortSignal;
}): Promise<Revisao | null> {
  try {
    const r = await completar({
      modelo: p.revisor.openRouterId,
      maxTokens: 700,
      temperatura: 0.1,
      signal: AbortSignal.any([AbortSignal.timeout(25_000), ...(p.signal ? [p.signal] : [])]),
      mensagens: [
        {
          role: "system",
          content:
            'You are the reviewer on Aura\'s AI team. Check a draft answer against the user\'s request and the brief. Be strict but practical: only flag changes that clearly make the result better for the user (missing parts the user needs, factual or logic errors, generic filler instead of concrete content, wrong format, wrong language, not ready to use). Return ONLY JSON: {"nota": integer 1-10, "ajustes": string[]} with at most 6 specific, actionable fixes, each one short and written in the same language as the user request. If the draft is already excellent (nota 9 or 10), return "ajustes": [].',
        },
        {
          role: "user",
          content: `User request:\n${p.prompt.slice(0, 4000)}\n\nBrief:\n${p.entendimento.briefing}\nQuality checks: ${p.entendimento.criterios.join("; ")}\n\nDraft answer:\n${p.resposta.slice(0, 30_000)}`,
        },
      ],
    });
    const j = extrairJson<{ nota?: unknown; ajustes?: unknown }>(r.texto);
    if (!j) return null;
    const nota = Math.max(1, Math.min(10, Math.round(Number(j.nota) || 7)));
    const ajustes = Array.isArray(j.ajustes) ? j.ajustes.filter((a) => typeof a === "string" && a.trim()).slice(0, 6).map((a) => String(a).slice(0, 300)) : [];
    return { nota, ajustes: nota >= 9 ? [] : ajustes, revisor: p.revisor, custo: r.custo };
  } catch (err) {
    if (!p.signal?.aborted) log.warn("equipe_revisor_falhou", { err });
    return null;
  }
}

/** Mensagem que pede a versão final com os ajustes do revisor. */
export function pedidoDeReescrita(ajustes: string[]): string {
  return (
    "A reviewer on Aura's team checked your draft above and asked for these improvements:\n" +
    ajustes.map((a, i) => `${i + 1}. ${a}`).join("\n") +
    "\n\nWrite the complete final answer again from the start, applying every improvement and keeping everything that was already good. " +
    "Same language as before. Output only the final answer, with no preamble and no mention of the review."
  );
}
