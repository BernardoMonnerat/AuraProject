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

// Plano anual: paga 10 meses e usa 12 (mesmo número de créditos por mês).
console.log("\nAnual (por mês, pagando 10 e usando 12):");
for (const [nome, preco, cred] of PLANOS.slice(0, 3)) {
  const porMes = (preco * 10) / 12;
  const lucro = porMes * (1 - S.taxaPagamento - S.impostos) - cred * custoCredito;
  console.log(`${nome.padEnd(24)} R$ ${porMes.toFixed(2).padStart(6)} | lucro mínimo R$ ${lucro.toFixed(2).padStart(6)} (${((lucro / porMes) * 100).toFixed(0)}%)`);
}
// Combinado Aura Pro + Studio Criador. O custo do chat Pro não entra aqui (ver a conta dos planos de chat).
{
  const preco = 209.9;
  const sobraParaChat = preco * (1 - S.taxaPagamento - S.impostos) - 130 * custoCredito;
  console.log(`\nCombinado Pro + Criador   R$ ${preco.toFixed(2)} | depois da IA de vídeo sobram R$ ${sobraParaChat.toFixed(2)} para cobrir o chat Pro (vendido sozinho a R$ 79,90)`);
}
// Extras do vídeo completo: legenda 1 cr (US$ 0,03/min), narração 1 cr (~US$ 0,06), música 2 cr (US$ 0,20), montagem 1 cr (centavos de dólar).
