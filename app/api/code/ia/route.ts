import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { getModel, nivelDaIa, type AuraModel, type Nivel } from "@/lib/models";
import { economizar, nivelDaTarefa } from "@/lib/router";
import { OpenRouterError, streamCompletion, type ORMessage } from "@/lib/openrouter";
import { serverEnv } from "@/lib/env";
import { hit } from "@/lib/ratelimit";
import { sameOrigin, isJson, lerJson, clientIp } from "@/lib/security";
import { isRecord } from "@/lib/validate";
import { planoDaConta } from "@/lib/plano-conta";
import { somarCustoGratis } from "@/lib/visitante";
import { limitesDaConta, limitesDeRitmo } from "@/app/api/chat/limites";
import { ARQUIVO_REGRAS, arquivosValidos, ehImagem, ehMidia, extensao, lerMidia, LIMITES_CODE, tamanhoTexto, tipoDaMidia, type Arquivos } from "@/lib/code";
import { baixarMidia, doProjeto } from "@/lib/code-midia";
import { extrairTexto, tipoDe } from "@/lib/arquivos";
import { ESTILOS, IA_CODIGO } from "@/lib/atelier";
import { instrucoes, instrucoesDiretor, respostaDemo, type ModoCode } from "@/lib/code-servidor";
import { completar } from "@/lib/ia-simples";
import { log } from "@/lib/log";
import { randomUUID } from "node:crypto";
import { acertarCode, creditosDoCusto, reservaCode, reservarCode, saldoCode } from "@/lib/code-creditos";
import { fatorDolar } from "@/lib/cambio";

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
  const midias = nomes.filter(ehMidia);
  const texto = nomes.filter((n) => !ehImagem(n) && !ehMidia(n));
  return (
    `Current project files (${nomes.length}):\n` +
    texto.map((n) => `<arquivo caminho="${n}">\n${a[n]}</arquivo>`).join("\n") +
    (fotos.length ? `\nThe person's photos in the project (use these paths): ${fotos.join(", ")}` : "") +
    (midias.length ? `\nThe person's videos, audio and documents in the project (use these paths): ${midias.map((m) => `${m} (${tipoDaMidia(m)})`).join(", ")}` : "")
  );
}

/**
 * Texto dos documentos anexados nesta mensagem (PDF, Word, planilha, CSV), para a IA usar o conteúdo no site
 * (cardápio, tabela de preços, currículo...). Até 3 documentos e 40 mil caracteres no total.
 */
async function textoDosAnexos(anexos: string[], a: Arquivos, projeto: string | null) {
  const partes: string[] = [];
  let total = 0;
  for (const caminho of anexos.slice(0, 3)) {
    if (!tipoDe(caminho) || a[caminho] === undefined) continue;
    const m = lerMidia(a[caminho]);
    let buf: Buffer | null = null;
    if (m?.onde === "local") buf = Buffer.from(m.base64, "base64");
    else if (m?.onde === "armazenamento" && projeto && doProjeto(m.caminho, projeto)) {
      const admin = createAdminClient();
      buf = admin ? await baixarMidia(admin, m.caminho).catch(() => null) : null;
    }
    if (!buf) continue;
    try {
      const { texto } = await extrairTexto(caminho, buf);
      const trecho = texto.slice(0, Math.max(0, 40_000 - total));
      if (!trecho) break;
      total += trecho.length;
      partes.push(`<documento caminho="${caminho}">\n${trecho}\n</documento>`);
    } catch {
      partes.push(`(${caminho}: could not read this document's text.)`);
    }
  }
  return partes.join("\n");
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
  // Modo economia (aviso da Aura): a mesma escolha automática, um degrau abaixo. Créditos: a pessoa pediu para gastar os do Code.
  const economia = raw.economia === true;
  const querCreditos = raw.creditos === true;
  const estilo = ESTILOS.find((e) => e.id === raw.estilo);
  const selecionado = typeof raw.selecionado === "string" ? raw.selecionado.slice(0, 900) : "";
  const anexos = Array.isArray(raw.anexos) ? raw.anexos.filter((x): x is string => typeof x === "string" && ehMidia(x)).slice(0, 10) : [];
  const projetoId = typeof raw.projeto === "string" && /^[0-9a-f-]{36}$/.test(raw.projeto) ? raw.projeto : null;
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

  const podeTopPlano = conta.limites.premiumModels && monthCost < conta.limites.monthlyPremiumUsd;
  const vazio = Object.keys(arquivos).length === 0;
  // Projeto sem página ainda: o diretor criativo transforma o pedido (por pior que seja) num plano completo antes.
  const comDiretor = modo === "criar" && !Object.keys(arquivos).some((c) => c.endsWith(".html"));
  let nivel: Nivel = escolhida ? nivelDaIa(escolhida) : nivelDoPedido(pedido, modo, vazio, tentativa);
  if (economia && !escolhida && !tentativa) nivel = economizar(nivel);

  // Créditos do Code: quando o plano não cobre este pedido (limite do dia/mês, ou IA boa sem cota) ou a pessoa pediu.
  const saldo = admin ? await saldoCode(admin, user.id) : 0;
  const planoNaoCobre = !!bloqueio || (nivel !== "leve" && !podeTopPlano && (escolhida?.premium ?? true));
  let usarCreditos = !!admin && saldo > 0 && (querCreditos || planoNaoCobre);
  let reserva = 0;
  if (usarCreditos) {
    reserva = reservaCode(nivel, modo, comDiretor);
    // Pouco saldo no Auto: desce de IA até caber (a top vira intermediária, depois leve).
    while (!escolhida && reserva > saldo && nivel !== "leve") {
      nivel = nivel === "top" ? "medio" : "leve";
      reserva = reservaCode(nivel, modo, comDiretor);
    }
    if (reserva > saldo) {
      if (escolhida || bloqueio) return erro("creditos_poucos", 402);
      usarCreditos = false; // o plano ainda atende com a IA leve
    }
  }
  const ritmo = await limitesDeRitmo(supabase, admin, user.id, conta.limites, null);
  const b = (usarCreditos ? null : bloqueio) ?? ritmo;
  if (b) return erro(b.code, b.status);
  const idPedido = randomUUID();
  if (usarCreditos && !(await reservarCode(admin!, user.id, reserva, `uso:${idPedido}`))) return erro("creditos_poucos", 402);
  const fator = usarCreditos ? await fatorDolar() : 1;

  const podeTop = usarCreditos || podeTopPlano;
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
    fotos.length ? `The person attached ${fotos.length} image(s) in this message. Photos saved in img/ are for the site; any other image is a reference (a design to imitate, a screenshot of a problem).` : "",
    anexos.length ? `The person attached these files in this message (already in the project, use them in the site where they fit unless the person says otherwise): ${anexos.map((m) => `${m} (${tipoDaMidia(m)}, .${extensao(m)})`).join(", ")}` : "",
  ].filter(Boolean);
  // Documento guardado no armazenamento: só se o projeto for desta conta (o id vem do navegador).
  let projetoDaConta: string | null = null;
  if (projetoId && admin) {
    const { data: dono } = await admin.from("code_projetos").select("user_id").eq("id", projetoId).maybeSingle();
    if (dono?.user_id === user.id) projetoDaConta = projetoId;
  }
  const docs = anexos.length && arquivos ? await textoDosAnexos(anexos, arquivos, projetoDaConta) : "";
  if (docs) extras.push(`Content of the attached documents (use the real information: names, prices, items, hours; do not invent other data):\n${docs}`);
  const mensagens: ORMessage[] = [
    { role: "system", content: instrucoes(idioma, modo) },
    ...conversa,
    { role: "user", content: `${projetoEmTexto(arquivos)}\n\n${extras.join("\n\n")}${extras.length ? "\n\n" : ""}Request:\n${pedido}`, imagens: fotos },
  ];
  const maxTokens = modo === "criar" ? (nivel === "leve" ? 8_000 : 16_000) : 2_000;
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
        c.enqueue(linha({ t: "fim", modelo: modelo.id, rotulo: modelo.label, nivel, ...(usarCreditos ? { creditos: creditosDoCusto(custo, fator, true) } : {}) }));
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
        if (usarCreditos && admin) {
          // Pago com créditos do Code: acerta a reserva pelo custo real; não entra na cota do plano.
          const real = creditosDoCusto(custo, fator, status === "ok");
          await acertarCode(admin, user.id, `acerto:${idPedido}`, real - reserva, custo).catch((err) => log.error("code_creditos_acerto_falhou", { err, user: user.id }));
          const r = { user_id: user.id, kind: "code", requested_mode: modelo.id, route_category: "creditos", provider: modelo.provider, model: modelo.openRouterId, prompt_tokens: entrada, completion_tokens: saida, estimated_cost: 0, status: status === "ok" ? "ok" : "error" };
          const { error } = await admin.from("model_requests").insert(r);
          if (error) log.warn("code_registro_falhou", { err: error });
        } else {
          // Custo na conta de quem pediu (mesma tabela e cota do chat).
          const r = { user_id: user.id, kind: "code", requested_mode: modelo.id, route_category: modo === "criar" ? "coding" : modo, provider: modelo.provider, model: modelo.openRouterId, prompt_tokens: entrada, completion_tokens: saida, estimated_cost: custo, status };
          const { error } = await (admin ?? supabase).from("model_requests").insert(r);
          if (error) log.warn("code_registro_falhou", { err: error });
          if (conta.id === "free" && custo > 0) await somarCustoGratis(custo).catch(() => {});
        }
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
