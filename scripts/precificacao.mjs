#!/usr/bin/env node
/**
 * Conta de quanto cada assinante custa em IA e quanto sobra de lucro em cada plano.
 * Rodar: node scripts/precificacao.mjs   (busca os preços atuais da OpenRouter e o dólar do dia)
 *
 * Todas as suposições estão em SUPOSICOES. Quando tiver uso real (tabela `usage` no Supabase),
 * troque os números de mensagens e a mistura de modelos pelos reais e rode de novo.
 */
import { readFileSync } from "node:fs";

const SUPOSICOES = {
  // Tamanho médio de uma mensagem (pergunta + histórico + instruções), em tokens.
  tokensEntrada: 2500,
  tokensSaida: 700,
  // Para onde o roteador manda as mensagens (soma 1). Ids do lib/models.catalog.json.
  // 45% leves, 45% intermediárias, 10% top (lib/router.ts + intérprete).
  mistura: { "gpt-mini": 0.3, "claude-haiku": 0.15, "gpt-medio": 0.2, "claude-medio": 0.2, "gemini-medio": 0.05, gpt: 0.04, "claude-sonnet": 0.04, "gemini-pro": 0.02 },
  // Equipe de IAs: o intérprete (GPT Luna, ~1.200 tokens de entrada e 400 de saída) roda em quase toda mensagem;
  // a reescrita depois do revisor refaz ~50% das respostas top e ~20% das intermediárias.
  interprete: { entrada: 1200, saida: 400 },
  reescrita: { top: 0.5, medio: 0.2 },
  // Parte das mensagens no modo "Comparar" (3 IAs + 1 síntese = 4 respostas).
  parteComparar: 0.1,
  taxaOpenRouter: 0.055, // taxa na compra de créditos
  folgaDolar: 0.1, // 10% acima do dólar do dia, para variação do câmbio
  taxaPagamento: 0.0499, // Mercado Pago no cartão (Pix é 0,99%; usamos o pior caso)
  impostos: 0.06, // Simples Nacional, faixa inicial (confirmar com o contador)
  // Perfis de uso por mês e quanto dos assinantes está em cada um.
  perfis: [
    { nome: "leve", mensagensMes: 220, parte: 0.5 }, // ~10 por dia útil
    { nome: "médio", mensagensMes: 660, parte: 0.35 }, // ~30 por dia útil
    { nome: "pesado", mensagensMes: 1760, parte: 0.15 }, // ~80 por dia útil
  ],
};

// Preços de venda propostos (reais por mês; Business é por pessoa). Os mesmos de lib/precos.ts.
// cotaUsd = monthlyPremiumUsd e tetoUsd = monthlyMaxUsd de lib/plans.ts (o teto é o pior caso possível).
const PLANOS = {
  pro: { mensal: 109.9, anualPorMes: 99.9, cotaUsd: 7.5, tetoUsd: 8.5 },
  business: { mensal: 169.9, anualPorMes: 149.9, cotaUsd: 12, tetoUsd: 13.5 },
};
// Depois da cota, o app troca cada IA cara pela econômica da mesma empresa (enforcePlan em app/api/chat/route.ts).
const ECONOMICA = { gpt: "gpt-mini", "gpt-medio": "gpt-mini", "claude-sonnet": "claude-haiku", "claude-medio": "claude-haiku", "gemini-pro": "gemini-flash", "gemini-medio": "gemini-flash", "gpt-mini": "gpt-mini", "claude-haiku": "claude-haiku" };

const catalogo = JSON.parse(readFileSync(new URL("../lib/models.catalog.json", import.meta.url)));
const or = await (await fetch("https://openrouter.ai/api/v1/models")).json();
const precoOR = Object.fromEntries(or.data.map((m) => [m.id, m.pricing]));
let dolar = 5.7;
try {
  dolar = Number((await (await fetch("https://economia.awesomeapi.com.br/json/last/USD-BRL")).json()).USDBRL.bid);
} catch {}
const dolarConta = dolar * (1 + SUPOSICOES.folgaDolar);

const s = SUPOSICOES;
const custoMsg = {};
console.log(`\nDólar do dia R$ ${dolar.toFixed(2)} → usado na conta R$ ${dolarConta.toFixed(2)}\n`);
console.log("Custo de uma mensagem típica (2.500 tokens de entrada, 700 de saída):");
for (const m of catalogo.models) {
  const p = precoOR[m.openRouterId];
  if (!p) {
    console.log(`  ${m.label.padEnd(14)} não está mais na OpenRouter (rode npm run models:check)`);
    continue;
  }
  const usd = s.tokensEntrada * Number(p.prompt) + s.tokensSaida * Number(p.completion);
  custoMsg[m.id] = usd;
  console.log(`  ${m.label.padEnd(14)} US$ ${usd.toFixed(4)}  ≈ R$ ${(usd * dolarConta).toFixed(3)}`);
}

const nivel = (id) => { const m = catalogo.models.find((x) => x.id === id); return m?.rapida ? "leve" : m?.media ? "medio" : "top"; };
const luna = precoOR["openai/gpt-6-luna"];
const custoInterprete = luna ? s.interprete.entrada * Number(luna.prompt) + s.interprete.saida * Number(luna.completion) : 0;
const media = custoInterprete + Object.entries(s.mistura).reduce((t, [id, peso]) => t + peso * (custoMsg[id] ?? 0) * (1 + (s.reescrita[nivel(id)] ?? 0)), 0);
const mediaComComparar = media * (1 - s.parteComparar) + media * 4 * s.parteComparar;
const usdParaReal = (usd) => usd * (1 + s.taxaOpenRouter) * dolarConta;
console.log(`\nMédia por mensagem com o roteador (inclui 10% no modo Comparar): R$ ${usdParaReal(mediaComComparar).toFixed(3)}\n`);

const mediaEco = custoInterprete + Object.entries(s.mistura).reduce((t, [id, peso]) => t + peso * (custoMsg[ECONOMICA[id]] ?? 0), 0);
console.log(`Média por mensagem no modo econômico (depois da cota): R$ ${usdParaReal(mediaEco).toFixed(3)}\n`);

for (const [nome, pl] of Object.entries(PLANOS)) {
  const msgsNaCota = pl.cotaUsd / mediaComComparar;
  const custoDe = (msgs) => usdParaReal(Math.min(pl.tetoUsd, Math.min(msgs, msgsNaCota) * mediaComComparar + Math.max(0, msgs - msgsNaCota) * mediaEco));
  console.log(`${nome.toUpperCase()}: cota de US$ ${pl.cotaUsd} ≈ ${Math.round(msgsNaCota)} mensagens no Aura Auto por mês (escolhendo sempre Claude Fable ou GPT-6.3: ${Math.round(pl.cotaUsd / custoMsg.gpt)})`);
  let medio = 0;
  for (const p of s.perfis) {
    const c = custoDe(p.mensagensMes);
    medio += p.parte * c;
    console.log(`  usuário ${p.nome.padEnd(7)} (${p.mensagensMes} msgs/mês): R$ ${c.toFixed(2)} de IA`);
  }
  const pior = usdParaReal(pl.tetoUsd);
  const msgsNoTeto = msgsNaCota + (pl.tetoUsd - pl.cotaUsd) / mediaEco;
  console.log(`  média ponderada: R$ ${medio.toFixed(2)} | pior caso (bate o teto de ${Math.round(msgsNoTeto)} msgs): R$ ${pior.toFixed(2)}`);
  for (const [ciclo, preco] of [["mensal", pl.mensal], ["anual", pl.anualPorMes]]) {
    const liquido = preco * (1 - s.taxaPagamento - s.impostos);
    const lucro = liquido - medio;
    console.log(
      `  ${ciclo.padEnd(6)} R$ ${preco.toFixed(2)} → sobra após taxas e impostos R$ ${liquido.toFixed(2)} | ` +
        `lucro com o usuário médio R$ ${lucro.toFixed(2)} (${((lucro / preco) * 100).toFixed(0)}%) | pior caso R$ ${(liquido - pior).toFixed(2)}`,
    );
  }
  console.log("");
}
const gratis = usdParaReal(30 * 30 * mediaEco * 0.15);
console.log(`Plano grátis (só IAs econômicas): ~R$ ${gratis.toFixed(2)}/mês por usuário que usa 15% do limite; é custo de aquisição.`);
console.log("\nFora da conta: servidor e banco (Vercel + Supabase ≈ US$ 45/mês fixos) e o plano grátis.");
