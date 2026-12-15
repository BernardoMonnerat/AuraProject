/**
 * Sobe a simulação inteira e fica rodando (Ctrl+C para tudo; ou, de outro terminal, node simulacao/descer.mjs):
 *   1. Postgres próprio (simulacao/.dados/pg, porta 55433) — cria o cluster e o banco na primeira vez;
 *   2. PostgREST v12 (porta 54322) — baixa o binário oficial na primeira vez;
 *   3. Supabase falso (porta 54321) e serviços externos falsos (porta 54400);
 *   4. escreve simulacao/.env.simulacao com tudo o que o app precisa.
 *
 *   node simulacao/subir.mjs            usa o banco que já existe
 *   node simulacao/subir.mjs --zerar    recria o banco e apaga o armazenamento antes de subir
 */
import { spawn, spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import fs from "node:fs";
import net from "node:net";
import path from "node:path";
import {
  ADMIN_STUDIO, ARQUIVO_ENV, ARQUIVO_PIDS, BANCO, CHAVE_ANON, CHAVE_SERVICO, HOST, PASTA_BIN, PASTA_DADOS, PASTA_LOGS, PASTA_SIM,
  PASTA_STORAGE, PORTAS, POSTGREST_VERSAO, SEGREDOS, URL_APP, URL_POSTGREST, URL_SERVICOS, URL_SUPABASE, VIDEO_5S, esperar, registrar,
} from "./comum.mjs";
import { bancoExiste, garantirCluster, iniciarPg, pararPg, pidPostgres, recriarBanco } from "./banco.mjs";
import { processoVivo } from "./processos.mjs";

const zerar = process.argv.includes("--zerar");
const POSTGREST_EXE = path.join(PASTA_BIN, process.platform === "win32" ? "postgrest.exe" : "postgrest");

function portaLivre(porta) {
  return new Promise((resolve) => {
    const s = net.createServer();
    s.once("error", () => resolve(false));
    s.once("listening", () => s.close(() => resolve(true)));
    s.listen(porta, HOST);
  });
}

/** Baixa o PostgREST oficial (release estável v12) na primeira vez. */
async function garantirPostgrest() {
  if (fs.existsSync(POSTGREST_EXE)) return;
  if (process.platform !== "win32") throw new Error(`coloque o binário do PostgREST ${POSTGREST_VERSAO} em ${POSTGREST_EXE}`);
  const nome = `postgrest-${POSTGREST_VERSAO}-windows-x86-64.zip`;
  const url = `https://github.com/PostgREST/postgrest/releases/download/${POSTGREST_VERSAO}/${nome}`;
  registrar("subir", `baixando ${url}`);
  const r = await fetch(url, { redirect: "follow" });
  if (!r.ok) throw new Error(`download do PostgREST falhou: HTTP ${r.status}`);
  const pasta = path.join(PASTA_BIN, "baixando");
  fs.rmSync(pasta, { recursive: true, force: true });
  fs.mkdirSync(pasta, { recursive: true });
  const zip = path.join(pasta, nome);
  fs.writeFileSync(zip, Buffer.from(await r.arrayBuffer()));
  // O tar do Windows (bsdtar) abre .zip; o tar do Git Bash não.
  const tar = path.join(process.env.SystemRoot ?? "C:/Windows", "System32", "tar.exe");
  const x = spawnSync(tar, ["-xf", zip, "-C", pasta], { encoding: "utf8" });
  if (x.status !== 0) throw new Error(`não consegui extrair ${zip}: ${x.stderr}`);
  fs.renameSync(path.join(pasta, "postgrest.exe"), POSTGREST_EXE);
  fs.rmSync(pasta, { recursive: true, force: true });
}

function escreverConfPostgrest() {
  const conf = path.join(PASTA_DADOS, "postgrest.conf");
  fs.writeFileSync(
    conf,
    [
      `db-uri = "postgres://authenticator@${HOST}:${PORTAS.postgres}/${BANCO}"`,
      `db-schemas = "public"`,
      `db-anon-role = "anon"`,
      `jwt-secret = "${SEGREDOS.jwt}"`,
      `server-host = "${HOST}"`,
      `server-port = ${PORTAS.postgrest}`,
      `db-pool = 10`,
      `log-level = "warn"`,
      "",
    ].join("\n"),
  );
  return conf;
}

const filhos = [];

/** Sobe um processo filho com a saída no console (com prefixo) e no arquivo de log. */
function subirFilho(nome, comando, args) {
  fs.mkdirSync(PASTA_LOGS, { recursive: true });
  const log = fs.createWriteStream(path.join(PASTA_LOGS, `${nome}.log`), { flags: "a" });
  const p = spawn(comando, args, { cwd: PASTA_SIM, stdio: ["ignore", "pipe", "pipe"], windowsHide: true });
  const repassar = (d) => {
    log.write(d);
    for (const linha of String(d).split(/\r?\n/)) if (linha.trim()) process.stdout.write(`${nome.padEnd(9)}| ${linha}\n`);
  };
  p.stdout.on("data", repassar);
  p.stderr.on("data", repassar);
  p.on("exit", (codigo) => {
    if (!encerrando) registrar("subir", `${nome} parou (código ${codigo}). Veja ${path.join(PASTA_LOGS, `${nome}.log`)}`);
  });
  filhos.push({ nome, p });
  return p;
}

async function esperarNoAr(nome, url, segundos = 30) {
  const fim = Date.now() + segundos * 1000;
  while (Date.now() < fim) {
    try {
      const r = await fetch(url, { signal: AbortSignal.timeout(2000) });
      if (r.status < 500) return;
    } catch {
      /* ainda subindo */
    }
    await esperar(300);
  }
  throw new Error(`${nome} não respondeu em ${url}`);
}

function escreverEnv() {
  const linhas = [
    "# Gerado por simulacao/subir.mjs. Valores FALSOS, só para a simulação local (nenhuma chave real).",
    "# Use com: node simulacao/app.mjs build | start   (ou carregue no shell: veja simulacao/README.md)",
    "",
    "# Supabase falso (REST pelo PostgREST de verdade, Auth e Storage imitados)",
    `NEXT_PUBLIC_SUPABASE_URL=${URL_SUPABASE}`,
    `NEXT_PUBLIC_SUPABASE_ANON_KEY=${CHAVE_ANON}`,
    `SUPABASE_SERVICE_ROLE_KEY=${CHAVE_SERVICO}`,
    `NEXT_PUBLIC_SITE_URL=${URL_APP}`,
    "NEXT_PUBLIC_CONTATO_EMAIL=contato@simulacao.local",
    "",
    "# Serviços externos (chaves falsas que as imitações conferem)",
    `OPENROUTER_API_KEY=${SEGREDOS.openrouter}`,
    `MERCADOPAGO_ACCESS_TOKEN=${SEGREDOS.mercadopagoToken}`,
    `MERCADOPAGO_WEBHOOK_SECRET=${SEGREDOS.mercadopagoAviso}`,
    `FAL_KEY=${SEGREDOS.fal}`,
    `WHATSAPP_TOKEN=${SEGREDOS.whatsappToken}`,
    `WHATSAPP_PHONE_NUMBER_ID=${SEGREDOS.whatsappPhoneId}`,
    `WHATSAPP_APP_SECRET=${SEGREDOS.whatsappAppSecret}`,
    `WHATSAPP_VERIFY_TOKEN=${SEGREDOS.whatsappVerify}`,
    `NEXT_PUBLIC_WHATSAPP_NUMERO=${SEGREDOS.whatsappNumero}`,
    `RESEND_API_KEY=${SEGREDOS.resend}`,
    `RESEND_FROM=${SEGREDOS.resendFrom}`,
    `CRON_SECRET=${SEGREDOS.cron}`,
    `STUDIO_ADMINS=${ADMIN_STUDIO}`,
    "DOLAR_REAIS=5.78",
    "# Dólar fixo: sem ele o app consulta a cotação na internet (lib/cambio.ts).",
    "AURA_DOLAR=5.74",
    "AURA_TETO_VISITANTES_USD=1",
    "AURA_TETO_GRATIS_USD=3",
    `AURA_SAL_VISITANTE=${SEGREDOS.salVisitante}`,
    "# Os testes mandam x-forwarded-for (um IP por teste): o app só lê o cabeçalho com isto ligado.",
    "AURA_CONFIAR_PROXY=1",
    "# API administrativa: só o SHA-256 das chaves (id:hash). A chave em claro fica com quem chama (SEGREDOS.adminChave...).",
    `AURA_ADMIN_CHAVES=${[["atual", SEGREDOS.adminChave], ["anterior", SEGREDOS.adminChaveAnterior], ["limite", SEGREDOS.adminChaveLimite]].map(([id, chave]) => `${id}:${createHash("sha256").update(chave).digest("hex")}`).join(",")}`,
    "",
    "# Ganchos da simulação (lib/simulacao.ts): só valem com AURA_SIMULACAO=1 e fora da produção da Vercel",
    "AURA_SIMULACAO=1",
    `AURA_SIM_OPENROUTER_URL=${URL_SERVICOS}/openrouter/api/v1`,
    `AURA_SIM_MERCADOPAGO_URL=${URL_SERVICOS}/mercadopago`,
    `AURA_SIM_FAL_QUEUE_URL=${URL_SERVICOS}/fal/queue`,
    `AURA_SIM_FAL_RUN_URL=${URL_SERVICOS}/fal/run`,
    `AURA_SIM_WHATSAPP_URL=${URL_SERVICOS}/whatsapp/v21.0`,
    `AURA_SIM_RESEND_URL=${URL_SERVICOS}/resend`,
    "",
  ];
  fs.writeFileSync(ARQUIVO_ENV, linhas.join("\n"));
}

let encerrando = false;
/** Só depois das conferências iniciais: um segundo subir.mjs recusado não pode derrubar a simulação que já roda. */
let podeParar = false;
function encerrar(codigo = 0) {
  if (encerrando) return;
  encerrando = true;
  if (!podeParar) process.exit(codigo);
  registrar("subir", "parando a simulação...");
  for (const { p } of filhos) {
    try {
      p.kill();
    } catch {
      /* já parou */
    }
  }
  pararPg();
  fs.rmSync(ARQUIVO_PIDS, { force: true });
  registrar("subir", "tudo parado.");
  process.exit(codigo);
}

async function principal() {
  if (fs.existsSync(ARQUIVO_PIDS)) {
    const antigos = JSON.parse(fs.readFileSync(ARQUIVO_PIDS, "utf8"));
    if (processoVivo(antigos.subir, "node")) throw new Error(`a simulação já está rodando (pid ${antigos.subir}). Pare com: node simulacao/descer.mjs`);
  }
  for (const [nome, porta] of Object.entries({ supabase: PORTAS.supabase, postgrest: PORTAS.postgrest, servicos: PORTAS.servicos })) {
    if (!(await portaLivre(porta))) throw new Error(`a porta ${porta} (${nome}) está ocupada. Rode node simulacao/descer.mjs ou libere a porta.`);
  }
  if (!fs.existsSync(VIDEO_5S)) throw new Error(`falta ${VIDEO_5S}: rode node simulacao/gerar-video.mjs`);
  podeParar = true;

  fs.mkdirSync(PASTA_DADOS, { recursive: true });
  garantirCluster();
  iniciarPg();
  if (zerar || !bancoExiste()) {
    recriarBanco();
    fs.rmSync(PASTA_STORAGE, { recursive: true, force: true });
  }
  fs.mkdirSync(PASTA_STORAGE, { recursive: true });

  await garantirPostgrest();
  const conf = escreverConfPostgrest();
  const pgrst = subirFilho("postgrest", POSTGREST_EXE, [conf]);
  await esperarNoAr("PostgREST", `${URL_POSTGREST}/`);
  const supa = subirFilho("supabase", process.execPath, [path.join(PASTA_SIM, "supabase-falso.mjs")]);
  const serv = subirFilho("servicos", process.execPath, [path.join(PASTA_SIM, "servicos-falsos.mjs")]);
  await esperarNoAr("Supabase falso", `${URL_SUPABASE}/_controle/saude`);
  await esperarNoAr("Serviços falsos", `${URL_SERVICOS}/_controle/saude`);

  escreverEnv();
  fs.writeFileSync(
    ARQUIVO_PIDS,
    JSON.stringify({ subir: process.pid, postgres: pidPostgres(), postgrest: pgrst.pid, supabase: supa.pid, servicos: serv.pid, iniciado: new Date().toISOString() }, null, 2),
  );

  console.log(`
Simulação no ar:
  Postgres         ${HOST}:${PORTAS.postgres} (banco "${BANCO}", usuário postgres, sem senha)
  PostgREST        ${URL_POSTGREST}
  Supabase falso   ${URL_SUPABASE}   (controle: ${URL_SUPABASE}/_controle/emails)
  Serviços falsos  ${URL_SERVICOS}   (controle: ${URL_SERVICOS}/_controle/...)
  Variáveis        ${ARQUIVO_ENV}

App (outro terminal, na raiz do projeto):
  node simulacao/app.mjs build
  node simulacao/app.mjs start        → ${URL_APP}

Parar: Ctrl+C aqui, ou node simulacao/descer.mjs
`);
}

process.on("SIGINT", () => encerrar(0));
process.on("SIGTERM", () => encerrar(0));
principal().catch((err) => {
  console.error(`[subir] ${err?.message ?? err}`);
  encerrar(1);
});
