/**
 * Área 8: páginas no navegador (Chrome headless). Todas as páginas públicas (sitemap + login) e as do app, numa conta
 * grátis e numa Pro, nos temas claro e escuro e em português e inglês: sem erro de JavaScript, sem erro no console,
 * sem "undefined"/"NaN" na tela, com o tema e o idioma certos. Foto só das telas com problema (AURA_SIM_FOTOS).
 */
import fs from "node:fs";
import path from "node:path";
import { area, conferir, nota, sim, novaConta, chat, linha, definirPlano, abrirNavegador, contextoLogado, PASTA_FOTOS } from "./base.mjs";

const t = area("paginas");
const COMBOS = [
  { tema: "dark", idioma: "pt" },
  { tema: "light", idioma: "pt" },
  { tema: "dark", idioma: "en" },
  { tema: "light", idioma: "en" },
];
const PARALELO = 4;
/** Ruído de console que não é erro do app (o Chrome headless e os recursos de terceiros que a simulação não tem). */
const IGNORAR = [
  /favicon/i,
  /Download the React DevTools/i,
  // Artefato da simulação em http: o app manda HSTS e "upgrade-insecure-requests" (certo no ar, em https), e o Chrome
  // sobe para https o redirecionamento do prefetch de /login (307 → /app) de quem está logado. Em https não acontece.
  /net::ERR_SSL_PROTOCOL_ERROR/,
  /Failed to fetch RSC payload for http:\/\/localhost:\d+\/login/,
];
/** Erros esperados por página: o painel de custos responde 403 para quem não está em STUDIO_ADMINS (a tela avisa). */
const ESPERADOS = { "/app/studio/painel": [/status of 403/], "/app/afiliados/painel": [/status of 403/] };

async function paginasPublicas() {
  const xml = await (await fetch(`${sim.URL_APP}/sitemap.xml`)).text();
  const locs = [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => new URL(m[1]).pathname);
  return [...new Set([...locs, "/login", "/convite/token-que-nao-existe-0000000000"])];
}

/** Abre uma página e junta os problemas. Devolve { caminho, combo, problemas[] }. */
async function visitar(ctx, caminho, combo, rotulo) {
  const p = await ctx.newPage();
  const problemas = [];
  p.on("pageerror", (e) => problemas.push(`JS: ${e.message.slice(0, 160)}`));
  p.on("console", (m) => {
    if (m.type() !== "error") return;
    const txt = m.text();
    if (IGNORAR.some((r) => r.test(txt)) || (ESPERADOS[caminho] ?? []).some((r) => r.test(txt))) return;
    problemas.push(`console: ${txt.slice(0, 160)}`);
  });
  try {
    const r = await p.goto(`${sim.URL_APP}${caminho}`, { waitUntil: "load", timeout: 45_000 });
    await p.waitForTimeout(1200);
    const status = r?.status() ?? 0;
    const esperado404 = caminho.startsWith("/convite/");
    if (status >= 400 && !esperado404) problemas.push(`HTTP ${status}`);
    const info = await p.evaluate(() => ({
      classe: document.documentElement.className,
      lang: document.documentElement.lang,
      texto: document.body?.innerText ?? "",
      url: location.pathname,
    }));
    if (!info.classe.split(/\s+/).includes(combo.tema)) problemas.push(`tema: <html class="${info.classe}"> (esperado ${combo.tema})`);
    const ruim = /\bundefined\b|\bNaN\b|\[object Object\]/.exec(info.texto);
    if (ruim) problemas.push(`texto na tela: "${info.texto.slice(Math.max(0, ruim.index - 40), ruim.index + 30).replace(/\s+/g, " ")}"`);
    if (!info.texto.trim()) problemas.push("tela vazia");
    // Idioma: páginas do app e as sem /en seguem o cookie aura-idioma; /en/* é sempre inglês.
    const ingles = caminho.startsWith("/en") || (combo.idioma === "en" && !/^\/(precos|como-funciona|comparar|para|termos|privacidade|studio$|code$|empresas$|afiliados$|$)/.test(caminho.replace(/^\/$/, "/")));
    if (ingles && /\b(Entrar|Configurações|Sair da conta)\b/.test(info.texto) && !/\b(Sign in|Settings|Log in|Pricing)\b/.test(info.texto)) problemas.push("idioma: esperado inglês, veio português");
    if (problemas.length) {
      fs.mkdirSync(PASTA_FOTOS, { recursive: true });
      const nome = `${rotulo}-${combo.tema}-${combo.idioma}${caminho.replace(/[^\w]+/g, "_")}.png`;
      await p.screenshot({ path: path.join(PASTA_FOTOS, nome), fullPage: false }).catch(() => {});
      problemas.push(`foto: ${nome}`);
    }
    return { caminho, combo, problemas, destino: info.url };
  } catch (err) {
    return { caminho, combo, problemas: [`falhou ao abrir: ${String(err.message).slice(0, 120)}`] };
  } finally {
    await p.close();
  }
}

async function rodada(nav, u, caminhos, rotulo, combos = COMBOS) {
  const resultados = [];
  for (const combo of combos) {
    const ctx = await contextoLogado(nav, u, combo);
    const fila = [...caminhos];
    await Promise.all(
      Array.from({ length: PARALELO }, async () => {
        while (fila.length) {
          const c = fila.shift();
          resultados.push(await visitar(ctx, c, combo, rotulo));
        }
      }),
    );
    await ctx.close();
  }
  return resultados;
}

function relatar(resultados, rotulo) {
  const ruins = resultados.filter((r) => r.problemas.length);
  for (const r of ruins) nota(`${rotulo} ${r.caminho} [${r.combo.tema}/${r.combo.idioma}]: ${r.problemas.join(" | ")}`);
  conferir(ruins.length === 0, `${rotulo}: ${resultados.length} aberturas (${new Set(resultados.map((r) => r.caminho)).size} páginas × ${COMBOS.length} combinações), ${ruins.length} com problema`);
}

// ------------------------------------------------------------------------------------------------
t.cenario("páginas públicas (sitemap e login), sem conta", async () => {
  const caminhos = await paginasPublicas();
  const nav = await abrirNavegador();
  try {
    relatar(await rodada(nav, null, caminhos, "publica"), "públicas");
  } finally {
    await nav.close();
  }
}, { tempo: 600_000 });

const PAGINAS_APP = ["/app", "/app/afiliados", "/app/afiliados/painel", "/app/code", "/app/compare", "/app/creative", "/app/equipe", "/app/models", "/app/projects", "/app/settings", "/app/studio", "/app/studio/editor", "/app/studio/painel", "/app/upgrade"];

for (const plano of ["free", "pro"]) {
  t.cenario(`páginas do app numa conta ${plano === "free" ? "grátis" : "Pro"}`, async () => {
    const u = await novaConta(plano === "free" ? "Página Grátis" : "Página Pro");
    if (plano === "pro") await definirPlano(u.id, "pro");
    await chat(u, { prompt: "Diga oi agora" });
    const c = await linha("select id from chats where user_id = $1", [u.id]);
    const nav = await abrirNavegador();
    try {
      // As páginas públicas em português gravam aura-idioma=pt (lib/app-idioma.ts): ficam numa rodada à parte, com contexto novo.
      const res = [...(await rodada(nav, u, [...PAGINAS_APP, `/app/c/${c.id}`, "/login"], plano)), ...(await rodada(nav, u, ["/precos", "/en/pricing", "/studio"], plano))];
      const login = res.filter((r) => r.caminho === "/app" && r.destino && r.destino !== "/app");
      conferir(!login.length, `logado, /app não manda para o login (${login.map((r) => r.destino).join(", ") || "ok"})`);
      relatar(res, plano === "free" ? "grátis" : "Pro");
    } finally {
      await nav.close();
    }
  }, { tempo: 600_000 });
}

await t.rodar();
