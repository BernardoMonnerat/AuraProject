/**
 * Dicionário de frases (inglês → idioma) para os componentes que foram escritos só em português e inglês.
 * O texto em inglês é a chave: o que não estiver no dicionário continua em inglês.
 * Serve no servidor (lib/i18n/frases.ts) e no navegador (components/site/Frases.tsx).
 */
import { textoComPrecos } from "../natal";

export type Frases = Record<string, string>;

const simples = (x: unknown): x is Record<string, unknown> => {
  if (!x || typeof x !== "object") return false;
  if ("$$typeof" in (x as object)) return false; // elementos e componentes do React (ícones) ficam como estão
  const p = Object.getPrototypeOf(x);
  return p === Object.prototype || p === null;
};

/** Traduz um texto ou, por dentro, um objeto/lista de textos. Funções, ícones e números não mudam. */
export function aplicar<T>(fr: Frases, x: T): T {
  if (typeof x === "string") return (textoComPrecos(fr[x] ?? x) as unknown) as T;
  if (Array.isArray(x)) return x.map((v) => aplicar(fr, v)) as unknown as T;
  if (simples(x)) {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(x)) out[k] = aplicar(fr, v);
    return out as T;
  }
  return x;
}

/** Frase com lacunas: a chave em inglês usa {0}, {1}… e cada idioma pode mudar a ordem. */
export function formatar(fr: Frases, chave: string, ...valores: (string | number)[]): string {
  return (fr[chave] ?? chave).replace(/\{(\d+)\}/g, (_, i) => String(valores[Number(i)] ?? ""));
}
