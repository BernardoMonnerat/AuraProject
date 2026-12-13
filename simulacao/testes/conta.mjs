/**
 * Área 1: login e conta. Link mágico no navegador, link repetido, link de outra pessoa com alguém logado,
 * formulário de confirmar vindo de outro site, sair (limpa o navegador), exportar dados e excluir a conta.
 */
import fs from "node:fs";
import path from "node:path";
import { PASTA_STORAGE, URL_APP, URL_SUPABASE, CHAVE_SERVICO } from "../comum.mjs";
import { area, conferir, nota, sim, novaConta, pedir, json, chat, linha, linkMagico, abrirNavegador, contextoLogado, outroSite, checkoutCartao, checkoutPix } from "./base.mjs";

const t = area("conta");
const mascarar = (email) => email.replace(/^(.).*(@.*)$/, "$1•••$2");

/** POST do formulário de /login/confirmar, com os cabeçalhos que o teste quiser (sem os automáticos do pedirApp). */
async function postarConfirmar(tokenHash, cabecalhos) {
  return fetch(`${URL_APP}/auth/callback`, {
    method: "POST",
    redirect: "manual",
    headers: { "Content-Type": "application/x-www-form-urlencoded", "x-forwarded-for": sim.novoIp(), ...cabecalhos },
    body: new URLSearchParams({ token_hash: tokenHash, type: "email", next: "/app" }).toString(),
  });
}
const temSessao = (r) => (r.headers.getSetCookie?.() ?? []).some((c) => c.startsWith(`${sim.NOME_COOKIE}=`) && !/max-age=0/i.test(c) && !/=;/.test(c));
const tokenDoLink = (link) => new URL(link).searchParams.get("token_hash");

/** Grava um arquivo no armazenamento "studio" com a chave de serviço (como o servidor da Aura faz). */
async function guardar(caminho, tipo = "image/png", bytes = Buffer.from("arquivo de teste")) {
  const r = await fetch(`${URL_SUPABASE}/storage/v1/object/studio/${caminho}`, {
    method: "POST",
    headers: { apikey: CHAVE_SERVICO, Authorization: `Bearer ${CHAVE_SERVICO}`, "Content-Type": tipo, "x-upsert": "true" },
    body: bytes,
  });
  if (!r.ok) throw new Error(`upload ${caminho}: ${r.status} ${await r.text()}`);
}
const arquivosDa = async (userId) => (await sim.sql("select name from storage.objects where bucket_id = 'studio' and name like $1", [`${userId}/%`])).map((r) => r.name);

// ------------------------------------------------------------------------------------------------
t.cenario("link mágico no navegador entra (sem contorno) e o mesmo link de novo é recusado", async () => {
  const email = `nav-${Date.now()}@simulacao.local`;
  const nav = await abrirNavegador();
  try {
    const ctx = await contextoLogado(nav, null);
    const p = await ctx.newPage();
    await p.goto(`${URL_APP}/login`);
    await p.getByRole("button", { name: /Continuar com e-mail|Continue with email/i }).click().catch(() => undefined);
    await p.locator('input[type="email"]').fill(email);
    await p.locator('input[type="email"]').press("Enter");
    await p.getByText(/Confira seu e-mail|Check your email/i).waitFor({ timeout: 15_000 });
    const msg = await sim.ultimoEmail(email);
    await p.goto(msg.link);
    await p.waitForURL(/\/login\/confirmar/, { timeout: 15_000 });
    let origem = null;
    p.on("request", (r) => r.method() === "POST" && r.url().endsWith("/auth/callback") && (origem = r.headers().origin ?? "(sem)"));
    await p.locator('form[action="/auth/callback"] button[type="submit"]').click();
    await p.waitForURL((u) => u.pathname.startsWith("/app") || u.pathname === "/login", { timeout: 20_000 });
    conferir(new URL(p.url()).pathname.startsWith("/app"), `clique real em "Entrar" (Origin do POST: ${origem}) → ${p.url().replace(URL_APP, "")}`);
    const reg = await linha("select count(*)::int n from registros_acesso r join auth.users u on u.id = r.user_id where u.email = $1", [email]);
    conferir(reg.n >= 1, `registros_acesso gravou a entrada (${reg.n})`);
    const ctx2 = await contextoLogado(nav, null);
    const p2 = await ctx2.newPage();
    await p2.goto(msg.link);
    await p2.waitForURL(/\/login\/confirmar/, { timeout: 15_000 });
    await p2.locator('form[action="/auth/callback"] button[type="submit"]').click();
    await p2.waitForURL((u) => u.pathname === "/login" || u.pathname.startsWith("/app"), { timeout: 15_000 });
    conferir(/error=(expired|invalid)/.test(p2.url()), `link já usado → ${p2.url().replace(URL_APP, "")}`);
    conferir(!(await ctx2.cookies()).some((c) => c.name === sim.NOME_COOKIE), "o segundo navegador ficou sem sessão");
  } finally {
    await nav.close();
  }
});

// ------------------------------------------------------------------------------------------------
t.cenario("link de outra pessoa com alguém já logado: a tela avisa e nada troca sem o clique", async () => {
  const a = await novaConta("Ana Logada");
  const b = await novaConta("Bia do Link");
  const link = await linkMagico(b.email);
  const nav = await abrirNavegador();
  try {
    const ctx = await contextoLogado(nav, a);
    const p = await ctx.newPage();
    const cookieAntes = (await ctx.cookies()).find((c) => c.name === sim.NOME_COOKIE)?.value;
    await p.goto(link);
    await p.waitForURL(/\/login\/confirmar/, { timeout: 15_000 });
    const texto = await p.locator("main").innerText();
    conferir(texto.includes(mascarar(a.email)), `a tela mostra quem está conectado (${mascarar(a.email)})`);
    conferir(/Continuar vai sair dessa conta/.test(texto), "e avisa que continuar troca de conta");
    const cookieDepois = (await ctx.cookies()).find((c) => c.name === sim.NOME_COOKIE)?.value;
    conferir(cookieAntes === cookieDepois, "abrir o link (GET) não mexeu na sessão");
    const p3 = await ctx.newPage();
    await p3.goto(`${URL_APP}/app/settings`);
    conferir((await p3.content()).includes(a.email), "antes do clique, /app/settings ainda é da conta A");
    await p.getByText(/Não fui eu, cancelar/).click();
    await p.waitForURL((u) => u.pathname.startsWith("/app"), { timeout: 15_000 });
    await p3.reload();
    conferir((await p3.content()).includes(a.email), '"Não fui eu, cancelar" mantém a conta A');
    // O link não foi gasto: B ainda consegue entrar com ele (o clique consciente troca de conta).
    await p.goto(link);
    await p.waitForURL(/\/login\/confirmar/);
    await p.locator('form[action="/auth/callback"] button[type="submit"]').click();
    await p.waitForURL((u) => u.pathname.startsWith("/app"), { timeout: 15_000 });
    await p3.reload();
    conferir((await p3.content()).includes(b.email), "só depois do clique em Entrar a sessão passa a ser a da conta do link");
  } finally {
    await nav.close();
  }
});

// ------------------------------------------------------------------------------------------------
t.cenario("POST de confirmar vindo de outro site é recusado (e não gasta o link)", async () => {
  const c = await novaConta("Caio Alvo");
  const token = tokenDoLink(await linkMagico(c.email));
  const casos = [
    ["Origin de outro site + Sec-Fetch-Site cross-site", { Origin: "https://site-malicioso.exemplo", "Sec-Fetch-Site": "cross-site" }],
    ["Origin do próprio site mas Sec-Fetch-Site cross-site", { Origin: URL_APP, "Sec-Fetch-Site": "cross-site" }],
    ["Origin null sem Sec-Fetch-Site", { Origin: "null" }],
    ["sem Origin e sem Sec-Fetch-Site", {}],
    ["Sec-Fetch-Site same-site (subdomínio)", { "Sec-Fetch-Site": "same-site" }],
  ];
  for (const [nome, cab] of casos) {
    const r = await postarConfirmar(token, cab);
    const loc = r.headers.get("location") ?? "";
    conferir(r.status === 303 && /\/login\?error=invalid/.test(loc) && !temSessao(r), `${nome} → ${r.status} ${loc.replace(URL_APP, "")}, sem cookie de sessão`);
  }
  // Pelo Chrome de verdade: página em http://127.0.0.1:<porta> que envia o formulário sozinha.
  const d = await novaConta("Duda Alvo");
  const tokenD = tokenDoLink(await linkMagico(d.email));
  const site = await outroSite(`<!doctype html><form id="f" method="post" action="${URL_APP}/auth/callback">
    <input name="token_hash" value="${tokenD}"><input name="type" value="email"><input name="next" value="/app"></form>
    <script>document.getElementById('f').submit()</script>`);
  const nav = await abrirNavegador();
  try {
    const ctx = await contextoLogado(nav, null);
    const p = await ctx.newPage();
    let site_ = null;
    p.on("request", async (r) => {
      if (r.method() === "POST" && r.url().endsWith("/auth/callback")) site_ = (await r.allHeaders())["sec-fetch-site"] ?? "(sem)";
    });
    await p.goto(site.url);
    await p.waitForURL((u) => u.host === "localhost:3200", { timeout: 15_000 });
    await p.waitForLoadState("domcontentloaded");
    conferir(/\/login\?error=invalid/.test(p.url()) && site_ === "cross-site", `formulário de outro site no Chrome (Sec-Fetch-Site: ${site_}) → ${p.url().replace(URL_APP, "")}`);
    conferir(!(await ctx.cookies()).some((c) => c.name === sim.NOME_COOKIE), "o navegador não ganhou sessão");
  } finally {
    await nav.close();
    await site.fechar();
  }
  // Os dois links continuam valendo para o dono (as recusas não gastaram nada).
  for (const [quem, tk] of [["C", token], ["D", tokenD]]) {
    const r = await postarConfirmar(tk, { Origin: "null", "Sec-Fetch-Site": "same-origin" });
    conferir(r.status === 303 && (r.headers.get("location") ?? "").endsWith("/app") && temSessao(r), `link de ${quem} ainda entra pelo próprio site (Origin null + same-origin) → ${r.headers.get("location")?.replace(URL_APP, "")}`);
  }
});

// ------------------------------------------------------------------------------------------------
t.cenario("sair limpa o rascunho do editor e os dados de compra do navegador", async () => {
  const u = await novaConta("Sara Sai");
  const nav = await abrirNavegador();
  try {
    const ctx = await contextoLogado(nav, u);
    const p = await ctx.newPage();
    await p.goto(`${URL_APP}/app/settings`);
    await p.evaluate(() => {
      localStorage.setItem("aura_editor_rascunho", JSON.stringify({ titulo: "rascunho secreto" }));
      localStorage.setItem("aura_compra", JSON.stringify({ nome: "Sara", email: "sara@exemplo.com" }));
      localStorage.setItem("aura-tema", "light");
    });
    await p.locator("main").getByRole("button", { name: /^\s*Sair\s*$/ }).click();
    await p.waitForURL((x) => x.pathname === "/", { timeout: 15_000 });
    const sobra = await p.evaluate(() => ({ r: localStorage.getItem("aura_editor_rascunho"), c: localStorage.getItem("aura_compra"), t: localStorage.getItem("aura-tema") }));
    conferir(sobra.r === null && sobra.c === null, `aura_editor_rascunho e aura_compra apagados (${JSON.stringify(sobra)})`);
    conferir(sobra.t === "light", "preferência do aparelho (tema) continua");
    const sessao = (await ctx.cookies()).filter((c) => c.name.startsWith(sim.NOME_COOKIE) && c.value);
    conferir(sessao.length === 0, "cookie de sessão apagado");
    await p.goto(`${URL_APP}/app/settings`);
    conferir(new URL(p.url()).pathname === "/login", `depois de sair, /app/settings manda para ${new URL(p.url()).pathname}`);
  } finally {
    await nav.close();
  }
});

// ------------------------------------------------------------------------------------------------
t.cenario("exportar dados: tudo da conta, sem custo interno nem colunas internas", async () => {
  const u = await novaConta("Eva Exporta");
  const outro = await novaConta("Outro Qualquer");
  const r1 = await chat(u, { prompt: "Qual a capital do Brasil?" });
  conferir(r1.status === 200, "uma conversa para ter o que exportar");
  await chat(outro, { prompt: "Mensagem da outra conta, não pode aparecer" });
  await sim.sql(
    `insert into studio_videos (user_id, modelo, endpoint, pedido, prompt_final, duracao, formato, creditos, status, request_id, status_url, response_url, custo_usd)
     values ($1, 'hailuo', 'fal-ai/segredo-endpoint', 'vídeo da Eva', 'PROMPT-INTERNO-SECRETO', 6, '9:16', 3, 'pronto', 'req-interno-' || gen_random_uuid(), 'https://fila/status', 'https://fila/resp', 0.4321)`,
    [u.id],
  );
  const pix = await checkoutPix(u, { plano: "pro", ciclo: "mensal" });
  conferir(pix.aviso?.status === 200, "um pagamento aprovado (pagamentos_mp)");
  const r = await pedir(u, "/api/account/export");
  const corpo = await r.text();
  const j = JSON.parse(corpo);
  conferir(r.status === 200 && /attachment; filename="aura-export-/.test(r.headers.get("content-disposition") ?? ""), `GET /api/account/export → ${r.status}, ${r.headers.get("content-disposition")}`);
  conferir(j.user.id === u.id && j.messages.length === 2 && j.studio_videos.length === 1 && j.pagamentos_mp.length === 1, `traz as mensagens (${j.messages.length}), o vídeo e o pagamento da conta`);
  for (const proibido of ["custo_usd", "prompt_final", "status_url", "response_url", "request_id", "PROMPT-INTERNO-SECRETO", "fal-ai/segredo-endpoint", "0.4321", "payer_id", "premiou_indicacao"])
    conferir(!corpo.includes(proibido), `não contém "${proibido}"`);
  conferir(!corpo.includes(outro.id) && !corpo.includes("outra conta, não pode"), "nada de outra conta");
  const anon = await pedir(null, "/api/account/export");
  conferir(anon.status === 401, `sem sessão → ${anon.status}`);
});

// ------------------------------------------------------------------------------------------------
t.cenario("excluir conta: cancela a assinatura no cartão, apaga os arquivos de todas as pastas e o usuário", async () => {
  const u = await novaConta("Gil Apaga");
  const vizinho = await novaConta("Vizinho Fica");
  const c = await checkoutCartao(u, { plano: "pro", ciclo: "mensal" });
  conferir(c.status === 200 && c.id, `assinatura no cartão criada no MP falso (${c.id})`);
  const aut = await sim.mudarAssinatura(c.id, "autorizar");
  conferir(aut.aviso.status === 200, "autorizada (aviso 200)");
  const pendente = await checkoutCartao(u, { produto: "studio", plano: "studio-start", ciclo: "mensal" });
  conferir(pendente.id, `uma segunda assinatura (Studio) ainda pendente: ${pendente.id}`);
  for (const pasta of ["fotos/a.png", "videos/b.mp4", "editor/c.mp4", "exportados/d.mp4", "marcas/e.png", "logo.png", "projetos/x/y/z.png"])
    await guardar(`${u.id}/${pasta}`, pasta.endsWith(".mp4") ? "video/mp4" : "image/png");
  await guardar(`${vizinho.id}/fotos/fica.png`);
  conferir((await arquivosDa(u.id)).length === 7, "7 arquivos da conta em 6 pastas diferentes (inclusive aninhadas)");
  const r = await pedir(u, "/api/account/delete", { metodo: "POST" });
  const j = await json(r);
  conferir(r.status === 200 && j.ok, `POST /api/account/delete → ${r.status} ${JSON.stringify(j)}`);
  const assinaturas = await sim.controle("/mp/assinaturas");
  for (const id of [c.id, pendente.id]) {
    const a = assinaturas.find((x) => x.id === id);
    conferir(a?.status === "cancelled", `assinatura ${id.slice(0, 8)}… no MP falso: ${a?.status}`);
  }
  conferir((await arquivosDa(u.id)).length === 0, "storage.objects sem nenhum arquivo da conta");
  conferir(!fs.existsSync(path.join(PASTA_STORAGE, "studio", u.id)) || fs.readdirSync(path.join(PASTA_STORAGE, "studio", u.id), { recursive: true }).every((f) => fs.statSync(path.join(PASTA_STORAGE, "studio", u.id, f)).isDirectory()), "nenhum arquivo no disco");
  conferir((await arquivosDa(vizinho.id)).length === 1, "o arquivo da outra conta continua");
  const usuario = await linha("select id from auth.users where id = $1", [u.id]);
  const sub = await linha("select user_id from subscriptions where user_id = $1", [u.id]);
  conferir(!usuario && !sub, "auth.users e subscriptions sem a conta (cascata)");
  const reg = await linha("select count(*)::int n from registros_acesso where user_id = $1", [u.id]);
  nota(`registros_acesso da conta apagada ficam (Marco Civil): ${reg.n}`);
  const depois = await pedir(u, "/app/settings");
  conferir(depois.status === 307, `a sessão antiga não abre mais o app (${depois.status})`);
});

// ------------------------------------------------------------------------------------------------
t.cenario("excluir conta com o Mercado Pago fora do ar: a conta NÃO é apagada", async () => {
  const u = await novaConta("Hugo Fica");
  const c = await checkoutCartao(u, { plano: "pro", ciclo: "mensal" });
  await sim.mudarAssinatura(c.id, "autorizar");
  await guardar(`${u.id}/videos/fica.mp4`, "video/mp4");
  await sim.falhasMp({ "PUT /preapproval": 500 });
  const r = await pedir(u, "/api/account/delete", { metodo: "POST" });
  const j = await json(r);
  conferir(r.status === 502 && /não foi apagada/.test(j.erro ?? ""), `com o cancelamento falhando → ${r.status}: ${j.erro}`);
  await sim.falhasMp({});
  conferir(!!(await linha("select id from auth.users where id = $1", [u.id])), "o usuário continua");
  conferir((await arquivosDa(u.id)).length === 1, "os arquivos continuam");
  const a = (await sim.controle("/mp/assinaturas")).find((x) => x.id === c.id);
  conferir(a.status === "authorized", `a assinatura segue ${a.status} no MP (a pessoa pode tentar de novo)`);
  const sub = await linha("select plan from subscriptions where user_id = $1", [u.id]);
  conferir(sub.plan === "pro", "e o plano segue Pro");
  const fora = await pedir(u, "/api/account/delete", { metodo: "POST", cabecalhos: { Origin: "https://site-malicioso.exemplo" }, origem: false });
  conferir(fora.status === 403, `pedido de exclusão vindo de outro site → ${fora.status}`);
});

await t.rodar();
