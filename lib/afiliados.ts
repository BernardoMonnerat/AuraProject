/**
 * Programa de afiliados: as regras num lugar só (página, app e servidor leem daqui).
 *
 * A porcentagem cabe na sobra do pior caso dos preços normais (node scripts/precificacao-planos.mjs). Equipes de 10 ou
 * mais pessoas já têm desconto por pessoa, e lá 10% daria prejuízo: por isso 5%.
 * Em promoção a sobra é menor: confira a conta antes de mexer nos preços ou aqui.
 */
import { EMPRESA_MIN_ASSENTOS } from "./precos";

export const COMISSAO = { pct: 10, pctEmpresa: 5, meses: 12 } as const;
/** Dias entre o pagamento do cliente e a liberação: passa da garantia de 7 dias e de boa parte das contestações. */
export const CARENCIA_DIAS = 15;
/** Repasse mínimo por Pix, em centavos. */
export const REPASSE_MINIMO = 5_000;
/** O link vale por este tempo no navegador de quem clicou. */
export const COOKIE_REF = "aura_ref";
export const COOKIE_REF_DIAS = 30;

const RE_CODIGO = /^[a-z0-9]{4,20}$/;
const RESERVADOS = new Set(["aura", "admin", "suporte", "oficial", "auraoficial", "equipe", "ajuda"]);
export const codigoValido = (c: unknown): c is string => typeof c === "string" && RE_CODIGO.test(c);
export const codigoLivre = (c: string) => codigoValido(c) && !RESERVADOS.has(c);

export function comissaoDe(pagoCentavos: number, assentos: number): number {
  const pct = assentos >= EMPRESA_MIN_ASSENTOS ? COMISSAO.pctEmpresa : COMISSAO.pct;
  return Math.floor((pagoCentavos * pct) / 100);
}

export const TIPOS_PIX = ["cpf", "cnpj", "email", "telefone", "aleatoria"] as const;
export type TipoPix = (typeof TIPOS_PIX)[number];

function digitosConferem(n: string, tamanho: number, pesos: (i: number, ate: number) => number): boolean {
  if (n.length !== tamanho || /^(\d)\1+$/.test(n)) return false;
  for (const ate of [tamanho - 2, tamanho - 1]) {
    let soma = 0;
    for (let i = 0; i < ate; i++) soma += Number(n[i]) * pesos(i, ate);
    const d = soma % 11 < 2 ? 0 : 11 - (soma % 11);
    if (d !== Number(n[ate])) return false;
  }
  return true;
}

/** Devolve a chave limpa, ou null se não tiver cara de chave Pix daquele tipo. */
export function limparPix(tipo: unknown, chave: unknown): { tipo: TipoPix; chave: string } | null {
  if (typeof chave !== "string" || !TIPOS_PIX.includes(tipo as TipoPix)) return null;
  const c = chave.trim();
  const n = c.replace(/\D/g, "");
  const t = tipo as TipoPix;
  if (t === "cpf") return digitosConferem(n, 11, (i, ate) => ate + 1 - i) ? { tipo: t, chave: n } : null;
  if (t === "cnpj") return digitosConferem(n, 14, (i, ate) => ((ate - 1 - i) % 8) + 2) ? { tipo: t, chave: n } : null;
  if (t === "telefone") {
    const local = n.length > 11 && n.startsWith("55") ? n.slice(2) : n;
    return /^[1-9]\d{9,10}$/.test(local) ? { tipo: t, chave: `+55${local}` } : null;
  }
  if (t === "email") return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(c) && c.length <= 77 ? { tipo: t, chave: c.toLowerCase() } : null;
  return /^[0-9a-f]{8}-([0-9a-f]{4}-){3}[0-9a-f]{12}$/i.test(c) ? { tipo: t, chave: c.toLowerCase() } : null;
}
