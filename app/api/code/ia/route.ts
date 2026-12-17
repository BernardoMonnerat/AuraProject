import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { getModel, nivelDaIa, type AuraModel, type Nivel } from "@/lib/models";
import { nivelDaTarefa } from "@/lib/router";
import { OpenRouterError, streamCompletion, type ORMessage } from "@/lib/openrouter";
import { serverEnv } from "@/lib/env";
import { hit } from "@/lib/ratelimit";
import { sameOrigin, isJson, lerJson, clientIp } from "@/lib/security";
import { isRecord } from "@/lib/validate";
import { planoDaConta } from "@/lib/plano-conta";
import { somarCustoGratis } from "@/lib/visitante";
import { limitesDaConta, limitesDeRitmo } from "@/app/api/chat/limites";
import { ARQUIVO_REGRAS, arquivosValidos, ehImagem, LIMITES_CODE, tamanhoTexto, type Arquivos } from "@/lib/code";
import { ESTILOS, IA_CODIGO } from "@/lib/atelier";
import { instrucoes, instrucoesDiretor, respostaDemo, type ModoCode } from "@/lib/code-servidor";
import { completar } from "@/lib/ia-simples";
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

/** O projeto inteiro em texto, para a IA ler. Fotos vão só pelo nome (o conteúdo não serve para a IA). */
function projetoEmTexto(a: Arquivos) {
  const nomes = Object.keys(a).sort();
  if (!nomes.length) return "The project is empty: create it from scratch.";
  const fotos = nomes.filter(ehImagem);
  const texto = nomes.filter((n) => !ehImagem(n));
  return (
    `Current project files (${nomes.length}):\n` +
    texto.map((n) => `<arquivo caminho="${n}">\n${a[n]}</arquivo>`).join("\n") +
    (fotos.length ? `\nThe person's photos in the project (use these paths): ${fotos.join(", ")}` : "")
  );
}

const ESCOLHIVEIS = new Set<string>(Object.values(IA_CODIGO).flat());

/**
 * Aura Auto no Atelier: conversar e pedidos pequenos vão para uma IA leve; criar e mudar o site, para uma intermediária;
 * sistemas grandes, ou quando a mesma correção falhou, para a top. A pessoa também pode escolher a IA.
 */
function nivelDoPedido(pedido: string, modo: ModoCode, vazio: boolean, tentativa: boolean): Nivel {
  if (tentativa) return "top";
  // A primeira versão do site é a que mais importa: sai da IA top (o diretor criativo já planejou tudo).
  if (vazio && modo === "criar") return "top";
  if (modo === "conversar") return "leve";
  const n = nivelDaTarefa(pedido, "coding");
  if (n === "top" || /\b(sistema|painel|admin|loja|login|agenda|agendamento|kanban|dashboard|system|store|booking)\b/i.test(pedido) && pedido.length > 280) return "top";
  if (!vazio && pedido.length < 70 && /\b(cor|cores|fonte|texto|título|titulo|botão|botao|tamanho|maior|menor|negrito|color|font|text|title|button|bigger|smaller|bold)\b/i.test(pedido)) return "leve";
  return "medio";
}

/** Até 3 fotos, cada uma até ~1,4 MB em data:image (o navegador já reduz antes). */
function fotosValidas(x: unknown): string[] {
  if (!Array.isArray(x)) return [];
  return x.filter((f): f is string => typeof f === "string" && f.length < 1_400_000 && /^data:image\/(webp|png|jpeg);base64,[A-Za-z0-9+/]+=*$/.test(f)).slice(0, 3);
}

/**
 * Pedido ao Atelier: { pedido, arquivos, conversa: [{ papel, texto }], lang, aberto?, modo?, ia?, fotos?, selecionado?, estilo?, tentativa? }.
 * Responde em linhas JSON: { t: "texto", d } enquanto a IA escreve e { t: "fim", modelo } no final, ou { t: "erro", code }.
 * Mesmas regras do chat (plano, cotas do dia e do mês, ritmo); o custo entra no registro com kind "code".
 * IA: Aura Auto escolhe leve, intermediária ou top pelo pedido (nivelDoPedido), ou a que a pessoa escolheu. As premium
 * só com plano pago e cota do mês; sem cota, cai para a leve da mesma empresa. Resposta cortada por tamanho continua sozinha (até 2 vezes).
 */
export async function POST(req: Request) {
  const ip = clientIp(req);
  if (!sameOrigin(req)) return erro("origem", 403);
  if (!isJson(req)) return erro("formato", 415);
  if (!hit(`code-ia:${ip}`, 12, 60_000).ok) return erro("devagar", 429);

  const corpo = await lerJson(req, LIMITES_CODE.bytesProjeto + 4_400_000);
  if (!corpo.ok || !isRecord(corpo.dados)) return erro("pedido", corpo.ok ? 400 : corpo.status);
  const raw = corpo.dados;
  const pedido = typeof raw.pedido === "string" ? raw.pedido.trim().slice(0, LIMITES_CODE.pedido) : "";
  if (!pedido) return erro("pedido", 400);
  const arquivos = arquivosValidos(raw.arquivos ?? {});
  if (!arquivos) return erro("arquivos", 400);
  if (tamanhoTexto(arquivos) > MAX_PROJETO_IA) return erro("projeto_grande", 413);
  const en = raw.lang === "en";
  const modo: ModoCode = raw.modo === "planejar" || raw.modo === "conversar" ? raw.modo : "criar";
  const fotos = fotosValidas(raw.fotos);
  const tentativa = raw.tentativa === true;
  const estilo = ESTILOS.find((e) => e.id === raw.estilo);
  const selecionado = typeof raw.selecionado === "string" ? raw.selecionado.slice(0, 900) : "";
  const escolhida = typeof raw.ia === "string" && ESCOLHIVEIS.has(raw.ia) ? getModel(raw.ia) : undefined;
  const aberto = typeof raw.aberto === "string" && arquivos[raw.aberto] !== undefined ? raw.aberto : null;
  const conversa = (Array.isArray(raw.conversa) ? raw.conversa : [])
    .filter(isRecord)
    .slice(-LIMITES_CODE.conversaParaIa)
    .map((m) => ({ role: m.papel === "aura" ? ("assistant" as const) : ("user" as const), content: String(m.texto ?? "").slice(0, 2_000) }))
    .filter((m) => m.content);

  // Sem chave da IA: demonstração (escreve uma resposta pronta aos poucos, como a IA faria).
  if (!chaveIa()) {
    const texto = respostaDemo(pedido, arquivos, en, modo);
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

  const podeTop = conta.limites.premiumModels && monthCost < conta.limites.monthlyPremiumUsd;
  const vazio = Object.keys(arquivos).length === 0;
  const nivel: Nivel = escolhida ? nivelDaIa(escolhida) : nivelDoPedido(pedido, modo, vazio, tentativa);
  let modelo: AuraModel = escolhida ?? getModel(IA_CODIGO[nivel][0])!;
  if (modelo.premium && !podeTop) {
    // Escolha manual de IA premium sem plano: avisa. No Auto, segue com a leve da mesma empresa.
    if (escolhida) return erro(conta.limites.premiumModels ? "premium_quota" : "plan_required", 403);
    modelo = getModel(modelo.provider === "openai" ? "gpt-mini" : "claude-haiku")!;
  }
  const idioma = en ? "English" : "Brazilian Portuguese";
  const regras = arquivos[ARQUIVO_REGRAS]?.trim();
  const extras = [
    regras ? `The owner's standing rules for this project (from ${ARQUIVO_REGRAS}), always follow them:\n${regras.slice(0, 4_000)}` : "",
    estilo && vazio ? `Visual direction chosen by the person: ${estilo.ia}.` : "",
    selecionado ? `The person selected this element in the preview, so the request is about it (find it in the files and change only what they asked):\n${selecionado}` : "",
    aberto ? `(The person is looking at ${aberto}.)` : "",
    fotos.length ? `The person attached ${fotos.length} image(s) as reference (a design to imitate, a screenshot of a problem, or a photo to describe).` : "",
  ].filter(Boolean);
  const mensagens: ORMessage[] = [
    { role: "system", content: instrucoes(idioma, modo) },
    ...conversa,
    { role: "user", content: `${projetoEmTexto(arquivos)}\n\n${extras.join("\n\n")}${extras.length ? "\n\n" : ""}Request:\n${pedido}`, imagens: fotos },
  ];
  const maxTokens = modo === "criar" ? (nivel === "leve" ? 8_000 : 16_000) : 2_000;
  // Projeto sem página ainda: o diretor criativo transforma o pedido (por pior que seja) num plano completo antes.
  const comDiretor = modo === "criar" && !Object.keys(arquivos).some((c) => c.endsWith(".html"));
  const diretor = getModel(podeTop ? "claude-medio" : "claude-haiku")!;

  const stream = new ReadableStream({
    async start(c) {
      let custo = 0;
      let entrada = 0;
      let saida = 0;
      let status = "ok";
      try {
        // Resposta longa cortada pelo limite: pede para continuar de onde parou (até 2 vezes), e o navegador recebe tudo seguido.
        if (comDiretor) {
          c.enqueue(linha({ t: "texto", d: `<passo>${en ? "Understanding what you want and planning the site" : "Entendendo o que você quer e planejando o site"}</passo>\n` }));
          try {
            const d = await completar({
              modelo: diretor.openRouterId,
              mensagens: [
                { role: "system", content: instrucoesDiretor(idioma) },
                { role: "user", content: `${extras.join("\n\n")}${extras.length ? "\n\n" : ""}Request:\n${pedido}`, imagens: fotos },
              ],
              maxTokens: 2_500,
              temperatura: 0.6,
              signal: req.signal,
            });
            custo += d.custo;
            entrada += d.tokensEntrada;
            saida += d.tokensSaida;
            const briefing = d.texto.match(/<briefing>([\s\S]*?)(<\/briefing>|$)/)?.[1].trim();
            const resumo = d.texto.match(/<resumo>([\s\S]*?)<\/resumo>/)?.[1].replace(/[<>]/g, "").trim();
            if (resumo) c.enqueue(linha({ t: "texto", d: `<passo>${resumo.slice(0, 300)}</passo>\n` }));
            if (briefing) {
              const ultima = mensagens[mensagens.length - 1];
              ultima.content += `\n\nCreative brief (follow it fully; the person's request above stays the priority):\n${briefing.slice(0, 8_000)}`;
            }
          } catch (e) {
            if (req.signal.aborted) throw e;
            // Sem o plano, segue só com o pedido.
          }
        }
        let ate = "";
        for (let parte = 0; parte < (comDiretor ? 4 : 3); parte++) {
          let motivo = "";
          const msgs: ORMessage[] = parte === 0 ? mensagens : [...mensagens, { role: "assistant", content: ate }, { role: "user", content: "You were cut off by the length limit. Continue EXACTLY where you stopped, character by character, with no repetition and no preamble." }];
          for await (const ev of streamCompletion({ model: modelo.openRouterId, messages: msgs, maxTokens, temperature: 0.3, signal: req.signal })) {
            if (ev.type === "delta") {
              ate += ev.text;
              c.enqueue(linha({ t: "texto", d: ev.text }));
            } else if (ev.type === "fim") motivo = ev.motivo;
            else if (ev.type === "usage") {
              custo += typeof ev.usage.cost === "number" ? ev.usage.cost : 0;
              entrada += ev.usage.prompt_tokens ?? 0;
              saida += ev.usage.completion_tokens ?? 0;
            }
          }
          if (motivo !== "length" || modo !== "criar" || /<\/mensagem>/.test(ate)) break;
        }
        c.enqueue(linha({ t: "fim", modelo: modelo.id, rotulo: modelo.label, nivel }));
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
        const r = { user_id: user.id, kind: "code", requested_mode: modelo.id, route_category: modo === "criar" ? "coding" : modo, provider: modelo.provider, model: modelo.openRouterId, prompt_tokens: entrada, completion_tokens: saida, estimated_cost: custo, status };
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
