import type { NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { getModel } from "@/lib/models";
import { OpenRouterError } from "@/lib/openrouter";
import { completar, extrairJson } from "@/lib/ia-simples";
import { hit } from "@/lib/ratelimit";
import { sameOrigin, isJson, lerJson, clientIp } from "@/lib/security";
import { isRecord } from "@/lib/validate";
import { situacaoVisitante, somarCustoVisitante, somarCustoGratis } from "@/lib/visitante";
import { planoDaConta } from "@/lib/plano-conta";
import { limitesDaConta, limitesDeRitmo } from "@/app/api/chat/limites";
import { log } from "@/lib/log";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

/**
 * Alerta de divergência: depois do Comparar, uma IA rápida e barata lê as 2 ou 3 respostas
 * e aponta onde elas discordam (números, fatos, recomendações). Custa ~US$ 0,001 por checagem.
 * Com conta: passa pelas mesmas checagens do chat (plano, pedidos e gasto do dia, teto do mês, por minuto,
 * simultâneos, teto do plano grátis) e conta como um pedido. Sem conta: regras de visitante.
 * Resposta: { nivel: "concordam"|"parcial"|"divergem", resumo, pontos: [{ tema, posicoes: [{ modelo, diz }] }], conferir }
 */
export type Divergencia = {
  nivel: "concordam" | "parcial" | "divergem";
  resumo: string;
  pontos: { tema: string; posicoes: { modelo: string; diz: string }[] }[];
  conferir: string;
};

const JUIZ = getModel("gemini-flash") ?? getModel("gpt-mini")!;
const MAX_RESPOSTA = 5_000;

function erro(code: string, status: number) {
  return Response.json({ error: { code } }, { status, headers: { "Cache-Control": "no-store" } });
}

export async function POST(req: NextRequest) {
  const ip = clientIp(req);
  if (!sameOrigin(req)) return erro("forbidden", 403);
  if (!isJson(req)) return erro("invalid", 415);
  if (!hit(`divergencia:${ip}`, 10, 60_000).ok) return erro("slow_down", 429);

  const corpo = await lerJson(req, 64_000);
  if (!corpo.ok) return erro("invalid", corpo.status);
  const raw = corpo.dados;
  if (!isRecord(raw) || typeof raw.pergunta !== "string" || !Array.isArray(raw.respostas)) return erro("invalid", 400);
  const lang = raw.lang === "en" ? "en" : "pt";
  const respostas = raw.respostas
    .filter((r): r is { modelo: string; texto: string } => isRecord(r) && typeof r.modelo === "string" && typeof r.texto === "string" && r.texto.trim().length > 0)
    .slice(0, 3)
    .map((r) => ({ modelo: r.modelo.slice(0, 40), texto: r.texto.slice(0, MAX_RESPOSTA) }));
  if (respostas.length < 2) return erro("invalid", 400);

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser().catch(() => ({ data: { user: null } }));
  let gratis = false;
  if (!user) {
    const s = await situacaoVisitante(ip);
    if (s.bloqueio) return erro("guest_limit", 429);
  } else {
    // As mesmas regras do chat, lidas do banco (nunca do navegador).
    const conta = await planoDaConta(supabase, user.id);
    if (conta.erroTabela) return erro("service_unavailable", 503);
    gratis = conta.id === "free";
    const { bloqueio } = await limitesDaConta(supabase, user.id, conta);
    const ritmo = bloqueio ? null : await limitesDeRitmo(supabase, createAdminClient(), user.id, conta.limites, false);
    const b = bloqueio ?? ritmo;
    if (b) return erro(b.code, b.status);
  }

  const idioma = lang === "en" ? "English" : "Brazilian Portuguese";
  const sistema =
    "You compare answers from different AI models to the same question and find REAL disagreements: different numbers, facts, dates, " +
    "names, legal or technical claims, or opposite recommendations. Ignore differences of style, length, order or wording. " +
    `Write every text field in ${idioma}, short and plain (max 25 words each). Reply ONLY with JSON in this shape: ` +
    '{"nivel":"concordam|parcial|divergem","resumo":"one sentence","pontos":[{"tema":"what they disagree about","posicoes":[{"modelo":"model name","diz":"what it says"}]}],"conferir":"what the person should double-check, or empty"}. ' +
    'Use "concordam" when there is no relevant disagreement (pontos = []), "parcial" for minor ones, "divergem" when a key fact or recommendation conflicts. At most 4 pontos.';
  const usuario =
    `Question:\n${raw.pergunta.toString().slice(0, 3_000)}\n\n` + respostas.map((r) => `### ${r.modelo}\n${r.texto}`).join("\n\n");

  try {
    const r = await completar({ modelo: JUIZ.openRouterId, mensagens: [{ role: "system", content: sistema }, { role: "user", content: usuario }], maxTokens: 700, signal: req.signal });
    const j = extrairJson<Divergencia>(r.texto);
    if (!j || !["concordam", "parcial", "divergem"].includes(j.nivel)) throw new OpenRouterError(502, "invalid json", "provider_error");
    const nomes = new Set(respostas.map((x) => x.modelo));
    const limpo: Divergencia = {
      nivel: j.nivel,
      resumo: String(j.resumo ?? "").slice(0, 300),
      pontos: (Array.isArray(j.pontos) ? j.pontos : []).slice(0, 4).map((p) => ({
        tema: String(p?.tema ?? "").slice(0, 200),
        posicoes: (Array.isArray(p?.posicoes) ? p.posicoes : []).filter((x) => nomes.has(String(x?.modelo))).slice(0, 3).map((x) => ({ modelo: String(x.modelo), diz: String(x?.diz ?? "").slice(0, 300) })),
      })),
      conferir: String(j.conferir ?? "").slice(0, 300),
    };
    if (limpo.nivel === "concordam") limpo.pontos = [];

    // Custo entra na conta de quem pediu
    if (user) {
      const admin = createAdminClient();
      const linha = { user_id: user.id, kind: "divergencia", requested_mode: JUIZ.id, route_category: "synthesis", provider: JUIZ.provider, model: JUIZ.openRouterId, prompt_tokens: r.tokensEntrada, completion_tokens: r.tokensSaida, estimated_cost: r.custo, status: "ok" };
      const { error } = await (admin ?? supabase).from("model_requests").insert(linha);
      if (error) log.warn("divergencia_registro_falhou", { err: error });
      if (gratis) await somarCustoGratis(r.custo).catch((err) => log.error("teto_gratis_soma_falhou", { err }));
    } else await somarCustoVisitante(ip, r.custo);

    return Response.json(limpo, { headers: { "Cache-Control": "no-store" } });
  } catch (err) {
    const code = err instanceof OpenRouterError ? err.code : "failed";
    if (code !== "stopped") log.warn("divergencia_falhou", { code });
    return erro(code, code === "not_configured" ? 503 : 502);
  }
}
