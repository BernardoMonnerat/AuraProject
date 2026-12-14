import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { getModel } from "@/lib/models";
import { OpenRouterError, streamCompletion, type ORMessage } from "@/lib/openrouter";
import { serverEnv } from "@/lib/env";
import { hit } from "@/lib/ratelimit";
import { sameOrigin, isJson, lerJson, clientIp } from "@/lib/security";
import { isRecord } from "@/lib/validate";
import { planoDaConta } from "@/lib/plano-conta";
import { somarCustoGratis } from "@/lib/visitante";
import { limitesDaConta, limitesDeRitmo } from "@/app/api/chat/limites";
import { arquivosValidos, LIMITES_CODE, tamanhoProjeto, type Arquivos } from "@/lib/code";
import { instrucoes, respostaDemo } from "@/lib/code-servidor";
import { log } from "@/lib/log";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 300;

/** Até quanto de projeto vai para a IA de uma vez (~50 mil tokens). Acima disso, pedimos para dividir. */
const MAX_PROJETO_IA = 200_000;

const erro = (code: string, status: number) => Response.json({ erro: code }, { status, headers: { "Cache-Control": "no-store" } });
const linha = (o: unknown) => new TextEncoder().encode(JSON.stringify(o) + "\n");

function chaveIa() {
  try {
    return serverEnv().openRouterApiKey;
  } catch {
    return null;
  }
}

/** O projeto inteiro em texto, para a IA ler. */
function projetoEmTexto(a: Arquivos) {
  const nomes = Object.keys(a).sort();
  if (!nomes.length) return "The project is empty: create it from scratch.";
  return `Current project files (${nomes.length}):\n` + nomes.map((n) => `<arquivo caminho="${n}">\n${a[n]}</arquivo>`).join("\n");
}

/**
 * Pedido ao Aura Code: { pedido, arquivos, conversa: [{ papel, texto }], lang, aberto? }.
 * Responde em linhas JSON: { t: "texto", d } enquanto a IA escreve e { t: "fim", modelo } no final, ou { t: "erro", code }.
 * Mesmas regras do chat (plano, cotas do dia e do mês, ritmo); o custo entra no registro com kind "code".
 * IA: Claude Fable (id "claude-sonnet") nos planos pagos (cai para o Claude Haiku quando a cota das IAs top do mês acaba) e Claude Haiku no grátis.
 */
export async function POST(req: Request) {
  const ip = clientIp(req);
  if (!sameOrigin(req)) return erro("origem", 403);
  if (!isJson(req)) return erro("formato", 415);
  if (!hit(`code-ia:${ip}`, 12, 60_000).ok) return erro("devagar", 429);

  const corpo = await lerJson(req, LIMITES_CODE.bytesProjeto + 80_000);
  if (!corpo.ok || !isRecord(corpo.dados)) return erro("pedido", corpo.ok ? 400 : corpo.status);
  const raw = corpo.dados;
  const pedido = typeof raw.pedido === "string" ? raw.pedido.trim().slice(0, LIMITES_CODE.pedido) : "";
  if (!pedido) return erro("pedido", 400);
  const arquivos = arquivosValidos(raw.arquivos ?? {});
  if (!arquivos) return erro("arquivos", 400);
  if (tamanhoProjeto(arquivos) > MAX_PROJETO_IA) return erro("projeto_grande", 413);
  const en = raw.lang === "en";
  const aberto = typeof raw.aberto === "string" && arquivos[raw.aberto] !== undefined ? raw.aberto : null;
  const conversa = (Array.isArray(raw.conversa) ? raw.conversa : [])
    .filter(isRecord)
    .slice(-LIMITES_CODE.conversaParaIa)
    .map((m) => ({ role: m.papel === "aura" ? ("assistant" as const) : ("user" as const), content: String(m.texto ?? "").slice(0, 2_000) }))
    .filter((m) => m.content);

  // Sem chave da IA: demonstração (escreve uma resposta pronta aos poucos, como a IA faria).
  if (!chaveIa()) {
    const texto = respostaDemo(pedido, arquivos, en);
    const stream = new ReadableStream({
      async start(c) {
        for (let i = 0; i < texto.length; i += 90) {
          c.enqueue(linha({ t: "texto", d: texto.slice(i, i + 90) }));
          await new Promise((r) => setTimeout(r, 25));
        }
        c.enqueue(linha({ t: "fim", modelo: "demo", demo: true }));
        c.close();
      },
    });
    return new Response(stream, { headers: { "Content-Type": "application/x-ndjson; charset=utf-8", "Cache-Control": "no-store" } });
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser().catch(() => ({ data: { user: null } }));
  if (!user) return erro("conta", 401);
  const conta = await planoDaConta(supabase, user.id);
  if (conta.erroTabela) return erro("servico", 503);
  const { bloqueio, monthCost } = await limitesDaConta(supabase, user.id, conta);
  const admin = createAdminClient();
  const ritmo = bloqueio ? null : await limitesDeRitmo(supabase, admin, user.id, conta.limites, null);
  const b = bloqueio ?? ritmo;
  if (b) return erro(b.code, b.status);

  const topo = conta.limites.premiumModels && monthCost < conta.limites.monthlyPremiumUsd;
  const modelo = (topo ? getModel("claude-sonnet") : getModel("claude-haiku")) ?? getModel("gpt-mini")!;
  const idioma = en ? "English" : "Brazilian Portuguese";
  const mensagens: ORMessage[] = [
    { role: "system", content: instrucoes(idioma) },
    ...conversa,
    { role: "user", content: `${projetoEmTexto(arquivos)}\n\n${aberto ? `(The person is looking at ${aberto}.)\n\n` : ""}Request:\n${pedido}` },
  ];

  const stream = new ReadableStream({
    async start(c) {
      let custo = 0;
      let entrada = 0;
      let saida = 0;
      let status = "ok";
      try {
        for await (const ev of streamCompletion({ model: modelo.openRouterId, messages: mensagens, maxTokens: topo ? 16_000 : 8_000, temperature: 0.3, signal: req.signal })) {
          if (ev.type === "delta") c.enqueue(linha({ t: "texto", d: ev.text }));
          else if (ev.type === "usage") {
            custo = typeof ev.usage.cost === "number" ? ev.usage.cost : 0;
            entrada = ev.usage.prompt_tokens ?? 0;
            saida = ev.usage.completion_tokens ?? 0;
          }
        }
        c.enqueue(linha({ t: "fim", modelo: modelo.id }));
      } catch (err) {
        const code = err instanceof OpenRouterError ? err.code : "falhou";
        status = code === "stopped" ? "parado" : "error";
        if (code !== "stopped") log.warn("code_ia_falhou", { code });
        try {
          c.enqueue(linha({ t: "erro", code }));
        } catch {
          /* o navegador já fechou */
        }
      } finally {
        // Custo na conta de quem pediu (mesma tabela e cota do chat).
        const r = { user_id: user.id, kind: "code", requested_mode: modelo.id, route_category: "coding", provider: modelo.provider, model: modelo.openRouterId, prompt_tokens: entrada, completion_tokens: saida, estimated_cost: custo, status };
        const { error } = await (admin ?? supabase).from("model_requests").insert(r);
        if (error) log.warn("code_registro_falhou", { err: error });
        if (conta.id === "free" && custo > 0) await somarCustoGratis(custo).catch(() => {});
        try {
          c.close();
        } catch {
          /* já fechado */
        }
      }
    },
  });
  return new Response(stream, { headers: { "Content-Type": "application/x-ndjson; charset=utf-8", "Cache-Control": "no-store" } });
}
