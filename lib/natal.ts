/**
 * Promoção de Natal (versão natalina da Aura, branch "natal").
 *
 * É aqui que se liga, desliga e muda o desconto. O preço "de" é sempre o preço normal de verdade (BASE, usado antes e
 * depois da promoção) e o "por" é o que o servidor cobra: o site, o checkout e o servidor leem este arquivo.
 * Passou de FIM, tudo volta sozinho ao preço normal (as páginas se refazem de hora em hora, ver app/layout.tsx).
 *
 * Os descontos foram escolhidos para não dar prejuízo nem no pior caso (pessoa que gasta toda a cota):
 * rode `node scripts/precificacao-planos.mjs --natal`. Não use como preço de promoção um valor que já exista em BASE
 * (a troca dos preços nos textos, comPrecos, poderia trocar duas vezes).
 */
export const NATAL_INICIO = Date.parse("2026-12-15T00:00:00-03:00");
/** Último instante da promoção: 31/12/2026, 23h59 de Brasília. */
export const NATAL_FIM = Date.parse("2027-01-01T00:00:00-03:00");

export const BASE = {
  pro: { mensal: 10990, anualPorMes: 9990 },
  business: { mensal: 16990, anualPorMes: 14990 },
  empresa: { mensal: 15990, anualPorMes: 14490 }, // 26/12: 139,90 → 144,90
  pacote: 2990,
  pacoteStudio: 3990,
} as const;

export const NATAL = {
  pro: { mensal: 8990, anualPorMes: 8690 },
  business: { mensal: 13790, anualPorMes: 13290 },
  empresa: { mensal: 13490, anualPorMes: 13190 },
  pacote: 2490,
  pacoteStudio: 3190,
} as const;

export function natalAtivo(agora = Date.now()): boolean {
  return agora >= NATAL_INICIO && agora < NATAL_FIM;
}

/** Desconto em %, arredondado para baixo: nunca promete mais do que dá. */
export const desconto = (de: number, por: number) => Math.floor((1 - por / de) * 100);

const num = (c: number) => String(Math.floor(c / 100));
const TROCAS: Record<string, number> = {
  [num(BASE.pro.mensal)]: NATAL.pro.mensal,
  [num(BASE.pro.anualPorMes)]: NATAL.pro.anualPorMes,
  [num(BASE.business.mensal)]: NATAL.business.mensal,
  [num(BASE.business.anualPorMes)]: NATAL.business.anualPorMes,
  [num(BASE.empresa.mensal)]: NATAL.empresa.mensal,
  [num(BASE.empresa.anualPorMes)]: NATAL.empresa.anualPorMes,
  [num(BASE.pacote)]: NATAL.pacote,
  [num(BASE.pacoteStudio)]: NATAL.pacoteStudio,
};
const PRECO = new RegExp(`(?<![\\d.,])(${Object.keys(TROCAS).join("|")})([.,])90(?!\\d)`, "g");

/** Troca os preços escritos dentro de um texto pelos da promoção, em qualquer idioma. Fora dela, devolve igual. */
export function textoComPrecos(s: string): string {
  if (!natalAtivo()) return s;
  return s
    .replace(PRECO, (_, reais: string, sep: string) => {
      const c = TROCAS[reais];
      return `${num(c)}${sep}${String(c % 100).padStart(2, "0")}`;
    })
    // "economize até 12%" no anual, sobre o preço mensal normal: 21% com a promoção.
    .replace(/(?<!\d)12(\s?)%/g, (_, e: string) => `${desconto(BASE.business.mensal, NATAL.business.anualPorMes)}${e}%`)
    // "R$ 3,33 por dia" = Pro anual ÷ 30.
    .replace(/(?<![\d.,])3([.,])33(?!\d)/g, (_, sep: string) => (Math.round(NATAL.pro.anualPorMes / 30) / 100).toFixed(2).replace(".", sep));
}

const simples = (x: unknown): x is Record<string, unknown> => {
  if (!x || typeof x !== "object" || "$$typeof" in x) return false;
  const p = Object.getPrototypeOf(x);
  return p === Object.prototype || p === null;
};
/** textoComPrecos em todos os textos de um objeto ou lista. Funções, ícones e números ficam como estão. */
export function comPrecos<T>(x: T): T {
  if (typeof x === "string") return textoComPrecos(x) as unknown as T;
  if (Array.isArray(x)) return x.map(comPrecos) as unknown as T;
  if (simples(x)) return Object.fromEntries(Object.entries(x).map(([k, v]) => [k, comPrecos(v)])) as T;
  return x;
}
/** Um objeto { idioma: textos } que se lê com os preços do momento: a promoção acaba sem reiniciar o servidor. */
export function precosVivos<T extends object>(textos: T, depois?: (chave: string, v: T[keyof T]) => T[keyof T]): T {
  const pronto: Partial<Record<keyof T, { ativo: boolean; v: T[keyof T] }>> = {};
  const out = {} as T;
  for (const k of Object.keys(textos) as (keyof T)[]) {
    Object.defineProperty(out, k, {
      enumerable: true,
      get() {
        const ativo = natalAtivo();
        if (pronto[k]?.ativo !== ativo) pronto[k] = { ativo, v: depois ? depois(String(k), comPrecos(textos[k])) : comPrecos(textos[k]) };
        return pronto[k]!.v;
      },
    });
  }
  return out;
}
