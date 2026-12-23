/**
 * Central de atendimento (só conta logada). Responde em linhas JSON (NDJSON):
 *   {"tipo":"texto","t"}  → pedaços da resposta
 *   {"tipo":"fim", fonte, nivel, ia?, chamado?, restantes}
 * Regras de custo e de assunto em lib/atendimento.ts. Nunca chama IA top; respostas prontas não gastam a cota.
 */
import { createClient } from "@/lib/supabase/server";
import { streamCompletion, type ORMessage } from "@/lib/openrouter";
import { hit } from "@/lib/ratelimit";
import { clientIp, isJson, lerJson, sameOrigin } from "@/lib/security";
import { consumirCota } from "@/lib/visitante";
import { base, ehIdioma, idioma, type LangBase as Lang } from "@/lib/idiomas";
import { LIMITES_ATENDIMENTO as L, MARCA_FORA, MAX_TOKENS_NIVEL, iasDoNivel, instrucoes, textoFixo, triar } from "@/lib/atendimento";
import { log } from "@/lib/log";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const CHAVE_TETO = "__atendimento__";
const erro = (status: number, mensagem: string) => Response.json({ erro: mensagem }, { status, headers: { "Cache-Control": "no-store" } });

export async function POST(req: Request) {
  if (!sameOrigin(req)) return erro(403, "forbidden");
  if (!isJson(req)) return erro(400, "invalid");
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser().catch(() => ({ data: { user: null } }));

  const leitura = await lerJson(req, 16_000);
  if (!leitura.ok) return erro(400, "invalid");
  const c = (leitura.dados ?? {}) as { lang?: unknown; mensagens?: unknown };
  const codigo = typeof c.lang === "string" && ehIdioma(c.lang) ? c.lang : "pt";
  const lang: Lang = base(codigo);
  const nomeIdioma = codigo === "pt" ? "Brazilian Portuguese" : codigo === "en" ? "English" : new Intl.DisplayNames(["en"], { type: "language" }).of(idioma(codigo).tag) ?? "English";
  if (!Array.isArray(c.mensagens) || c.mensagens.length === 0 || c.mensagens.length > 20) return erro(400, "invalid");
  const todas: ORMessage[] = [];
  for (const m of c.mensagens as { role?: unknown; content?: unknown }[]) {
    if ((m.role !== "user" && m.role !== "assistant") || typeof m.content !== "string") return erro(400, "invalid");
    todas.push({ role: m.role, content: m.content.slice(0, L.maxMensagem) });
  }
  const ultima = todas[todas.length - 1];
  if (ultima.role !== "user" || !ultima.content.trim()) return erro(400, "invalid");
  // Histórico curto: menos texto enviado = resposta mais barata.
  const historico = todas.slice(-L.maxHistorico);

  // Trava contra repetição (vale para tudo, inclusive respostas prontas).
  // Sem conta: só respostas prontas (sem IA), limitadas por IP.
  if (!hit(user ? `at-s:${user.id}` : `at-sv:${clientIp(req)}`, L.semIaPorHora, 3_600_000).ok) return erro(429, "limite");

  const triagem = triar(ultima.content, lang, todas.slice(0, -1));
  let texto: string | null = null;
  let chamado: string | undefined;
  let restantes: number | null = null;
  let modelos: ReturnType<typeof iasDoNivel> = [];

  if (triagem.fonte !== "ia") {
    texto = "texto" in triagem ? triagem.texto : textoFixo(triagem.fonte, lang);
    chamado = "chamado" in triagem ? triagem.chamado : undefined;
    if (!user && chamado) texto += textoFixo("chamadoLogin", lang);
  } else if (!user) {
    texto = textoFixo("login", lang);
  } else {
    const hora = hit(`at-h:${user.id}`, L.iaPorHora, 3_600_000);
    if (!hora.ok) return erro(429, "limite");
    if (!(await consumirCota(`at:${user.id}`, L.iaPorDia))) return erro(429, "limite_dia");
    restantes = hora.remaining;
    if (!process.env.OPENROUTER_API_KEY?.trim() || !(await consumirCota(CHAVE_TETO, L.tetoDia))) {
      texto = textoFixo("teto", lang);
      chamado = "outro";
    } else modelos = iasDoNivel(triagem.nivel);
  }

  const enc = new TextEncoder();
  const stream = new ReadableStream({
    async start(ctrl) {
      const enviar = (o: object) => ctrl.enqueue(enc.encode(JSON.stringify(o) + "\n"));
      let fonte: string = triagem.fonte;
      let usada: string | undefined;
      let custo = 0;
      if (texto !== null) {
        enviar({ tipo: "texto", t: texto });
      } else {
        const nivel = triagem.nivel as 1 | 2;
        let ok = false;
        for (const m of modelos) {
          // O marcador [FORA] não pode vazar para a tela: segura o começo até saber se é ele.
          let inicio = "";
          let liberado = false;
          let enviou = false;
          try {
            for await (const ev of streamCompletion({ model: m.openRouterId, messages: [{ role: "system", content: instrucoes(lang, nomeIdioma) }, ...historico], maxTokens: MAX_TOKENS_NIVEL[nivel], temperature: 0.2, signal: req.signal })) {
              if (ev.type === "usage") custo += Number(ev.usage.cost ?? 0);
              if (ev.type !== "delta") continue;
              if (liberado) {
                enviar({ tipo: "texto", t: ev.text });
                enviou = true;
                continue;
              }
              inicio += ev.text;
              const limpo = inicio.trimStart();
              if (limpo.length >= MARCA_FORA.length || !MARCA_FORA.startsWith(limpo)) {
                if (limpo.startsWith(MARCA_FORA)) break;
                liberado = true;
                enviar({ tipo: "texto", t: limpo });
                enviou = true;
              }
            }
            const limpo = inicio.trimStart();
            if (!liberado) {
              if (!limpo) throw new Error("vazia");
              if (limpo.startsWith(MARCA_FORA)) {
                fonte = "fora";
                enviar({ tipo: "texto", t: textoFixo("fora", lang) });
              } else enviar({ tipo: "texto", t: limpo }); // resposta curtíssima que parecia o começo do marcador
            }
            usada = m.id;
            ok = true;
            break;
          } catch (err) {
            if (req.signal.aborted) break;
            log.warn("atendimento_ia_falhou", { modelo: m.id, err: (err as Error)?.message });
            if (enviou) {
              ok = true; // já mostrou parte da resposta: não repete com outra IA
              break;
            }
          }
        }
        if (!ok && !req.signal.aborted) {
          fonte = "falha";
          chamado = "problema";
          enviar({ tipo: "texto", t: textoFixo("falha", lang) });
        }
        log.info("atendimento_ia", { nivel, modelo: usada ?? null, fonte, custoUsd: custo });
      }
      enviar({ tipo: "fim", fonte, nivel: triagem.nivel, ia: usada ?? null, chamado: user ? chamado ?? null : null, restantes });
      ctrl.close();
    },
  });
  return new Response(stream, { headers: { "Content-Type": "application/x-ndjson; charset=utf-8", "Cache-Control": "no-store" } });
}
