/**
 * Prova de vida da simulação: confere de ponta a ponta, com o app rodando em http://localhost:3200.
 *   (a) conta nova logada abre /app/settings (200, sem redirecionar)
 *   (b) mensagem de chat logada: resposta do OpenRouter falso, gravada em messages e contada em usage
 *   (c) checkout Pix do Pro → MP falso aprova → aviso assinado → subscriptions.plan = 'pro' com vencimento
 *   (d) clipe do Studio gerado pelo fal falso até "pronto", com o arquivo no armazenamento
 *   (e) link mágico no navegador (Chrome headless): pedir no /login, pegar na caixa falsa, abrir, confirmar, cair em /app
 *
 *   node simulacao/prova-de-vida.mjs           (todas)
 *   node simulacao/prova-de-vida.mjs a c e     (só algumas)
 * O passo (e) usa o playwright-core (AURA_SIM_PLAYWRIGHT=<pasta>) e o Chrome instalado.
 */
import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";
import { PASTA_STORAGE, VIDEO_5S } from "./comum.mjs";
import * as sim from "./cliente.mjs";

const pedidos = process.argv.slice(2).map((x) => x.toLowerCase());
const roda = (letra) => !pedidos.length || pedidos.includes(letra);
const resultados = [];

function conferir(condicao, mensagem) {
  if (!condicao) throw new Error(`falhou: ${mensagem}`);
  console.log(`   ok  ${mensagem}`);
}

async function passo(letra, titulo, fn) {
  if (!roda(letra)) return;
  console.log(`\n(${letra}) ${titulo}`);
  try {
    const evidencia = await fn();
    resultados.push({ letra, ok: true, evidencia });
  } catch (err) {
    console.log(`   ERRO ${err?.stack ?? err}`);
    resultados.push({ letra, ok: false, erro: String(err?.message ?? err) });
  }
}

// ------------------------------------------------------------------------------------------------
await passo("a", "conta logada abre /app/settings", async () => {
  const u = await sim.criarUsuario({ nome: "Ana Prova" });
  const r = await sim.pedirApp("/app/settings", { usuario: u, ip: sim.novoIp() });
  const html = await r.text();
  conferir(r.status === 200, `GET /app/settings → ${r.status} (sem redirecionar; location=${r.headers.get("location") ?? "-"})`);
  conferir(html.includes(u.email), "a página mostra o e-mail da conta");
  const anonimo = await sim.pedirApp("/app/settings", { ip: sim.novoIp() });
  conferir(anonimo.status === 307 && /\/login\?next=/.test(anonimo.headers.get("location") ?? ""), `sem sessão → ${anonimo.status} para ${anonimo.headers.get("location")}`);
  return { usuario: u.id, status: r.status };
});

// ------------------------------------------------------------------------------------------------
await passo("b", "mensagem de chat logada (OpenRouter falso) gravada e contada", async () => {
  await sim.controle("/openrouter/chamadas", undefined, "DELETE");
  const u = await sim.criarUsuario({ nome: "Beto Prova" });
  const r = await sim.pedirApp("/api/chat", {
    usuario: u,
    ip: sim.novoIp(),
    json: { prompt: "Explique em duas frases o que é fotossíntese para uma criança de oito anos.", mode: "auto", kind: "chat", persist: true },
  });
  conferir(r.status === 200 && (r.headers.get("content-type") ?? "").includes("ndjson"), `POST /api/chat → ${r.status} ${r.headers.get("content-type")}`);
  const eventos = await sim.lerNdjson(r);
  const tipos = [...new Set(eventos.map((e) => e.type))];
  const texto = eventos.filter((e) => e.type === "delta").map((e) => e.text).join("");
  conferir(tipos.includes("meta") && tipos.includes("done") && !tipos.includes("error"), `eventos: ${tipos.join(", ")}`);
  conferir(texto.includes("Resposta simulada"), `texto da resposta veio do OpenRouter falso (${texto.length} caracteres)`);
  const msgs = await sim.sql("select role, left(content, 60) as inicio, model from messages where user_id = $1 order by created_at", [u.id]);
  conferir(msgs.length === 2 && msgs[1].role === "assistant" && msgs[1].inicio.includes("Resposta simulada"), `messages: ${msgs.map((m) => m.role).join(" + ")} (modelo ${msgs[1]?.model})`);
  const uso = await sim.sql("select day, requests, prompt_tokens, completion_tokens, estimated_cost from usage where user_id = $1", [u.id]);
  conferir(uso.length === 1 && uso[0].requests >= 1 && uso[0].estimated_cost > 0, `usage: ${JSON.stringify(uso[0])}`);
  const ledger = await sim.sql("select status, model, estimated_cost from model_requests where user_id = $1", [u.id]);
  conferir(ledger.some((l) => l.status === "ok"), `model_requests: ${ledger.map((l) => `${l.status}/${l.model}`).join(", ")}`);
  const chamadas = await sim.chamadasOpenRouter();
  console.log(`        chamadas ao OpenRouter falso: ${chamadas.map((c) => `${c.tipo}(${c.modelo}, ${c.caracteresPrompt} car.)`).join(", ")}`);
  return { mensagens: msgs.length, uso: uso[0], chamadas: chamadas.length };
});

// ------------------------------------------------------------------------------------------------
await passo("c", "checkout Pix do Pro → MP falso aprova → aviso assinado → plano pro", async () => {
  const u = await sim.criarUsuario({ nome: "Carla Prova" });
  const r = await sim.pedirApp("/api/checkout", { usuario: u, ip: sim.novoIp(), json: { plano: "pro", ciclo: "mensal", metodo: "pix", nome: "Carla Prova", email: u.email, lang: "pt" } });
  const j = await r.json();
  conferir(r.status === 200 && j.modo === "real" && j.tipo === "pix" && j.copiaECola, `POST /api/checkout → ${r.status} ${j.modo}/${j.tipo} pagamento ${j.id}`);
  const antes = await sim.sql("select plan from subscriptions where user_id = $1", [u.id]);
  conferir(antes[0]?.plan === "free", "antes de pagar: plano free");
  const st1 = await (await sim.pedirApp(`/api/checkout/status?id=${j.id}`, { usuario: u, ip: sim.novoIp() })).json();
  conferir(st1.status === "pending", `GET /api/checkout/status → ${st1.status}`);
  const ap = await sim.aprovarPagamento(j.id);
  const sig = ap.aviso.cabecalhos["x-signature"];
  conferir(ap.aviso.status === 200, `aviso do MP (x-signature ${sig.slice(0, 22)}…, x-request-id ${ap.aviso.requestId.slice(0, 8)}…) → app respondeu ${ap.aviso.status}`);
  const sub = await sim.sql("select plan, status, provider, current_period_end, ultimo_pagamento_id from subscriptions where user_id = $1", [u.id]);
  const fim = new Date(String(sub[0].current_period_end).replace(" ", "T").replace(/\+00$/, "Z"));
  const dias = (fim.getTime() - Date.now()) / 86_400_000;
  conferir(sub[0].plan === "pro" && sub[0].status === "active" && sub[0].ultimo_pagamento_id === String(j.id), `subscriptions: ${sub[0].plan}/${sub[0].status} via ${sub[0].provider}, pagamento ${sub[0].ultimo_pagamento_id}`);
  conferir(dias > 27 && dias < 32, `vencimento em ${fim.toISOString()} (~${dias.toFixed(1)} dias)`);
  const rep = await sim.repetirAviso(ap.aviso.n);
  const sub2 = await sim.sql("select current_period_end from subscriptions where user_id = $1", [u.id]);
  conferir(rep.status === 200 && sub2[0].current_period_end === sub[0].current_period_end, "o mesmo aviso repetido (replay) não muda o vencimento");
  const errado = await sim.controle("/mp/aviso", { tipo: "payment", dataId: j.id, assinatura: "errada" });
  conferir(errado.status === 401, `aviso com assinatura errada → ${errado.status}`);
  const pg = await sim.sql("select payment_id, status, produto from pagamentos_mp where user_id = $1", [u.id]);
  conferir(pg.length === 1 && pg[0].status === "approved", `pagamentos_mp: ${JSON.stringify(pg)}`);
  return { pagamento: j.id, plano: sub[0].plan, vencimento: fim.toISOString(), avisoStatus: ap.aviso.status };
});

// ------------------------------------------------------------------------------------------------
await passo("d", "clipe do Studio gerado pelo fal falso até pronto, com o arquivo guardado", async () => {
  // Conta nova só tem os 3 créditos de teste: o Hailuo de 6 s custa 3 (lib/studio.ts). Conta grátis = com tela final.
  await sim.modoFal("normal", 2);
  const contagemAntes = await sim.contagemFal();
  const u = await sim.criarUsuario({ nome: "Davi Prova" });
  const ip = sim.novoIp();
  const g = await (await sim.pedirApp("/api/studio", { usuario: u, ip })).json();
  conferir(g.logado && !g.demo && g.saldo > 0, `GET /api/studio → logado, sem demo, saldo ${g.saldo} créditos de teste`);
  const r = await sim.pedirApp("/api/studio", {
    usuario: u,
    ip,
    json: { pedido: "Uma xícara de café sendo servida numa mesa de madeira, vapor subindo", modelo: "hailuo", duracao: 6, formato: "9:16", som: false, lang: "pt" },
  });
  const j = await r.json();
  conferir(r.status === 200 && j.video?.id && !j.erro, `POST /api/studio → ${r.status}, vídeo ${j.video?.id} (${j.video?.status}), saldo ${j.saldo}`);
  const id = j.video.id;
  const linha = await sim.esperarAte(
    async () => {
      const [v] = await sim.sql("select status, passo, arquivo_path, video_url, erro from studio_videos where id = $1", [id]);
      // "pronto" é gravado antes da cópia do MP4 para o armazenamento (concluir, lib/studio-servidor.ts): espera os dois.
      return v && ((v.status === "pronto" && v.arquivo_path) || v.status === "erro") ? v : null;
    },
    { ms: 60_000, intervalo: 500 },
  );
  conferir(linha.status === "pronto", `studio_videos.status = ${linha.status} (passo ${linha.passo}${linha.erro ? `, erro ${linha.erro}` : ""})`);
  conferir(!!linha.arquivo_path, `arquivo_path = ${linha.arquivo_path}`);
  const [obj] = await sim.sql("select metadata from storage.objects where bucket_id = 'studio' and name = $1", [linha.arquivo_path]);
  const noDisco = path.join(PASTA_STORAGE, "studio", ...linha.arquivo_path.split("/"));
  conferir(obj?.metadata?.size === fs.statSync(VIDEO_5S).size && obj.metadata.mimetype === "video/mp4", `storage.objects: ${obj?.metadata?.size} bytes, ${obj?.metadata?.mimetype}`);
  conferir(fs.existsSync(noDisco), `arquivo no disco: ${noDisco}`);
  const g2 = await (await sim.pedirApp("/api/studio", { usuario: u, ip })).json();
  const pub = g2.videos.find((v) => v.id === id);
  const v = await fetch(pub.video);
  conferir(pub.status === "pronto" && pub.guardado && v.status === 200 && v.headers.get("content-type") === "video/mp4", `GET /api/studio devolve link assinado que abre (${v.status} ${v.headers.get("content-type")})`);
  const depois = await sim.contagemFal();
  const novos = Object.fromEntries(Object.entries(depois).map(([k, n]) => [k, n - (contagemAntes[k] ?? 0)]).filter(([, n]) => n > 0));
  conferir(Object.values(novos).every((n) => n === 1), `envios ao fal (um por etapa, sem duplicata): ${JSON.stringify(novos)}`);
  const avisos = (await sim.controle("/fal/avisos")).slice(-Object.keys(novos).length);
  conferir(avisos.every((a) => a.status === 200), `avisos do fal ao app: ${avisos.map((a) => a.status).join(", ")}`);
  const mails = (await sim.emailsResend()).filter((e) => [].concat(e.para).includes(u.email));
  console.log(`        e-mail "vídeo pronto" no Resend falso: ${mails.length ? mails[0].assunto : "nenhum"}`);
  return { video: id, arquivo: linha.arquivo_path, envios: novos };
});

// ------------------------------------------------------------------------------------------------
await passo("e", "link mágico no navegador (Chrome headless)", async () => {
  const PLAYWRIGHT = process.env.AURA_SIM_PLAYWRIGHT || "C:/Users/User/AppData/Local/npm-cache/_npx/705bc6b22212b352/node_modules/playwright-core";
  const { chromium } = createRequire(import.meta.url)(PLAYWRIGHT);
  const email = `navegador-${Date.now()}@simulacao.local`;
  const navegador = await chromium.launch({ channel: "chrome", headless: true });
  const erros = [];
  try {
    const ctx = await navegador.newContext({ extraHTTPHeaders: { "x-forwarded-for": sim.novoIp() } });
    const p = await ctx.newPage();
    p.on("console", (m) => m.type() === "error" && erros.push(m.text()));
    p.on("requestfailed", (r) => erros.push(`falhou ${r.url()} ${r.failure()?.errorText}`));
    await p.goto(`${sim.URL_APP}/login`);
    await p.getByRole("button", { name: /Continuar com e-mail|Continue with email/i }).click().catch(() => undefined);
    await p.locator('input[type="email"]').fill(email);
    await p.locator('input[type="email"]').press("Enter");
    await p.getByText(/Confira seu e-mail|Check your email/i).waitFor({ timeout: 15_000 });
    conferir(true, "o /login mostrou \"Confira seu e-mail\" (signInWithOtp do navegador → Supabase falso)");
    const msg = await sim.ultimoEmail(email);
    conferir(msg.link.startsWith(`${sim.URL_APP}/auth/callback?token_hash=`), `e-mail na caixa falsa: ${msg.link.slice(0, 70)}…`);
    await p.goto(msg.link);
    await p.waitForURL(/\/login\/confirmar/, { timeout: 15_000 });
    conferir(p.url().startsWith(`${sim.URL_APP}/login/confirmar`), `abriu ${p.url().split("?")[0]}`);

    // A página de confirmar usa referrer "no-referrer": o Chrome manda "Origin: null" no POST, e o /auth/callback
    // aceita porque o Sec-Fetch-Site diz same-origin (antes da 1.6.2 isso recusava e o login não terminava).
    let origemDoPost = null;
    p.on("request", (r) => r.method() === "POST" && r.url().endsWith("/auth/callback") && (origemDoPost = r.headers().origin ?? "(sem)"));
    await p.locator('form[action="/auth/callback"] button[type="submit"]').click();
    await p.waitForURL((u) => u.pathname.startsWith("/app") || u.pathname === "/login", { timeout: 20_000 });
    conferir(new URL(p.url()).pathname.startsWith("/app"), `depois de confirmar (Origin do POST: ${origemDoPost}): ${p.url()}`);
    const cookies = await ctx.cookies();
    const sessao = cookies.filter((c) => c.name.startsWith(sim.NOME_COOKIE));
    conferir(sessao.length > 0, `cookie de sessão no navegador: ${sessao.map((c) => c.name).join(", ")}`);
    await p.goto(`${sim.URL_APP}/app/settings`);
    conferir(new URL(p.url()).pathname === "/app/settings" && (await p.content()).includes(email), "logado: /app/settings abre com o e-mail da conta");
    const [reg] = await sim.sql("select count(*)::int n from registros_acesso r join auth.users u on u.id = r.user_id where u.email = $1", [email]);
    conferir(reg.n >= 1, `registros_acesso gravou a entrada (${reg.n})`);
    // O mesmo link de novo, num navegador sem sessão (com sessão, o /login manda direto para /app): uso único.
    const ctx2 = await navegador.newContext({ extraHTTPHeaders: { "x-forwarded-for": sim.novoIp() } });
    const p2 = await ctx2.newPage();
    await p2.goto(msg.link);
    await p2.waitForURL(/\/login\/confirmar/, { timeout: 15_000 });
    await p2.locator('form[action="/auth/callback"] button[type="submit"]').click();
    await p2.waitForURL((u) => u.pathname === "/login" || u.pathname.startsWith("/app"), { timeout: 15_000 });
    conferir(/error=expired|error=invalid/.test(p2.url()), `link já usado → ${p2.url().replace(sim.URL_APP, "")}`);
    if (erros.length) console.log(`        erros no navegador: ${erros.slice(0, 5).join(" | ")}`);
    return { email, final: p.url() };
  } finally {
    await navegador.close();
  }
});

sim.fecharBanco();
console.log("\nResumo:");
for (const r of resultados)
  console.log(`  (${r.letra}) ${r.ok ? "OK" : `FALHOU: ${r.erro}`}`);
process.exit(resultados.every((r) => r.ok) ? 0 : 1);
