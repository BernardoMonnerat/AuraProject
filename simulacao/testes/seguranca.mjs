/**
 * Área: segurança da conta. Código do e-mail, verificação em duas etapas (em todas as rotas e direto no banco),
 * códigos de recuperação e confirmação de identidade antes de ações sensíveis.
 */
import { area, conferir, sim, novaConta, pedir, json, linha, abrirNavegador, PASTA_FOTOS } from "./base.mjs";
import fs from "node:fs";
import { codigoTotp } from "../totp.mjs";

const t = area("seguranca");
const { URL_SUPABASE, CHAVE_ANON } = sim;

async function auth(caminho, jwt, corpo, metodo = "POST") {
  const r = await fetch(`${URL_SUPABASE}/auth/v1${caminho}`, { method: metodo, headers: { apikey: CHAVE_ANON, Authorization: `Bearer ${jwt}`, "Content-Type": "application/json" }, body: corpo ? JSON.stringify(corpo) : undefined });
  return { status: r.status, j: await r.json().catch(() => ({})) };
}
const comSessao = (u, sessao) => ({ ...u, sessao, jwt: sessao.access_token, cookie: sim.cabecalhoCookie(sim.cookiesDaSessao(sessao)) });
async function passarPeloApp(u, fator) {
  const d = await auth(`/factors/${fator.id}/challenge`, u.jwt, {});
  const v = await auth(`/factors/${fator.id}/verify`, u.jwt, { challenge_id: d.j.id, code: codigoTotp(fator.segredo) });
  if (v.status !== 200) throw new Error(`verify: ${v.status} ${v.j.msg}`);
  return comSessao(u, v.j);
}
/** Conta com a verificação ligada: { completa (aal2), soEmail (aal1, entrou depois), fator }. */
async function contaCom2fa(nome) {
  const u = await novaConta(nome);
  const f = await auth("/factors", u.jwt, { factor_type: "totp", friendly_name: "t", issuer: "Aura" });
  const fator = { id: f.j.id, segredo: f.j.totp.secret };
  const completa = await passarPeloApp(u, fator);
  const soEmail = comSessao(u, await sim.entrar(u.email, u.senha));
  return { completa, soEmail, fator };
}
const postar = (u, caminho, corpo, extra = {}) => pedir(u, caminho, { json: corpo, cabecalhos: { "sec-fetch-site": "same-origin", ...extra } });

t.cenario("entrar com o código do e-mail: certo entra uma vez; errado, de outro site e em excesso são recusados", async () => {
  const email = `codigo-${Date.now()}@simulacao.local`;
  const pedirCodigo = () => fetch(`${URL_SUPABASE}/auth/v1/otp`, { method: "POST", headers: { apikey: CHAVE_ANON, "Content-Type": "application/json" }, body: JSON.stringify({ email, create_user: true }) });
  await pedirCodigo();
  const { otp } = await sim.ultimoEmail(email);
  const errado = await postar(null, "/auth/codigo", { email, codigo: otp === "000000" ? "111111" : "000000" });
  conferir(errado.status === 400 && !errado.headers.get("set-cookie")?.includes("auth-token"), `código errado → ${errado.status}, sem sessão`);
  const fora = await postar(null, "/auth/codigo", { email, codigo: otp }, { "sec-fetch-site": "cross-site" });
  conferir(fora.status === 403, `pedido de outro site → ${fora.status}`);
  const certo = await postar(null, "/auth/codigo", { email, codigo: otp, next: "/\t/outro-site.com" });
  const jc = await json(certo);
  conferir(certo.status === 200 && jc.destino === "/app" && certo.headers.get("set-cookie").includes("auth-token"), `código certo → ${certo.status}, destino ${jc.destino} (endereço malicioso ignorado)`);
  const u = await linha("select id from auth.users where email = $1", [email]);
  conferir((await linha("select count(*)::int n from registros_acesso where user_id = $1", [u.id])).n === 1, "entrada registrada");
  conferir((await postar(null, "/auth/codigo", { email, codigo: otp })).status === 400, "o mesmo código não vale de novo");
  let ultimo = 0;
  for (let i = 0; i < 9; i++) ultimo = (await postar(null, "/auth/codigo", { email, codigo: "123123" })).status;
  conferir(ultimo === 429, `muitas tentativas no mesmo e-mail (cada uma de um IP) → ${ultimo}`);
});

t.cenario("verificação ligada: sessão só com e-mail não abre nenhuma tela nem rota da conta", async () => {
  const { completa, soEmail } = await contaCom2fa("Vera Verifica");
  for (const c of ["/app", "/app/settings", "/app/studio"]) {
    const r = await pedir(soEmail, c);
    conferir(r.status === 307 && r.headers.get("location")?.includes("/login/verificar?next="), `${c} → pede o código`);
  }
  for (const c of ["/api/account/export", "/api/seguranca/acessos", "/api/equipe"]) conferir((await pedir(soEmail, c)).status === 401, `${c} → 401`);
  conferir((await json(await pedir(soEmail, "/api/studio"))).logado === false, "/api/studio trata como não conectado");
  conferir((await postar(soEmail, "/api/seguranca/codigos", {})).status === 401, "não gera códigos de recuperação");
  conferir((await postar(soEmail, "/api/account/delete", {})).status === 401, "não apaga a conta");
  conferir((await pedir(soEmail, "/login/verificar?next=/app/settings")).status === 200, "a tela do código abre");
  conferir((await pedir(completa, "/app/settings")).status === 200, "com o código, a mesma tela abre");
});

t.cenario("verificação ligada: o banco também recusa a sessão sem o código", async () => {
  const { completa, soEmail, fator } = await contaCom2fa("Bento Banco");
  for (const tabela of ["profiles", "subscriptions"]) {
    conferir((await sim.rest(`/${tabela}?select=*`, { jwt: completa.jwt })).dados?.length === 1, `${tabela}: com o código lê a própria linha`);
    conferir((await sim.rest(`/${tabela}?select=*`, { jwt: soEmail.jwt })).dados?.length === 0, `${tabela}: sem o código não lê nada`);
  }
  const chat = await sim.rest("/chats", { jwt: soEmail.jwt, json: { user_id: soEmail.id, title: "x" } });
  conferir(chat.status === 403 || chat.status === 401, `gravar conversa sem o código → ${chat.status}`);
  conferir((await auth(`/factors/${fator.id}`, soEmail.jwt, null, "DELETE")).status === 403, "não desliga a verificação sem o código");
  const semNada = await novaConta("Sem Verificação");
  conferir((await sim.rest("/profiles?select=*", { jwt: semNada.jwt })).dados?.length === 1, "quem não ligou continua normal");
  for (const f of ["usar_codigo_recuperacao", "aplicar_pagamento", "enfileirar_pagamento", "estornar_pagamento", "entregar_recarga", "trocar_codigos_recuperacao"]) {
    const corpo = { usar_codigo_recuperacao: { p_user: semNada.id, p_resumo: "x" }, aplicar_pagamento: { p: { user: semNada.id, chat: { plan: "pro" } } }, enfileirar_pagamento: { p_tipo: "payment", p_ref: "1" }, estornar_pagamento: { p_user: semNada.id, p_payment: "1", p_status: "refunded", p_produto: "plano", p_payer: "1" }, entregar_recarga: { p_user: semNada.id, p_onde: "chat", p_marcada: "2026-01-01", p_creditos: 9, p_ref: "x", p_expira: "2027-01-01" }, trocar_codigos_recuperacao: { p_user: semNada.id, p_resumos: [] } }[f];
    conferir((await sim.rest(`/rpc/${f}`, { jwt: semNada.jwt, json: corpo })).status === 403, `o navegador não chama ${f}`);
  }
  conferir((await sim.rest("/fila_pagamentos?select=*", { jwt: semNada.jwt })).status === 403 && (await sim.rest("/codigos_recuperacao?select=*", { jwt: semNada.jwt })).status === 403, "nem lê a fila ou os códigos");
});

t.cenario("códigos de recuperação: um uso só, desliga a verificação e a pessoa volta a entrar", async () => {
  const { completa, soEmail } = await contaCom2fa("Rute Recupera");
  const g = await json(await postar(completa, "/api/seguranca/codigos", {}));
  conferir(g.codigos?.length === 8 && new Set(g.codigos).size === 8 && g.codigos.every((c) => /^[a-z0-9]{4}(-[a-z0-9]{4}){3}$/.test(c)), `8 códigos diferentes (ex.: formato ${g.codigos?.[0].replace(/[a-z0-9]/g, "x")})`);
  conferir(!(await sim.sql("select resumo from codigos_recuperacao where user_id = $1", [completa.id])).some((x) => g.codigos.some((c) => x.resumo.includes(c.replaceAll("-", "")))), "no banco só o resumo");
  conferir((await postar(soEmail, "/api/seguranca/recuperar", { codigo: "aaaa-aaaa-aaaa-aaaa" })).status === 400, "código inventado → 400");
  const outra = await contaCom2fa("Outra Conta");
  conferir((await postar(outra.soEmail, "/api/seguranca/recuperar", { codigo: g.codigos[0] })).status === 400, "código de outra conta → 400");
  const certo = await postar(soEmail, "/api/seguranca/recuperar", { codigo: g.codigos[0].toUpperCase().replaceAll("-", " ") });
  conferir(certo.status === 200, `código certo (maiúsculo e com espaços) → ${certo.status}`);
  conferir((await pedir(soEmail, "/app/settings")).status === 200, "a conta abre de novo");
  conferir((await linha("select count(*)::int n from auth.mfa_factors where user_id = $1", [soEmail.id])).n === 0, "verificação desligada, pronta para o aparelho novo");
});

t.cenario("apagar conta e baixar dados pedem identidade recente", async () => {
  const u = await novaConta("Ivo Identidade");
  conferir((await pedir(u, "/api/account/export")).status === 200, "login de agora: baixa os dados");
  await sim.sql("update auth.sessions set amr = $2::jsonb where user_id = $1", [u.id, JSON.stringify([{ method: "password", timestamp: Math.floor(Date.now() / 1000) - 3600 }])]);
  const nova = await fetch(`${URL_SUPABASE}/auth/v1/token?grant_type=refresh_token`, { method: "POST", headers: { apikey: CHAVE_ANON, "Content-Type": "application/json" }, body: JSON.stringify({ refresh_token: u.sessao.refresh_token }) }).then((r) => r.json());
  const velha = comSessao(u, nova);
  const ex = await pedir(velha, "/api/account/export");
  const del = await postar(velha, "/api/account/delete", {});
  conferir(ex.status === 403 && (await json(ex)).codigo === "confirmar_identidade", `login de 1 hora atrás (sessão renovada agora): baixar → ${ex.status}`);
  conferir(del.status === 403 && !!(await linha("select 1 ok from auth.users where id = $1", [u.id])), `apagar → ${del.status}, conta intacta`);
  const { completa, soEmail, fator } = await contaCom2fa("Ana App");
  await sim.sql("update auth.sessions set amr = $2::jsonb where user_id = $1 and aal = 'aal2'", [completa.id, JSON.stringify([{ method: "otp", timestamp: Math.floor(Date.now() / 1000) }, { method: "totp", timestamp: Math.floor(Date.now() / 1000) - 3600 }])]);
  const r2 = await fetch(`${URL_SUPABASE}/auth/v1/token?grant_type=refresh_token`, { method: "POST", headers: { apikey: CHAVE_ANON, "Content-Type": "application/json" }, body: JSON.stringify({ refresh_token: completa.sessao.refresh_token }) }).then((r) => r.json());
  const antiga = comSessao(completa, r2);
  conferir((await postar(antiga, "/api/account/delete", {})).status === 403, "com a verificação ligada, só o código do app conta como identidade");
  const fresca = await passarPeloApp(antiga, fator);
  conferir((await postar(fresca, "/api/account/delete", {})).status === 200 && !(await linha("select 1 ok from auth.users where id = $1", [completa.id])), "depois do código do app, a conta é apagada");
  void soEmail;
});

t.cenario("no navegador: entra com o código, liga a verificação, sai, entra de novo com o app e confirma antes de apagar", async () => {
  fs.mkdirSync(PASTA_FOTOS, { recursive: true });
  const nav = await abrirNavegador();
  await sim.controleSupabase("/auth/config", { intervaloOtp: 0 }); // sem a espera de 60 s entre e-mails
  try {
    for (const [nome, viewport, colorScheme] of [["celular", { width: 390, height: 844 }, "light"], ["computador", { width: 1280, height: 900 }, "dark"]]) {
      const ctx = await nav.newContext({ viewport, locale: "pt-BR", acceptDownloads: true, extraHTTPHeaders: { "x-forwarded-for": sim.novoIp() } });
      await ctx.addInitScript((tema) => localStorage.setItem("aura-tema", tema), colorScheme);
      const p = await ctx.newPage();
      const erros = [];
      p.on("pageerror", (e) => erros.push(e.message));
      p.on("console", (m) => /Content Security Policy/i.test(m.text()) && erros.push(m.text()));
      const foto = (n) => p.screenshot({ path: `${PASTA_FOTOS}/seg-${nome}-${n}.png`, fullPage: true });
      const email = `nav-${nome}-${Date.now()}@simulacao.local`;
      const entrar = async () => {
        await p.goto(`${sim.URL_APP}/login?next=/app/settings`);
        await p.locator('input[type="email"]').fill(email);
        await p.locator('form button[type="submit"]').first().click();
        await p.getByLabel("Código do e-mail").waitFor();
      };
      const otp = async (antes) => (await sim.esperarAte(async () => { const e = await sim.ultimoEmail(email).catch(() => null); return e?.otp && e.otp !== antes ? e : null; })).otp;
      await entrar();
      await foto("1-codigo-email");
      const c1 = await otp();
      await p.getByLabel("Código do e-mail").fill(c1);
      await p.waitForURL(/\/app\/settings/);
      const secao = p.locator("#seguranca");
      await secao.getByRole("button", { name: "Ligar verificação" }).click();
      const chave = (await secao.locator("p.select-all").innerText()).replace(/\s/g, "");
      await foto("2-ligar");
      await secao.getByLabel("Código do aplicativo").fill(codigoTotp(chave));
      await secao.getByText("Guarde seus códigos de recuperação").waitFor();
      await foto("3-recuperacao");
      const guardado = await secao.locator("ul.font-mono li").first().innerText();
      await secao.getByRole("button", { name: "Já guardei" }).click();
      conferir((await secao.innerText()).includes("Restam 8 códigos"), `${nome}: código do e-mail entrou sozinho, verificação ligada, 8 códigos`);
      await foto("4-ligada");
      const larguras = await p.evaluate(() => [document.documentElement.scrollWidth, window.innerWidth]);
      conferir(larguras[0] <= larguras[1], `${nome}: nada passa da largura da tela`);
      await ctx.clearCookies();
      await entrar();
      await p.getByLabel("Código do e-mail").fill(await otp(c1));
      await p.waitForURL(/\/login\/verificar/);
      await foto("5-app");
      const l2 = await p.evaluate(() => [document.documentElement.scrollWidth, window.innerWidth, screen.width]);
      conferir(l2[0] <= viewport.width && l2[1] <= viewport.width, `${nome}: a tela do código cabe na largura (${l2[0]} de ${viewport.width})`);
      await p.goto(`${sim.URL_APP}/app`);
      conferir(p.url().includes("/login/verificar"), `${nome}: tentar pular para /app volta ao código`);
      if (nome === "celular") {
        await p.getByRole("button", { name: "Estou sem o celular" }).click();
        await p.getByLabel("Código de recuperação").fill(guardado);
        await foto("6-recuperar");
        await p.getByRole("button", { name: "Continuar" }).click();
        await p.waitForURL(/\/app\/settings/);
        conferir(await secao.getByRole("button", { name: "Ligar verificação" }).isVisible(), "sem o celular: o código de recuperação abriu a conta");
      } else {
        await p.getByLabel("Código do aplicativo").fill("000000");
        await p.getByText("Código errado ou vencido").waitFor();
        await p.getByLabel("Código do aplicativo").fill(codigoTotp(chave));
        await p.waitForURL((u) => u.pathname.startsWith("/app"));
        conferir(true, "código errado avisa; o certo entra");
        const u = await linha("select id from auth.users where email = $1", [email]);
        await p.goto(`${sim.URL_APP}/app/settings`);
        await secao.getByRole("button", { name: "Desligar" }).click();
        await p.getByRole("dialog").waitFor();
        await foto("7-confirmar");
        await p.getByRole("dialog").getByLabel("Código do aplicativo").fill(codigoTotp(chave));
        await secao.getByText("Desligada").waitFor();
        conferir((await linha("select count(*)::int n from auth.mfa_factors where user_id = $1", [u.id])).n === 0, "desligar pede o código do app e desliga");
      }
      conferir(!erros.length, `${nome}: sem erros na tela${erros.length ? `: ${erros[0].slice(0, 160)}` : ""}`);
      await ctx.close();
    }
  } finally {
    await sim.controleSupabase("/auth/config", { intervaloOtp: 60 });
    await nav.close();
  }
});

await t.rodar();
