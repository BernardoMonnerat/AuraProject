/**
 * Base da suíte de testes de ponta a ponta (simulacao/testes/*.mjs). Cada arquivo de área faz:
 *
 *   import { area, conferir, sim, novaConta } from "./base.mjs";
 *   const t = area("conta");
 *   t.cenario("nome do cenário", async () => { ... conferir(cond, "o que foi conferido") ... });
 *   await t.rodar();
 *
 * Cada cenário cria as próprias contas (e-mail único) e usa o próprio IP (sim.novoIp), então não depende de ordem.
 * Antes de cada cenário os serviços falsos voltam ao modo normal (OpenRouter, fal e falhas do MP).
 * O resultado de cada área vai para simulacao/.dados/testes/<área>.json (o rodar.mjs junta tudo).
 * Filtro: node simulacao/testes/conta.mjs "link mágico"   (só os cenários cujo nome contém o texto)
 */
import fs from "node:fs";
import http from "node:http";
import path from "node:path";
import { createRequire } from "node:module";
import { randomBytes } from "node:crypto";
import { PASTA_DADOS, SEGREDOS, URL_SERVICOS, URL_SUPABASE, URL_APP, CHAVE_ANON, esperar } from "../comum.mjs";
import * as sim from "../cliente.mjs";

export { sim, esperar };

export const PLAYWRIGHT = process.env.AURA_SIM_PLAYWRIGHT || "playwright-core";
/** Onde ficam as capturas de tela das telas com problema (área "paginas"). */
export const PASTA_FOTOS = process.env.AURA_SIM_FOTOS || path.join(PASTA_DADOS, "fotos");
const PASTA_RESULTADOS = path.join(PASTA_DADOS, "testes");

export class Falha extends Error {}

/** Confere uma condição: falha o cenário com a mensagem, ou imprime "ok". */
export function conferir(condicao, mensagem) {
  if (!condicao) throw new Falha(mensagem);
  console.log(`     ok  ${mensagem}`);
}
/** Só anota (não falha). */
export const nota = (texto) => console.log(`     ..  ${texto}`);

/** Volta os serviços falsos ao normal (modos do OpenRouter e do fal, falhas forçadas do MP). */
export async function servicosNormais() {
  await sim.modoOpenRouter({ modo: "normal", moderacao: "aprovar", interprete: "normal", revisor: "aprovar", atrasoMs: 400, pedacos: 25, modelosIndisponiveis: [] });
  await sim.modoFal("normal", 2);
  await sim.falhasMp({});
}

export function area(nome) {
  const cenarios = [];
  const filtros = process.argv.slice(2).map((x) => x.toLowerCase());
  return {
    cenario(titulo, fn, { tempo = 240_000 } = {}) {
      cenarios.push({ titulo, fn, tempo });
    },
    async rodar() {
      const resultados = [];
      const inicioArea = Date.now();
      console.log(`\n=== Área: ${nome} ===`);
      for (const c of cenarios) {
        if (filtros.length && !filtros.some((f) => c.titulo.toLowerCase().includes(f))) continue;
        console.log(`\n  - ${c.titulo}`);
        const inicio = Date.now();
        let timer;
        try {
          await servicosNormais();
          await Promise.race([c.fn(), new Promise((_, rej) => (timer = setTimeout(() => rej(new Falha(`tempo esgotado (${c.tempo / 1000} s)`)), c.tempo)))]);
          resultados.push({ area: nome, cenario: c.titulo, ok: true, ms: Date.now() - inicio });
          console.log(`    OK (${((Date.now() - inicio) / 1000).toFixed(1)} s)`);
        } catch (err) {
          const msg = String(err?.message ?? err);
          resultados.push({ area: nome, cenario: c.titulo, ok: false, erro: msg, ms: Date.now() - inicio });
          console.log(`    FALHOU: ${msg}`);
          if (!(err instanceof Falha)) console.log(String(err?.stack ?? "").split("\n").slice(1, 6).join("\n"));
        } finally {
          clearTimeout(timer);
        }
      }
      await servicosNormais().catch(() => undefined);
      sim.fecharBanco();
      fs.mkdirSync(PASTA_RESULTADOS, { recursive: true });
      fs.writeFileSync(path.join(PASTA_RESULTADOS, `${nome}.json`), JSON.stringify({ area: nome, ms: Date.now() - inicioArea, resultados }, null, 2));
      const falhas = resultados.filter((r) => !r.ok);
      console.log(`\n=== ${nome}: ${resultados.length - falhas.length}/${resultados.length} OK ===`);
      for (const r of resultados) console.log(`  ${r.ok ? "OK     " : "FALHOU "} ${r.cenario}${r.ok ? "" : ` — ${r.erro}`}`);
      process.exit(falhas.length ? 1 : 0);
    },
  };
}

// ---------------------------------------------------------------- datas e banco

/** Data de um timestamptz lido do banco ("2026-12-12 22:05:13.865+00") ou de um ISO. */
export function dt(v) {
  if (!v) return null;
  if (v instanceof Date) return v;
  let s = String(v).trim().replace(" ", "T");
  s = s.replace(/([+-]\d\d)$/, "$1:00");
  return new Date(s);
}
/** Dias (fração) de agora até a data. */
export const diasAte = (v) => (dt(v).getTime() - Date.now()) / 86_400_000;
export const isoDaqui = (dias) => new Date(Date.now() + dias * 86_400_000).toISOString();
export const hoje = () => new Date().toISOString().slice(0, 10);

export async function linha(sqlTexto, params = []) {
  return (await sim.sql(sqlTexto, params))[0] ?? null;
}

/** Plano do chat direto no banco (para preparar o cenário): plano, vencimento em `dias`, status e assinatura no cartão. */
export async function definirPlano(userId, plano, { dias = 30, status = "active", assinatura = null, pagamento = null } = {}) {
  await sim.sql(
    "update subscriptions set plan = $2, status = $3, current_period_end = $4, provider_subscription_id = $5, ultimo_pagamento_id = $6, provider = 'mercadopago' where user_id = $1",
    [userId, plano, status, dias === null ? null : isoDaqui(dias), assinatura, pagamento],
  );
}

/** Uso do dia (usage) direto no banco, para testar o limite sem fazer 30 perguntas. */
export async function definirUso(userId, { dia = hoje(), pedidos = 0, custo = 0 } = {}) {
  await sim.sql(
    `insert into usage (user_id, day, requests, estimated_cost) values ($1, $2, $3, $4)
     on conflict (user_id, day) do update set requests = excluded.requests, estimated_cost = excluded.estimated_cost`,
    [userId, dia, pedidos, custo],
  );
}

export async function saldoStudio(userId) {
  return Number((await linha("select coalesce(sum(delta),0)::int s from studio_creditos where user_id = $1", [userId])).s);
}

// ---------------------------------------------------------------- contas e app

/** Conta nova (e-mail único), já logada, com o próprio IP. Também traz o JWT para o PostgREST. */
export async function novaConta(nome = "Pessoa de Teste", email) {
  const u = await sim.criarUsuario({ nome, email });
  return { ...u, ip: sim.novoIp(), jwt: u.sessao.access_token };
}

/** Pedido ao app com a sessão e o IP da conta (opcoes como sim.pedirApp). */
export const pedir = (u, caminho, opcoes = {}) => sim.pedirApp(caminho, { usuario: u ?? undefined, ip: opcoes.ip ?? u?.ip ?? sim.novoIp(), ...opcoes });

export async function json(r) {
  const t = await r.text();
  try {
    return t ? JSON.parse(t) : null;
  } catch {
    return { _texto: t.slice(0, 300) };
  }
}

/** Pergunta ao chat. Devolve { status, eventos, tipos, texto, corpo } (corpo = JSON quando não é stream). */
export async function chat(u, corpo, opcoes = {}) {
  const r = await pedir(u, "/api/chat", { json: { mode: "auto", kind: "chat", persist: true, ...corpo }, ...opcoes });
  const ct = r.headers.get("content-type") ?? "";
  if (!ct.includes("ndjson")) return { status: r.status, eventos: [], tipos: [], texto: "", corpo: await json(r), headers: r.headers };
  const eventos = await sim.lerNdjson(r);
  return {
    status: r.status,
    eventos,
    tipos: [...new Set(eventos.map((e) => e.type))],
    texto: eventos.filter((e) => e.type === "delta").map((e) => e.text).join(""),
    corpo: null,
    headers: r.headers,
  };
}

/** Pix: cria pelo /api/checkout (corpo extra: plano, ciclo, produto, assentos) e, se `aprovar`, aprova no MP falso. */
/**
 * Planos só do Studio e combinado saíram de venda (VENDE_PLANOS_STUDIO), mas quem já tem continua pagando e recebendo.
 * Para testar essas contas, a cobrança nasce direto no Mercado Pago falso, como as de uma assinatura antiga.
 */
const FORA_DE_VENDA = { combo: 209.9, "studio-start": 59.9, "studio-criador": 149.9, "studio-agencia": 399.9 };
async function cobrarForaDeVenda(u, extra, caminho, corpo) {
  const ciclo = extra.ciclo === "anual" ? "anual" : "mensal";
  const valor = Math.round(FORA_DE_VENDA[extra.plano] * (ciclo === "anual" ? 10 : 1) * 100) / 100;
  const r = await fetch(`${URL_SERVICOS}/mercadopago${caminho}`, {
    method: "POST",
    headers: { Authorization: `Bearer ${SEGREDOS.mercadopagoToken}`, "Content-Type": "application/json" },
    body: JSON.stringify({ external_reference: `${u.id}|${extra.plano}|${ciclo}|1`, ...corpo(valor) }),
  });
  return r.json();
}
const foraDeVenda = (extra) => extra.produto === "studio" && extra.plano in FORA_DE_VENDA;

export async function checkoutPix(u, extra, { aprovar = true, ip } = {}) {
  if (foraDeVenda(extra)) {
    const p = await cobrarForaDeVenda(u, extra, "/v1/payments", (valor) => ({ transaction_amount: valor, payment_method_id: "pix", payer: { email: u.email, first_name: "Pessoa" } }));
    const ap = aprovar ? await sim.aprovarPagamento(p.id) : null;
    return { status: 200, corpo: p, id: String(p.id), aviso: ap?.aviso ?? null };
  }
  const r = await pedir(u, "/api/checkout", { ip: ip ?? sim.novoIp(), json: { metodo: "pix", nome: "Pessoa Teste", email: u.email, lang: "pt", ...extra } });
  const j = await json(r);
  if (r.status !== 200) return { status: r.status, corpo: j };
  const ap = aprovar ? await sim.aprovarPagamento(j.id) : null;
  return { status: r.status, corpo: j, id: j.id, aviso: ap?.aviso ?? null };
}

/** Cartão (assinatura preapproval): cria pelo /api/checkout e devolve o id da assinatura no MP falso. */
export async function checkoutCartao(u, extra) {
  if (foraDeVenda(extra)) {
    const a = await cobrarForaDeVenda(u, extra, "/preapproval", (valor) => ({ payer_email: u.email, auto_recurring: { frequency: 1, frequency_type: "months", transaction_amount: valor, currency_id: "BRL" } }));
    await sim.sql("insert into assinaturas_mp (preapproval_id, user_id, produto, status) values ($1, $2, $3, 'pending')", [a.id, u.id, extra.plano === "combo" ? "combo" : "studio"]);
    return { status: 200, corpo: a, id: a.id };
  }
  const r = await pedir(u, "/api/checkout", { ip: sim.novoIp(), json: { metodo: "cartao", nome: "Pessoa Teste", email: u.email, lang: "pt", ...extra } });
  const j = await json(r);
  const id = j?.url ? j.url.split("/").pop() : null;
  return { status: r.status, corpo: j, id };
}

export async function esperarVideo(id, ms = 90_000) {
  return sim.esperarAte(
    async () => {
      const v = await linha("select * from studio_videos where id = $1", [id]);
      // Clipe: "pronto" é gravado antes da cópia do MP4 (concluir, lib/studio-servidor.ts); etapa de projeto não tem cópia.
      return v && ((v.status === "pronto" && (v.arquivo_path || v.projeto_id)) || v.status === "erro") ? v : null;
    },
    { ms, intervalo: 500 },
  );
}

export async function esperarProjeto(id, ms = 150_000) {
  return sim.esperarAte(
    async () => {
      const p = await linha("select * from studio_projetos where id = $1", [id]);
      return p && (p.status === "pronto" || p.status === "erro") ? p : null;
    },
    { ms, intervalo: 750 },
  );
}

/** Dá créditos do Studio direto no banco (motivo "pacote": conta paga, sem tela final). */
export async function darCreditos(userId, qtd, motivo = "pacote") {
  await sim.sql("insert into studio_creditos (user_id, delta, motivo, ref) values ($1, $2, $3, $4)", [userId, qtd, motivo, `teste:${motivo}:${randomBytes(6).toString("hex")}`]);
}

/** Pede um link mágico ao Supabase falso, como o /login faria (sem PKCE), e devolve o link da caixa falsa. */
export async function linkMagico(email) {
  const r = await fetch(`${URL_SUPABASE}/auth/v1/otp?redirect_to=${encodeURIComponent(`${URL_APP}/auth/callback`)}`, {
    method: "POST",
    headers: { apikey: CHAVE_ANON, Authorization: `Bearer ${CHAVE_ANON}`, "Content-Type": "application/json" },
    body: JSON.stringify({ email, create_user: true, data: {} }),
  });
  if (!r.ok) throw new Error(`otp ${r.status} ${await r.text()}`);
  return (await sim.ultimoEmail(email)).link;
}

// ---------------------------------------------------------------- navegador

let pw = null;
export function playwright() {
  pw ??= createRequire(import.meta.url)(PLAYWRIGHT);
  return pw;
}
export async function abrirNavegador() {
  return playwright().chromium.launch({ channel: "chrome", headless: true });
}
/** Contexto do navegador já logado na conta (cookies da sessão no formato do @supabase/ssr). */
export async function contextoLogado(navegador, u, { idioma = "pt", tema } = {}) {
  const ctx = await navegador.newContext({ extraHTTPHeaders: { "x-forwarded-for": u?.ip ?? sim.novoIp() }, colorScheme: tema === "light" ? "light" : "dark" });
  const cookies = [{ name: "aura-idioma", value: idioma, domain: "localhost", path: "/" }];
  if (u) for (const c of u.cookies) cookies.push({ name: c.name, value: c.value, domain: "localhost", path: "/", sameSite: "Lax" });
  await ctx.addCookies(cookies);
  if (tema) await ctx.addInitScript((t) => localStorage.setItem("aura-tema", t), tema);
  return ctx;
}

/** Servidor http de "outro site" (porta livre qualquer), para testar formulários vindos de fora. Devolve { url, fechar }. */
export async function outroSite(html) {
  const s = http.createServer((req, res) => {
    res.writeHead(200, { "Content-Type": "text/html; charset=utf-8" });
    res.end(html);
  });
  await new Promise((ok) => s.listen(0, "127.0.0.1", ok));
  return { url: `http://127.0.0.1:${s.address().port}/`, fechar: () => new Promise((ok) => s.close(ok)) };
}
