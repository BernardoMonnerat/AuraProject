/**
 * Chat de demonstração do site (sem login). Responde em linhas JSON (NDJSON), em tempo real:
 *   {"tipo":"rota", ...}   → a escolha REAL do roteador da Aura (lib/router.ts) e o motivo
 *   {"tipo":"texto","t"}   → pedaços da resposta
 *   {"tipo":"fim", ...}    → tempo, perguntas grátis restantes e de onde veio a resposta
 *
 * Custo controlado:
 * - perguntas sobre a Aura (preço, Pix, planos…) são respondidas pelo FAQ do site, sem IA;
 * - as outras usam a versão ECONÔMICA da IA escolhida (ex.: Claude → Claude Haiku), resposta curta;
 * - limite por visitante (IP; IPv6 por rede /64): por hora na memória e por dia no banco;
 * - teto diário de respostas de IA no banco (uso_visitantes, chave '__demo__'), igual para todos os servidores;
 *   sem a chave de serviço, os dois limites diários ficam na memória. Sem OPENROUTER_API_KEY vira demonstração.
 */
import { routeTask, type TaskCategory } from "@/lib/router";
import { MODELS, modelForTier, type AuraModel } from "@/lib/models";
import { streamCompletion, type ORMessage } from "@/lib/openrouter";
import { hit } from "@/lib/ratelimit";
import { clientIp, isJson, lerJson, sameOrigin } from "@/lib/security";
import { chaveDemo, consumirCota } from "@/lib/visitante";
import { COPY } from "@/lib/landing-copy";
import { base, ehIdioma, idioma, type LangBase as Lang } from "@/lib/idiomas";
import { SEGMENTO_COPY } from "@/lib/segmentos";
import { SEGMENTOS } from "@/lib/rotas";
import { PRECOS, reais } from "@/lib/precos";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Perguntas grátis por visitante por hora e por dia; teto diário de respostas de IA (todos os servidores juntos). */
const LIMITE_HORA = 5;
const LIMITE_DIA = 12;
const TETO_SERVIDOR_DIA = 800; // ~R$ 0,03 cada no pior caso ≈ R$ 24/dia no total
const CHAVE_TETO = "__demo__";
const MAX_MSG = 1200;

const MOTIVO: Record<Lang, Record<TaskCategory, string>> = {
  pt: {
    simple: "Pergunta curta e direta: vai para uma IA rápida e barata.",
    reasoning: "Pede raciocínio em várias etapas: vai para uma IA forte em lógica.",
    coding: "Tem código: vai para a IA mais forte em programação.",
    research: "Pede conhecimento amplo e atual: vai para uma IA de conhecimento geral.",
    creative: "Escrita criativa: vai para a IA com o texto mais natural.",
    long_context: "Texto longo: vai para a IA com mais memória.",
    synthesis: "Juntar respostas: vai para a IA juíza.",
  },
  en: {
    simple: "Short, direct question: goes to a fast, low-cost AI.",
    reasoning: "Needs multi-step reasoning: goes to a logic-strong AI.",
    coding: "Contains code: goes to the strongest coding AI.",
    research: "Needs broad, current knowledge: goes to a general-knowledge AI.",
    creative: "Creative writing: goes to the AI with the most natural prose.",
    long_context: "Long text: goes to the AI with the biggest memory.",
    synthesis: "Merging answers: goes to the judge AI.",
  },
};

/** Versão econômica de uma IA (mesma empresa), como o app faz depois da cota. */
function economica(m: AuraModel): AuraModel {
  if (!m.premium) return m;
  return MODELS.find((x) => !x.premium && x.provider === m.provider) ?? modelForTier("fast");
}

/** Fatos da Aura que o assistente pode usar. Gerados do mesmo texto do site: nunca divergem. */
function fatos(lang: Lang): string {
  const t = COPY[lang];
  return [
    t.what.answer,
    `Pro: ${reais(PRECOS.pro.mensal, lang)}/mês (${reais(PRECOS.pro.anualPorMes, lang)}/mês no anual). Business: ${reais(PRECOS.business.mensal, lang)} por pessoa/mês (${reais(PRECOS.business.anualPorMes, lang)} no anual). Grátis para começar.`,
    ...t.pricing.tiers.map((p) => `${p.name}: ${p.items.join("; ")}`),
    ...t.diff.cards.map((c) => `${c.title}: ${c.body}`),
    ...t.faq.items.map((f) => `${f.q} ${f.a}`),
  ].join("\n");
}

// ---- Respostas sobre a Aura sem IA: procura a pergunta frequente mais parecida ----
const norm = (s: string) => s.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9 ]/g, " ");
const VAZIAS = new Set("a o as os de da do das dos e em um uma para por com que qual quais como e é eu me meu minha voce a aura tem posso pode existe sim nao isso esse essa ter ser vai faz the is to of and do does how what can i my you your for in on it".split(" "));
const palavras = (s: string) => norm(s).split(/\s+/).filter((w) => w.length > 2 && !VAZIAS.has(w));
const SOBRE_AURA = /\b(aura|prec|custa|custo|plano|planos|pix|cartao|assin|cancel|garanti|reembols|devolv|gratis|pagar|pagamento|cobr|nota fiscal|privacidade|free|price|pricing|cost|plan|subscri|cancel|refund|guarantee|business|pay|billing|privacy)/;

function respostaDoFaq(pergunta: string, lang: Lang): string | null {
  const n = norm(pergunta);
  if (!SOBRE_AURA.test(n)) return null;
  const itens = [...COPY[lang].faq.items, ...SEGMENTOS.flatMap((s) => SEGMENTO_COPY[lang][s].faq)];
  const p = new Set(palavras(pergunta));
  let melhor: { a: string; pontos: number } | null = null;
  for (const f of itens) {
    const pontos = palavras(f.q).filter((w) => p.has(w)).length * 2 + palavras(f.a).filter((w) => p.has(w)).length * 0.25;
    if (!melhor || pontos > melhor.pontos) melhor = { a: f.a, pontos };
  }
  return melhor && melhor.pontos >= 2 ? melhor.a : null;
}

function demonstracao(lang: Lang, ideal: AuraModel): string {
  return lang === "pt"
    ? `Esta é a demonstração do site, então não chamei a IA agora. Na sua conta, essa pergunta seria respondida pelo **${ideal.label}** (${ideal.providerLabel}), e você veria aqui a resposta completa, com o Raio-X de tempo e custo.\n\nCrie sua conta grátis para conversar de verdade, comparar até 3 IAs lado a lado e ver quando elas discordam.`
    : `This is the site demo, so I didn't call the AI just now. In your account, this question would be answered by **${ideal.label}** (${ideal.providerLabel}), and you'd see the full answer here with the time-and-cost X-ray.\n\nCreate your free account to chat for real, compare up to 3 AIs side by side and see when they disagree.`;
}

function erro(status: number, mensagem: string) {
  return Response.json({ erro: mensagem }, { status });
}

export async function POST(req: Request) {
  if (!sameOrigin(req)) return erro(403, "forbidden");
  if (!isJson(req)) return erro(400, "invalid");
  const leitura = await lerJson(req, 16_000);
  if (!leitura.ok) return erro(400, "invalid");
  const c = (leitura.dados ?? {}) as { lang?: unknown; mensagens?: unknown };
  // Idioma da página (qualquer um de lib/idiomas.ts). Textos fixos em pt/en; a IA responde no idioma da página.
  const codigo = typeof c.lang === "string" && ehIdioma(c.lang) ? c.lang : "pt";
  const lang: Lang = base(codigo);
  const nomeIdioma = codigo === "en" ? "English" : new Intl.DisplayNames(["en"], { type: "language" }).of(idioma(codigo).tag) ?? "English";
  if (!Array.isArray(c.mensagens) || c.mensagens.length === 0 || c.mensagens.length > 8) return erro(400, "invalid");
  const historico: ORMessage[] = [];
  for (const m of c.mensagens as { role?: unknown; content?: unknown }[]) {
    if ((m.role !== "user" && m.role !== "assistant") || typeof m.content !== "string") return erro(400, "invalid");
    historico.push({ role: m.role, content: m.content.slice(0, MAX_MSG) });
  }
  const ultima = historico[historico.length - 1];
  if (ultima.role !== "user" || !ultima.content.trim()) return erro(400, "invalid");

  const ip = clientIp(req);
  const hora = hit(`demo-h:${ip}`, LIMITE_HORA, 3_600_000);
  if (!hora.ok) return erro(429, "limite");
  // Por dia: no banco (vale entre servidores e reinícios). A memória segue como segunda trava e dá o "restantes".
  const dia = hit(`demo-d:${ip}`, LIMITE_DIA, 86_400_000);
  if (!dia.ok || !(await consumirCota(chaveDemo(ip), LIMITE_DIA))) return erro(429, "limite");
  const restantes = Math.min(hora.remaining, dia.remaining);

  const decisao = routeTask({ prompt: ultima.content, conversation: historico.slice(0, -1), requestedMode: "auto" });
  const ideal = decisao.model;
  const usado = economica(ideal);
  const faq = respostaDoFaq(ultima.content, lang);
  const temChave = Boolean(process.env.OPENROUTER_API_KEY?.trim());
  const servidorOk = faq || !temChave ? true : await consumirCota(CHAVE_TETO, TETO_SERVIDOR_DIA);
  const fonte: "faq" | "ia" | "demo" = faq ? "faq" : temChave && servidorOk ? "ia" : "demo";

  const enc = new TextEncoder();
  const inicio = Date.now();
  const stream = new ReadableStream({
    async start(ctrl) {
      const enviar = (o: object) => ctrl.enqueue(enc.encode(JSON.stringify(o) + "\n"));
      enviar({
        tipo: "rota",
        motivo: fonte === "faq" ? (lang === "pt" ? "Pergunta sobre a Aura: resposta direto da nossa central de dúvidas." : "Question about Aura: answered straight from our help center.") : MOTIVO[lang][decisao.category],
        ideal: { nome: ideal.label, empresa: ideal.providerLabel },
        usado: fonte === "ia" ? { nome: usado.label, empresa: usado.providerLabel } : null,
        fonte,
      });
      const pedacos = async (texto: string) => {
        for (const p of texto.match(/\S+\s*/g) ?? []) {
          enviar({ tipo: "texto", t: p });
          await new Promise((r) => setTimeout(r, 18));
        }
      };
      let custo = 0;
      try {
        if (fonte === "faq") await pedacos(faq!);
        else if (fonte === "demo") await pedacos(demonstracao(lang, ideal));
        else {
          const sistema =
            (lang === "pt"
              ? "Você é a Aura, assistente de IA brasileira, conversando com um visitante no site. Responda em português do Brasil, de forma útil, clara e curta (no máximo 180 palavras). Se perguntarem sobre a Aura, use SOMENTE os fatos abaixo; se não souber, diga que a pessoa pode ver em Preços ou criar uma conta grátis. Nunca invente recursos, preços ou promoções.\n\nFatos da Aura:\n"
              : `You are Aura, a Brazilian AI assistant, chatting with a visitor on the website. Answer in ${nomeIdioma}, helpfully, clearly and briefly (180 words max). If asked about Aura, use ONLY the facts below; if unsure, point them to Pricing or a free account. Never invent features, prices or promotions.\n\nAura facts:\n`) + fatos(lang);
          for await (const ev of streamCompletion({ model: usado.openRouterId, messages: [{ role: "system", content: sistema }, ...historico], maxTokens: 450, signal: req.signal })) {
            if (ev.type === "delta") enviar({ tipo: "texto", t: ev.text });
            else if (ev.type === "usage") custo = Number(ev.usage.cost ?? 0);
          }
        }
      } catch {
        await pedacos(demonstracao(lang, ideal));
      }
      enviar({ tipo: "fim", ms: Date.now() - inicio, restantes, custoUsd: custo });
      ctrl.close();
    },
  });
  return new Response(stream, { headers: { "Content-Type": "application/x-ndjson; charset=utf-8", "Cache-Control": "no-store" } });
}
