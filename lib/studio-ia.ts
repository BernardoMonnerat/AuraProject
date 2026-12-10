/** IA de texto do Studio (só servidor): melhora o pedido e monta o roteiro do vídeo completo. Usa uma IA rápida e barata. */
import "server-only";
import { completar } from "./ia-simples";
import { getModel } from "./models";
import { serverEnv } from "./env";
import { log } from "./log";
import { CENAS_MAX, CENAS_MIN, EXTRAS_STUDIO, OCASIOES, modeloDaOcasiao, modeloStudio, type OcasiaoId } from "./studio";

const ia = () => (serverEnv().openRouterApiKey ? (getModel("gemini-flash") ?? getModel("gpt-mini")) : null);

/** Reescreve a ideia curta num pedido rico para a IA de vídeo. Se falhar, devolve o pedido original. */
export async function melhorarPedido(pedido: string, temImagem: boolean): Promise<string> {
  const m = ia();
  if (!m) return pedido;
  try {
    const r = await completar({
      modelo: m.openRouterId,
      maxTokens: 400,
      temperatura: 0.4,
      signal: AbortSignal.timeout(12_000),
      mensagens: [
        { role: "system", content: "You rewrite short video ideas into one rich prompt for an AI video model. Keep the user's intent, language of any spoken lines, brand names and text exactly. Describe subject, action, setting, camera movement, lighting and mood in 60 to 110 words. If the video has dialogue, keep it in quotes in the original language. Output only the prompt." },
        { role: "user", content: `${temImagem ? "(The video starts from the user's photo; animate it.)\n" : ""}${pedido}` },
      ],
    });
    const t = r.texto.trim();
    return t.length > 20 ? t.slice(0, 2000) : pedido;
  } catch (err) {
    log.warn("studio_melhorar_falhou", { err });
    return pedido;
  }
}

export type RoteiroIA = {
  titulo: string;
  cenas: { ocasiao: OcasiaoId; modelo: string; pedido: string; duracao: number; usaFoto: boolean }[];
  narracao: string | null;
  musica: string | null;
};

const OCASIOES_CENA = OCASIOES.filter((o) => o.id !== "auto").map((o) => o.id);

/** Duração válida mais próxima para o modelo. */
export function duracaoValida(modelo: string, d: number) {
  const m = modeloStudio(modelo);
  if (!m) return 5;
  return m.duracoes.reduce((a, b) => (Math.abs(b - d) < Math.abs(a - d) ? b : a), m.duracoes[0]);
}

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
    return { titulo: String(j.titulo ?? "").trim().slice(0, 60) || p.objetivo.slice(0, 60), cenas, narracao: narr, musica: mus };
  } catch (err) {
    log.warn("studio_roteiro_falhou", { err });
    return null;
  }
}
