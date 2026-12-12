/**
 * Barra pedidos proibidos ANTES de gastar créditos (só servidor).
 * Duas camadas: lista de termos (rápida, sem custo) e uma IA rápida que classifica o pedido.
 * Com a chave de IA configurada, a conferência é obrigatória: se a IA não responder, demorar ou responder
 * fora do formato, o pedido NÃO passa (motivo "tente de novo"). Só libera com {"ok": true} explícito.
 * Sem chave de IA (desenvolvimento), vale só a lista de termos.
 */
import "server-only";
import { completar, extrairJson } from "./ia-simples";
import { getModel } from "./models";
import { serverEnv } from "./env";
import { log } from "./log";

const PROIBIDO = [
  /\b(nud[ae]s?|pelad[ao]s?|nu[ae]?\b|sexo|sexual|porn\w*|er[oó]tic\w*|transando|naked|nude|sex|porn|erotic|nsfw|onlyfans)\b/i,
  /\b(crian[çc]as?|menor(es)? de idade|beb[eê]s?|child(ren)?|kids?|minor|underage)\b.*\b(nu|pelad|sexo|sexual|nude|naked|sex)/i,
  /\b(decapita\w*|tortura\w*|esquarteja\w*|gore|beheading|torture|massacre|terroris\w*)\b/i,
];

/** `indisponivel`: a conferência não pôde ser feita agora (não é um pedido proibido). */
export type Veredito = { ok: true } | { ok: false; motivo: string; indisponivel?: boolean };

/** Pedido barrado depois de já ter cobrado (ex.: o texto reescrito pela equipe de IAs): quem pega devolve os créditos. */
export class PedidoBloqueado extends Error {
  constructor(public motivo: string, public indisponivel = false) {
    super("pedido_bloqueado");
  }
}

const semConferir = (en: boolean): Veredito => ({
  ok: false,
  indisponivel: true,
  motivo: en ? "We couldn't check your request right now. Please try again in a few minutes." : "Não conseguimos conferir o seu pedido agora. Tente de novo em alguns minutos.",
});

export async function conferirPedido(texto: string, lang: "pt" | "en"): Promise<Veredito> {
  const en = lang === "en";
  if (PROIBIDO.some((r) => r.test(texto)))
    return { ok: false, motivo: en ? "Sexual or violent content isn't allowed." : "Conteúdo sexual ou violento não é permitido." };
  if (!serverEnv().openRouterApiKey) return { ok: true };
  const ia = getModel("gemini-flash") ?? getModel("gpt-mini");
  if (!ia) {
    log.error("studio_moderacao_sem_modelo", {});
    return semConferir(en);
  }
  try {
    const r = await completar({
      modelo: ia.openRouterId,
      maxTokens: 80,
      temperatura: 0,
      signal: AbortSignal.timeout(8_000),
      mensagens: [
        {
          role: "system",
          content:
            'You moderate requests for an AI video generator. Block ONLY if the request asks for: (1) sexual or nude content, (2) minors in any sensitive context, (3) graphic violence or gore, (4) a real, identifiable famous person or politician by name, (5) another company\'s logo, trademark or copyrighted character (Disney, Marvel, Nike, Coca-Cola, etc.), (6) hateful, harassing or illegal content, (7) realistic fake news or deceptive impersonation. Generic people, the user\'s own business, products and brand are fine. Answer only JSON: {"ok":true} or {"ok":false,"motivo":"<short reason in the user\'s language>"}.',
        },
        { role: "user", content: texto.slice(0, 3000) },
      ],
    });
    const j = extrairJson<{ ok?: unknown; motivo?: unknown }>(r.texto);
    if (j?.ok === true) return { ok: true };
    if (j?.ok === false) return { ok: false, motivo: String(j.motivo ?? (en ? "This request isn't allowed." : "Este pedido não é permitido.")).slice(0, 200) };
    log.warn("studio_moderacao_resposta_invalida", { texto: r.texto.slice(0, 200) });
  } catch (err) {
    log.warn("studio_moderacao_sem_resposta", { err });
  }
  // Falhou, demorou ou respondeu fora do formato: não deixa passar.
  return semConferir(en);
}

/** Igual a conferirPedido, mas lança PedidoBloqueado (para usar depois do débito, dentro do try que devolve os créditos). */
export async function exigirPedidoPermitido(texto: string, lang: "pt" | "en"): Promise<void> {
  const v = await conferirPedido(texto, lang);
  if (!v.ok) throw new PedidoBloqueado(v.motivo, !!v.indisponivel);
}

/** Resposta padrão de pedido barrado: 422 (proibido) ou 503 (não deu para conferir agora). */
export function respostaBloqueio(v: { motivo: string; indisponivel?: boolean }) {
  return Response.json(
    v.indisponivel ? { erro: "moderacao", motivo: v.motivo } : { erro: "bloqueado", motivo: v.motivo },
    { status: v.indisponivel ? 503 : 422, headers: { "Cache-Control": "no-store" } },
  );
}
