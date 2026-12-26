#!/usr/bin/env node
/**
 * Pior caso dos planos com créditos do Studio inclusos (1.11.0).
 * Rodar: node scripts/precificacao-planos.mjs
 *        node scripts/precificacao-planos.mjs --natal   (preços da promoção de Natal, lib/natal.ts)
 *
 * Pior caso = a pessoa gasta todo o teto de IA do chat e todos os créditos do Studio do mês.
 * Os números são estimativas: confirme as taxas e os impostos com o contador.
 */
const C = {
  tetoChat: { pro: 57, business: 91 }, // custo máximo de IA do chat por pessoa/mês (R$), igual a precificacao.mjs (anual)
  // Plano mensal: teto maior (lib/plans.ts → mensal), na mesma proporção de reais por dólar do teto anual.
  tetoChatMensal: { pro: (57 / 8.5) * 10.15, business: (91 / 13.5) * 15.7 },
  reaisPorCredito: 0.657, // 1 crédito = US$ 0,10 de custo de IA, com dólar a R$ 6,32 (5,74 + folga) e taxa da fal.ai
  creditos: { pro: 30, business: 40 }, // CREDITOS_PLANO em lib/precos.ts
  precos: { pro: { mensal: 109.9, anual: 99.9 }, business: { mensal: 169.9, anual: 149.9 }, empresa: { mensal: 159.9, anual: 144.9 } }, // PRECOS e PRECO_EMPRESA
  taxasEImpostos: 0.11, // Mercado Pago no cartão (4,99%) + Simples (6%)
};

if (process.argv.includes("--natal")) {
  C.precos = { pro: { mensal: 89.9, anual: 86.9 }, business: { mensal: 137.9, anual: 132.9 }, empresa: { mensal: 134.9, anual: 131.9 } }; // NATAL em lib/natal.ts
  for (const [nome, preco, custo] of [["pacote de mensagens", 24.9, 15.93], ["pacote do Studio", 31.9, 30 * C.reaisPorCredito]])
    console.log(`${nome}: preço ${preco}, sobra no pior caso ${(preco * (1 - C.taxasEImpostos) - custo).toFixed(2)}`);
}

const r = (v) => v.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
for (const plano of ["pro", "business", "empresa"]) {
  for (const ciclo of ["mensal", "anual"]) {
    const preco = C.precos[plano][ciclo];
    const liquido = preco * (1 - C.taxasEImpostos);
    const base = plano === "empresa" ? "business" : plano; // Empresa = Business com 10+ lugares, mesma cota
    const custo = (ciclo === "mensal" ? C.tetoChatMensal : C.tetoChat)[base] + C.creditos[base] * C.reaisPorCredito;
    console.log(`${plano.padEnd(8)} ${ciclo.padEnd(6)} preço ${r(preco)}  líquido ${r(liquido)}  custo máximo ${r(custo)}  sobra no pior caso ${r(liquido - custo)}`);
  }
}
