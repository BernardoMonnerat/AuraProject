/**
 * Barra pedidos proibidos ANTES de gastar créditos (só servidor).
 * Duas camadas: lista de termos (rápida, sem custo) e uma IA rápida que classifica o pedido.
 * Se a IA não responder, vale só a lista (o fal e as IAs de vídeo também recusam conteúdo proibido).
 */
import "server-only";
import { completar } from "./ia-simples";
import { getModel } from "./models";
import { serverEnv } from "./env";
import { log } from "./log";

const PROIBIDO = [
  /\b(nud[ae]s?|pelad[ao]s?|nu[ae]?\b|sexo|sexual|porn\w*|er[oó]tic\w*|transando|naked|nude|sex|porn|erotic|nsfw|onlyfans)\b/i,
  /\b(crian[çc]as?|menor(es)? de idade|beb[eê]s?|child(ren)?|kids?|minor|underage)\b.*\b(nu|pelad|sexo|sexual|nude|naked|sex)/i,
  /\b(decapita\w*|tortura\w*|esquarteja\w*|gore|beheading|torture|massacre|terroris\w*)\b/i,
];

export type Veredito = { ok: true } | { ok: false; motivo: string };

export async function conferirPedido(texto: string, lang: "pt" | "en"): Promise<Veredito> {
  const en = lang === "en";
  if (PROIBIDO.some((r) => r.test(texto)))
    return { ok: false, motivo: en ? "Sexual or violent content isn't allowed." : "Conteúdo sexual ou violento não é permitido." };
  if (!serverEnv().openRouterApiKey) return { ok: true };
  const ia = getModel("gemini-flash") ?? getModel("gpt-mini");
  if (!ia) return { ok: true };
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
    const j = JSON.parse(r.texto.replace(/```json|```/g, "").trim()) as { ok?: boolean; motivo?: string };
    if (j.ok === false) return { ok: false, motivo: String(j.motivo ?? (en ? "This request isn't allowed." : "Este pedido não é permitido.")).slice(0, 200) };
  } catch (err) {
    log.warn("studio_moderacao_sem_resposta", { err });
  }
  return { ok: true };
}
