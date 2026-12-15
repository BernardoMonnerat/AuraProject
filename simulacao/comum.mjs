/**
 * Simulação local da Aura: configuração e utilidades comuns (portas, pastas, segredos falsos, JWT, HTTP).
 * Nada aqui é segredo de verdade: são valores fixos de laboratório, documentados no README da simulação.
 */
import { createHmac, timingSafeEqual } from "node:crypto";
import { fileURLToPath } from "node:url";
import fs from "node:fs";
import path from "node:path";

export const PASTA_SIM = path.dirname(fileURLToPath(import.meta.url));
export const RAIZ_APP = path.resolve(PASTA_SIM, "..");
export const PASTA_DADOS = path.join(PASTA_SIM, ".dados");
export const PASTA_BIN = path.join(PASTA_SIM, ".bin");
export const PASTA_PG = path.join(PASTA_DADOS, "pg");
export const PASTA_STORAGE = path.join(PASTA_DADOS, "storage");
export const PASTA_LOGS = path.join(PASTA_DADOS, "logs");
export const ARQUIVO_PIDS = path.join(PASTA_DADOS, "pids.json");
export const ARQUIVO_ENV = path.join(PASTA_SIM, ".env.simulacao");
export const VIDEO_5S = path.join(PASTA_SIM, "recursos", "video-5s.mp4");

/** Portas fixas (a 5432 e a 55432 desta máquina NÃO são da simulação). */
export const PORTAS = {
  postgres: 55433,
  supabase: 54321,
  postgrest: 54322,
  servicos: 54400,
  app: 3200,
};

export const HOST = "127.0.0.1";
export const URL_SUPABASE = `http://${HOST}:${PORTAS.supabase}`;
export const URL_POSTGREST = `http://${HOST}:${PORTAS.postgrest}`;
export const URL_SERVICOS = `http://${HOST}:${PORTAS.servicos}`;
export const URL_APP = `http://localhost:${PORTAS.app}`;

/** Binários do Postgres 17 do Laragon (troque com AURA_SIM_PG_BIN se estiver em outro lugar). */
export const PG_BIN = process.env.AURA_SIM_PG_BIN || "C:/laragon/bin/postgresql/postgresql-17.7/bin";
export const BANCO = "aura";

export const POSTGREST_VERSAO = "v12.2.12";

/** Segredos falsos (fixos, para os testes poderem assinar e conferir sozinhos). */
export const SEGREDOS = {
  jwt: "simulacao-aura-segredo-jwt-hs256-nao-usar-em-producao",
  openrouter: "sk-or-v1-simulacao-aura",
  mercadopagoToken: "TEST-simulacao-aura-mercadopago",
  mercadopagoAviso: "segredo-aviso-mercadopago-simulacao",
  fal: "simulacao-aura:chave-fal",
  whatsappToken: "EAAG-simulacao-aura",
  whatsappPhoneId: "100200300400500",
  whatsappAppSecret: "segredo-app-whatsapp-simulacao",
  whatsappVerify: "verificacao-whatsapp-simulacao",
  whatsappNumero: "5521999990000",
  resend: "re_simulacao_aura",
  resendFrom: "Aura <aura@simulacao.local>",
  cron: "segredo-cron-simulacao",
  salVisitante: "sal-visitante-simulacao-0123456789abcdef",
  // API administrativa (app/api/admin/v1): três chaves de mentira; o .env.simulacao só leva o SHA-256 de cada uma.
  adminChave: "aak_51a0a7a10000000000000000000000000000000000000001",
  adminChaveAnterior: "aak_51a0a7a10000000000000000000000000000000000000002",
  adminChaveLimite: "aak_51a0a7a10000000000000000000000000000000000000003",
};

export const ADMIN_STUDIO = "admin@simulacao.local";

// ---------------------------------------------------------------- JWT HS256 (o mesmo formato do Supabase)

const b64url = (buf) => Buffer.from(buf).toString("base64url");

export function assinarJwt(carga, segredo = SEGREDOS.jwt) {
  const cabeca = b64url(JSON.stringify({ alg: "HS256", typ: "JWT" }));
  const corpo = b64url(JSON.stringify(carga));
  const assinatura = createHmac("sha256", segredo).update(`${cabeca}.${corpo}`).digest("base64url");
  return `${cabeca}.${corpo}.${assinatura}`;
}

/** Confere assinatura e validade. Devolve a carga ou null. */
export function lerJwt(token, segredo = SEGREDOS.jwt) {
  if (typeof token !== "string") return null;
  const partes = token.split(".");
  if (partes.length !== 3) return null;
  const esperado = Buffer.from(createHmac("sha256", segredo).update(`${partes[0]}.${partes[1]}`).digest("base64url"));
  const veio = Buffer.from(partes[2]);
  if (esperado.length !== veio.length || !timingSafeEqual(esperado, veio)) return null;
  try {
    const carga = JSON.parse(Buffer.from(partes[1], "base64url").toString("utf8"));
    if (typeof carga.exp === "number" && carga.exp * 1000 < Date.now()) return null;
    return carga;
  } catch {
    return null;
  }
}

/** Chaves do projeto: JWTs com role anon / service_role, como as do Supabase (valem até 2100). */
const EXP_LONGE = 4_102_444_800;
export const CHAVE_ANON = assinarJwt({ iss: "supabase-simulacao", ref: "simulacao", role: "anon", iat: 1_700_000_000, exp: EXP_LONGE });
export const CHAVE_SERVICO = assinarJwt({ iss: "supabase-simulacao", ref: "simulacao", role: "service_role", iat: 1_700_000_000, exp: EXP_LONGE });

// ---------------------------------------------------------------- HTTP

/** Lê o corpo inteiro (Buffer). */
export async function lerCorpo(req, limite = 200 * 1024 * 1024) {
  const partes = [];
  let total = 0;
  for await (const p of req) {
    total += p.length;
    if (total > limite) throw Object.assign(new Error("corpo_grande"), { status: 413 });
    partes.push(p);
  }
  return Buffer.concat(partes);
}

export async function lerJson(req) {
  const b = await lerCorpo(req, 20 * 1024 * 1024);
  if (!b.length) return {};
  try {
    return JSON.parse(b.toString("utf8"));
  } catch {
    return {};
  }
}

export function responderJson(res, status, corpo, cabecalhos = {}) {
  const texto = corpo === undefined ? "" : JSON.stringify(corpo);
  res.writeHead(status, { "Content-Type": "application/json; charset=utf-8", "Content-Length": Buffer.byteLength(texto), ...cabecalhos });
  res.end(texto);
}

export const esperar = (ms) => new Promise((r) => setTimeout(r, ms));

/** Linha de log com hora e serviço (vai para o console de quem subiu). */
export function registrar(servico, ...coisas) {
  const hora = new Date().toISOString().slice(11, 23);
  console.log(`[${hora}] [${servico}]`, ...coisas);
}

/** Lê o .env.simulacao (KEY=valor por linha; # é comentário). */
export function lerEnvSimulacao() {
  if (!fs.existsSync(ARQUIVO_ENV)) throw new Error(`falta ${ARQUIVO_ENV}: suba a simulação antes (node simulacao/subir.mjs)`);
  const env = {};
  for (const linha of fs.readFileSync(ARQUIVO_ENV, "utf8").split(/\r?\n/)) {
    const m = /^([A-Z0-9_]+)=(.*)$/.exec(linha.trim());
    if (m) env[m[1]] = m[2];
  }
  return env;
}
