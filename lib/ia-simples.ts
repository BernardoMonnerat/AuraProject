/** Chamada curta, sem streaming na tela: junta a resposta inteira e devolve texto + custo (US$). Só servidor. */
import "server-only";
import { streamCompletion, type ORMessage } from "@/lib/openrouter";

export async function completar(p: { modelo: string; mensagens: ORMessage[]; maxTokens?: number; temperatura?: number; signal?: AbortSignal }) {
  let texto = "";
  let custo = 0;
  let tokensEntrada = 0;
  let tokensSaida = 0;
  for await (const ev of streamCompletion({ model: p.modelo, messages: p.mensagens, maxTokens: p.maxTokens ?? 800, temperature: p.temperatura ?? 0.2, signal: p.signal })) {
    if (ev.type === "delta") texto += ev.text;
    else if (ev.type === "usage") {
      custo = typeof ev.usage.cost === "number" ? ev.usage.cost : 0;
      tokensEntrada = ev.usage.prompt_tokens ?? 0;
      tokensSaida = ev.usage.completion_tokens ?? 0;
    }
  }
  return { texto, custo, tokensEntrada, tokensSaida };
}

/** Pega o primeiro objeto JSON de um texto (as IAs às vezes cercam com ```json). */
export function extrairJson<T>(texto: string): T | null {
  const ini = texto.indexOf("{");
  const fim = texto.lastIndexOf("}");
  if (ini < 0 || fim <= ini) return null;
  try {
    return JSON.parse(texto.slice(ini, fim + 1)) as T;
  } catch {
    return null;
  }
}
