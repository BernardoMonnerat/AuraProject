/**
 * Contas de dinheiro da API administrativa: as mesmas do painel de custos do Studio (app/api/studio/painel/route.ts).
 * Custo em reais = US$ × dólar (DOLAR_REAIS, padrão 5,78) × 1,14 (folga + IOF). Taxas e impostos = 10,99% da receita.
 * Também lê o período (?de=&ate=) e o mês (?mes=) dos pedidos, sempre em UTC.
 */
import "server-only";
import { ErroAdmin } from "@/lib/admin-api/guarda";
import { MODELOS_IMAGEM } from "@/lib/studio";

export const FOLGA_CUSTO = 1.14;
export const TAXAS = 0.1099;
const DOLAR_PADRAO = 5.78;
const DIA_MS = 86_400_000;

/** Dólar do painel: DOLAR_REAIS, ou 5,78 sem a variável (o mesmo do painel do Studio). */
export function dolarDoPainel(): number {
  return Number(process.env.DOLAR_REAIS) || DOLAR_PADRAO;
}

/** US$ em centavos de real, com a folga. */
export function custoEmCentavos(usd: number, dolar: number): number {
  return Math.round(usd * dolar * FOLGA_CUSTO * 100);
}

/** Custo, taxas e lucro de uma receita (centavos) e de um custo em US$. */
export function fechar(receitaCentavos: number, custoUsd: number, dolar: number): { custoCentavos: number; taxasCentavos: number; lucroCentavos: number } {
  const custoCentavos = custoEmCentavos(custoUsd, dolar);
  const taxasCentavos = Math.round(receitaCentavos * TAXAS);
  return { custoCentavos, taxasCentavos, lucroCentavos: receitaCentavos - taxasCentavos - custoCentavos };
}

/** Preço em US$ de uma imagem de cada modelo do Studio (vai em p_usd_imagem; o dobro do 4K fica no SQL). */
export function usdDaImagem(): Record<string, number> {
  return Object.fromEntries(MODELOS_IMAGEM.map((m) => [m.id, m.usdPorImagem]));
}

/** Data AAAA-MM-DD que existe de verdade (2026-02-30 não passa), dos anos 2000 a 2999, ou null. */
function dataValida(texto: string): string | null {
  if (!/^2\d{3}-\d{2}-\d{2}$/.test(texto)) return null;
  const d = new Date(`${texto}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === texto ? texto : null;
}

const diaUtc = (ms: number) => new Date(ms).toISOString().slice(0, 10);

/**
 * Período ?de=AAAA-MM-DD&ate=AAAA-MM-DD (dias inteiros, UTC, os dois incluídos). Sem `ate`: hoje. Sem `de`: os
 * `padraoDias` dias que terminam em `ate`. Lança ErroAdmin 400 se a data não existe, se o fim vem antes do começo
 * ou se passa de `maxDias` dias.
 */
export function periodo(url: URL, maxDias: number, padraoDias: number): { de: string; ate: string } {
  const brutoDe = (url.searchParams.get("de") ?? "").trim();
  const brutoAte = (url.searchParams.get("ate") ?? "").trim();
  const ate = brutoAte ? dataValida(brutoAte) : diaUtc(Date.now());
  if (!ate) throw new ErroAdmin(400, "invalido", "Data final inválida. Use AAAA-MM-DD.");
  const de = brutoDe ? dataValida(brutoDe) : diaUtc(Date.parse(`${ate}T00:00:00Z`) - (padraoDias - 1) * DIA_MS);
  if (!de) throw new ErroAdmin(400, "invalido", "Data inicial inválida. Use AAAA-MM-DD.");
  if (de > ate) throw new ErroAdmin(400, "invalido", "A data final vem antes da inicial.");
  const dias = (Date.parse(`${ate}T00:00:00Z`) - Date.parse(`${de}T00:00:00Z`)) / DIA_MS + 1;
  if (dias > maxDias) throw new ErroAdmin(400, "invalido", `O período pode ter até ${maxDias} dias.`);
  return { de, ate };
}

/** Mês ?mes=AAAA-MM, dos anos 2000 a 2999 (padrão: o mês corrente, UTC). Lança ErroAdmin 400 se não for um mês válido. */
export function mesDoPedido(url: URL): string {
  const bruto = (url.searchParams.get("mes") ?? "").trim();
  if (!bruto) return new Date().toISOString().slice(0, 7);
  if (!/^2\d{3}-(0[1-9]|1[0-2])$/.test(bruto)) throw new ErroAdmin(400, "invalido", "Mês inválido. Use AAAA-MM.");
  return bruto;
}
