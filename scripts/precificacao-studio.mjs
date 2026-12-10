#!/usr/bin/env node
/**
 * Conta do Aura Studio: quanto cada plano rende no PIOR caso (assinante gasta todos os créditos).
 * Rodar: node scripts/precificacao-studio.mjs   (busca o dólar do dia; sem internet usa R$ 5,70)
 * Os números dos planos são os mesmos de lib/studio.ts.
 */
const S = { usdPorCredito: 0.1, folgaDolar: 0.1, iofCambio: 0.04, taxaPagamento: 0.0499, impostos: 0.06 };
const PLANOS = [
  ["Studio Start", 59.9, 50],
  ["Studio Criador", 149.9, 130],
  ["Studio Agência", 399.9, 360],
  ["Pacote Studio (avulso)", 39.9, 30],
];
let dolar = 5.7;
try {
  dolar = Number((await (await fetch("https://economia.awesomeapi.com.br/json/last/USD-BRL")).json()).USDBRL.bid) || dolar;
} catch {}
const custoCredito = S.usdPorCredito * dolar * (1 + S.folgaDolar) * (1 + S.iofCambio);
console.log(`Dólar R$ ${dolar.toFixed(2)} → 1 crédito custa no máximo R$ ${custoCredito.toFixed(3)} de IA\n`);
for (const [nome, preco, cred] of PLANOS) {
  const liquido = preco * (1 - S.taxaPagamento - S.impostos);
  const custo = cred * custoCredito;
  const lucro = liquido - custo;
  console.log(`${nome.padEnd(24)} R$ ${preco.toFixed(2).padStart(6)} | ${String(cred).padStart(3)} créditos | IA no pior caso R$ ${custo.toFixed(2).padStart(6)} | lucro mínimo R$ ${lucro.toFixed(2).padStart(6)} (${((lucro / preco) * 100).toFixed(0)}%)`);
}
