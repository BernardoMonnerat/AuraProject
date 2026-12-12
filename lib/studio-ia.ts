/** IA de texto do Studio (só servidor): melhora o pedido e monta o roteiro do vídeo completo. Usa uma IA rápida e barata. */
import "server-only";
import { completar } from "./ia-simples";
import { getModel } from "./models";
import { serverEnv } from "./env";
import { log } from "./log";
import { CENAS_MAX, CENAS_MIN, EXTRAS_STUDIO, OCASIOES, duracaoProxima, modeloDaOcasiao, type OcasiaoId } from "./studio";
import { exigirPedidoPermitido } from "./studio-moderacao";

const ia = () => (serverEnv().openRouterApiKey ? (getModel("gemini-flash") ?? getModel("gpt-mini")) : null);

/** O que cada IA de vídeo entende melhor: a equipe escreve o pedido no jeito de cada uma. */
const GUIA_MODELO: Record<string, string> = {
  "seedance-fast": "Seedance: clear subject and one main action, smooth camera move, natural motion; can describe up to 2 quick shot changes; concise.",
  "seedance-pro": "Seedance Pro: cinematic detail, precise camera language (dolly, orbit, crane), lighting and texture; up to 3 shot changes described in order.",
  kling: "Kling: strong physical action and realistic motion; one main subject; explicit camera movement and speed; avoid many simultaneous actions.",
  veo: "Veo: cinematic and with sound. Put any spoken line in quotes with who says it, and describe ambient sound and music mood; lip-synced dialogue works well.",
  hailuo: "Hailuo: one simple, continuous action with believable physics; short clear sentences; no cuts.",
};

/**
 * Equipe de IAs do Studio: uma IA (diretora) transforma a ideia curta num pedido rico, no jeito que a IA de vídeo
 * escolhida entende melhor; outra IA, de outra empresa, revisa contra as regras e devolve a versão final.
 * Se qualquer etapa falhar, segue com o que já tem (no pior caso, o pedido original).
 */
export async function melhorarPedido(pedido: string, temImagem: boolean, modeloId?: string): Promise<string> {
  const m = ia();
  if (!m) return pedido;
  const guia = (modeloId && GUIA_MODELO[modeloId]) || "";
  let rascunho = pedido;
  try {
    const r = await completar({
      modelo: m.openRouterId,
      maxTokens: 450,
      temperatura: 0.4,
      signal: AbortSignal.timeout(12_000),
      mensagens: [
        {
          role: "system",
          content:
            "You are the director on Aura's AI team. People describe videos in a few simple words; you turn that into one rich prompt for an AI video model. " +
            "Keep the user's intent, any brand names, on-screen text and spoken lines exactly (spoken lines stay in quotes, in their original language). " +
            "Fill in what they did not say so the video looks professional: subject and look, the action from start to end, setting, camera movement, lens and framing, lighting, color and mood. " +
            "60 to 120 words, present tense, one paragraph. No real celebrities, no other companies' brands the user did not mention. " +
            (guia ? `Write it the way this model works best: ${guia} ` : "") +
            "Output only the prompt.",
        },
        { role: "user", content: `${temImagem ? "(The video starts from the user's photo: keep the photo's subject and animate it.)\n" : ""}${pedido}` },
      ],
    });
    const t = r.texto.trim();
    if (t.length > 20) rascunho = t.slice(0, 2000);
  } catch (err) {
    log.warn("studio_melhorar_falhou", { err });
    return pedido;
  }
  if (rascunho === pedido) return pedido;
  // Revisão por outra IA: confere fidelidade ao pedido e as regras; devolve o texto final.
  const rev = getModel("claude-haiku") ?? getModel("gpt-mini");
  if (!rev || rev.id === m.id) return rascunho;
  try {
    const r = await completar({
      modelo: rev.openRouterId,
      maxTokens: 450,
      temperatura: 0.1,
      signal: AbortSignal.timeout(10_000),
      mensagens: [
        {
          role: "system",
          content:
            "You are the reviewer on Aura's AI team. Check a video prompt written from a user's request. Fix it if it: drops or changes anything the user asked for; " +
            "invents brands, celebrities or text on screen the user did not ask for; has more actions than fit in one short clip; contradicts itself; or changes the language of spoken lines. " +
            (guia ? `It must also suit this model: ${guia} ` : "") +
            "Output only the final prompt (the same one if it is already right), no comments.",
        },
        { role: "user", content: `User request:\n${pedido}\n\nPrompt:\n${rascunho}` },
      ],
    });
    const t = r.texto.trim();
    return t.length > 20 ? t.slice(0, 2000) : rascunho;
  } catch (err) {
    log.warn("studio_revisar_pedido_falhou", { err });
    return rascunho;
  }
}

/**
 * melhorarPedido + moderação do texto reescrito: a equipe de IAs pode acrescentar coisas que o pedido original
 * não tinha, então o texto que vai ao fal é conferido de novo. Lança PedidoBloqueado (studio-moderacao) se não passar.
 */
export async function melhorarEConferir(pedido: string, temImagem: boolean, modeloId: string | undefined, lang: "pt" | "en"): Promise<string> {
  const prompt = await melhorarPedido(pedido, temImagem, modeloId);
  if (prompt !== pedido) await exigirPedidoPermitido(prompt, lang);
  return prompt;
}

export type RoteiroIA = {
  titulo: string;
  cenas: { ocasiao: OcasiaoId; modelo: string; pedido: string; duracao: number; usaFoto: boolean }[];
  narracao: string | null;
  musica: string | null;
};

const OCASIOES_CENA = OCASIOES.filter((o) => o.id !== "auto").map((o) => o.id);

export const duracaoValida = duracaoProxima;

/**
 * Monta o roteiro: de 2 a 5 cenas, cada uma com a ocasião certa (e por isso a melhor IA), mais o texto da narração
 * e o estilo da música. A pessoa revisa e edita tudo antes de gerar.
 */
export async function montarRoteiro(p: { objetivo: string; temFoto: boolean; lang: "pt" | "en"; segundos: number }): Promise<RoteiroIA | null> {
  const m = ia();
  if (!m) return null;
  const idioma = p.lang === "en" ? "English" : "Brazilian Portuguese";
  const sys = `You are a short-form video director. Plan a ${p.segundos}-second vertical social video from the user's goal.
Return ONLY JSON: {"titulo": string (max 60 chars), "cenas": [{"ocasiao": one of ${JSON.stringify(OCASIOES_CENA)}, "pedido": string, "duracao": number, "usaFoto": boolean}], "narracao": string|null, "musica": string|null}.
Rules:
- ${CENAS_MIN} to ${CENAS_MAX} scenes; scene durations add up to about ${p.segundos} seconds (each 4 to 10).
- Scene 1 is a strong hook in the first 2 seconds (ocasiao "reels" or "cinema").
- Use "produto" for scenes that show the user's product${p.temFoto ? " (the user uploaded a product photo: set usaFoto true on those scenes)" : " (no photo was uploaded: usaFoto false)"}.
- Use "fala" only when a person speaks to the camera; put the exact spoken line in quotes inside "pedido". If any scene uses "fala", set narracao to null and musica to null.
- "pedido" describes subject, action, setting, camera and light in 25 to 60 words, in ${idioma}. No real celebrities, no other companies' brands.
- "narracao": voice-over script in ${idioma}, max ${EXTRAS_STUDIO.narracao.maxCaracteres} characters, ending with a clear call to action; null if not useful.
- "musica": short music style description in English (e.g. "upbeat acoustic pop, warm"), or null.`;
  try {
    const r = await completar({
      modelo: m.openRouterId,
      maxTokens: 1400,
      temperatura: 0.6,
      signal: AbortSignal.timeout(25_000),
      mensagens: [
        { role: "system", content: sys },
        { role: "user", content: p.objetivo },
      ],
    });
    const j = JSON.parse(r.texto.replace(/```json|```/g, "").trim()) as Record<string, unknown>;
    const cenasBrutas = Array.isArray(j.cenas) ? j.cenas.slice(0, CENAS_MAX) : [];
    const temFala = cenasBrutas.some((c) => (c as Record<string, unknown>)?.ocasiao === "fala");
    const cenas = cenasBrutas
      .map((c) => c as Record<string, unknown>)
      .filter((c) => typeof c.pedido === "string" && (c.pedido as string).trim().length > 5)
      .map((c) => {
        const ocasiao = (OCASIOES_CENA.includes(c.ocasiao as OcasiaoId) ? c.ocasiao : "reels") as OcasiaoId;
        const usaFoto = p.temFoto && c.usaFoto === true;
        const modelo = modeloDaOcasiao(ocasiao, usaFoto);
        return { ocasiao, modelo, pedido: String(c.pedido).trim().slice(0, 600), duracao: duracaoValida(modelo, Number(c.duracao) || 5), usaFoto };
      });
    if (cenas.length < CENAS_MIN) return null;
    const narr = !temFala && typeof j.narracao === "string" && j.narracao.trim() ? j.narracao.trim().slice(0, EXTRAS_STUDIO.narracao.maxCaracteres) : null;
    const mus = !temFala && typeof j.musica === "string" && j.musica.trim() ? j.musica.trim().slice(0, 200) : null;
    const roteiro = { titulo: String(j.titulo ?? "").trim().slice(0, 60) || p.objetivo.slice(0, 60), cenas, narracao: narr, musica: mus };
    return (await revisarRoteiro(roteiro, p, sys)) ?? roteiro;
  } catch (err) {
    log.warn("studio_roteiro_falhou", { err });
    return null;
  }
}

/**
 * Equipe de IAs no vídeo completo: uma segunda IA, de outra empresa, revisa o roteiro como um editor de vídeo
 * (gancho nos primeiros segundos, sequência que faz sentido, cenas que cabem na duração, chamada final clara,
 * fidelidade ao objetivo) e devolve o roteiro corrigido no mesmo formato. Se falhar, fica o primeiro.
 */
async function revisarRoteiro(roteiro: RoteiroIA, p: { objetivo: string; temFoto: boolean; segundos: number }, regras: string): Promise<RoteiroIA | null> {
  const rev = getModel("claude-haiku") ?? getModel("gpt-mini");
  if (!rev || !serverEnv().openRouterApiKey) return null;
  try {
    const r = await completar({
      modelo: rev.openRouterId,
      maxTokens: 1400,
      temperatura: 0.2,
      signal: AbortSignal.timeout(20_000),
      mensagens: [
        {
          role: "system",
          content:
            "You are the reviewer on Aura's AI team, acting as a senior social video editor. Improve the draft script below so it performs well and matches the user's goal: " +
            "a strong hook in the first 2 seconds, a clear story order, one idea per scene, concrete visual descriptions, durations that add up, and a clear call to action at the end. " +
            "Keep everything that is already good and never contradict the user. Follow exactly the same rules and JSON format the director had:\n" +
            regras.replace(/^You are a short-form video director\. /, ""),
        },
        { role: "user", content: `User goal:\n${p.objetivo}\n\nDraft script (JSON):\n${JSON.stringify({ titulo: roteiro.titulo, cenas: roteiro.cenas.map(({ ocasiao, pedido, duracao, usaFoto }) => ({ ocasiao, pedido, duracao, usaFoto })), narracao: roteiro.narracao, musica: roteiro.musica })}` },
      ],
    });
    const j = JSON.parse(r.texto.replace(/```json|```/g, "").trim()) as Record<string, unknown>;
    const brutas = Array.isArray(j.cenas) ? j.cenas.slice(0, CENAS_MAX) : [];
    const temFala = brutas.some((c) => (c as Record<string, unknown>)?.ocasiao === "fala");
    const cenas = brutas
      .map((c) => c as Record<string, unknown>)
      .filter((c) => typeof c.pedido === "string" && (c.pedido as string).trim().length > 5)
      .map((c) => {
        const ocasiao = (OCASIOES_CENA.includes(c.ocasiao as OcasiaoId) ? c.ocasiao : "reels") as OcasiaoId;
        const usaFoto = p.temFoto && c.usaFoto === true;
        const modelo = modeloDaOcasiao(ocasiao, usaFoto);
        return { ocasiao, modelo, pedido: String(c.pedido).trim().slice(0, 600), duracao: duracaoValida(modelo, Number(c.duracao) || 5), usaFoto };
      });
    if (cenas.length < CENAS_MIN) return null;
    const narracao = !temFala && typeof j.narracao === "string" && j.narracao.trim() ? j.narracao.trim().slice(0, EXTRAS_STUDIO.narracao.maxCaracteres) : null;
    const musica = !temFala && typeof j.musica === "string" && j.musica.trim() ? j.musica.trim().slice(0, 200) : null;
    return { titulo: String(j.titulo ?? "").trim().slice(0, 60) || roteiro.titulo, cenas, narracao, musica };
  } catch (err) {
    log.warn("studio_revisar_roteiro_falhou", { err });
    return null;
  }
}
