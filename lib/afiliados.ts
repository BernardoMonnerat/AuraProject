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

/**
 * Modelos de comissão (2.12.0). O afiliado escolhe entre revshare e cpa; o híbrido só vale se o Guilherme aprovar no painel.
 * Os valores vêm da tabela afiliado_regras (mudados pelo painel); REGRAS_PADRAO é a reserva quando a tabela não responde,
 * igual aos valores com que a migration 2026-12-30 enche a tabela.
 */
export const MODELOS = ["revshare", "cpa", "hibrido"] as const;
export type Modelo = (typeof MODELOS)[number];
export type PlanoComissao = "pro" | "business" | "empresa";
export type Regra = { cpa_centavos: number; revshare_pct: number; revshare_meses: number; hibrido_cpa_fracao: number; hibrido_pct: number };
export const REGRAS_PADRAO: Record<PlanoComissao, Regra> = {
  pro: { cpa_centavos: 3_000, revshare_pct: COMISSAO.pct, revshare_meses: COMISSAO.meses, hibrido_cpa_fracao: 0.5, hibrido_pct: 5 },
  business: { cpa_centavos: 5_000, revshare_pct: COMISSAO.pct, revshare_meses: COMISSAO.meses, hibrido_cpa_fracao: 0.5, hibrido_pct: 5 },
  empresa: { cpa_centavos: 5_000, revshare_pct: COMISSAO.pctEmpresa, revshare_meses: COMISSAO.meses, hibrido_cpa_fracao: 0.5, hibrido_pct: 3 },
};

export const planoDaComissao = (plano: "pro" | "business", assentos: number): PlanoComissao =>
  plano === "pro" ? "pro" : assentos >= EMPRESA_MIN_ASSENTOS ? "empresa" : "business";

/**
 * Quanto um pagamento rende ao afiliado. `primeiro`: é o primeiro pagamento do indicado que gera comissão (só ele leva CPA).
 * `dentroDoPrazo`: o pagamento ainda está nos meses de revshare. No Business, o CPA é por pessoa.
 * O valor nunca passa do que o cliente pagou. Devolve null quando não há comissão.
 */
export function calcularComissao(a: {
  modelo: Modelo; hibridoAprovado: boolean; regra: Regra; pago: number; assentos: number; primeiro: boolean; dentroDoPrazo: boolean;
  cpaProprio?: number | null; pctProprio?: number | null;
}): { centavos: number; tipo: Modelo } | null {
  const modelo: Modelo = a.modelo === "hibrido" && !a.hibridoAprovado ? "revshare" : a.modelo;
  const cpa = (a.cpaProprio ?? a.regra.cpa_centavos) * Math.max(1, a.assentos);
  const pct = a.pctProprio ?? a.regra.revshare_pct;
  let centavos = 0;
  if (modelo === "cpa") centavos = a.primeiro ? cpa : 0;
  else if (modelo === "revshare") centavos = a.dentroDoPrazo ? Math.floor((a.pago * pct) / 100) : 0;
  else centavos = (a.primeiro ? Math.floor(cpa * a.regra.hibrido_cpa_fracao) : 0) + (a.dentroDoPrazo ? Math.floor((a.pago * a.regra.hibrido_pct) / 100) : 0);
  centavos = Math.min(centavos, a.pago);
  return centavos > 0 ? { centavos, tipo: modelo } : null;
}

/** Cupom: 4 a 20 letras maiúsculas e números (ex.: GUILHERME10). */
const RE_CUPOM = /^[A-Z0-9]{4,20}$/;
export const limparCupom = (c: unknown): string | null => {
  if (typeof c !== "string") return null;
  const x = c.trim().toUpperCase().replace(/\s+/g, "");
  return RE_CUPOM.test(x) && !RESERVADOS.has(x.toLowerCase()) ? x : null;
};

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
