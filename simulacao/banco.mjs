/**
 * Banco da simulação: cluster Postgres próprio em simulacao/.dados/pg (porta 55433, "trust" só em 127.0.0.1),
 * com o esqueleto do Supabase e o supabase/schema.sql da Aura (que já inclui todas as migrações).
 *
 * Uso direto: node simulacao/banco.mjs recriar   → apaga e recria o banco "aura" (o cluster continua)
 *             node simulacao/banco.mjs psql "<sql>" → roda um SQL e mostra o resultado
 */
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { BANCO, HOST, PASTA_LOGS, PASTA_PG, PASTA_SIM, PG_BIN, PORTAS, RAIZ_APP, registrar } from "./comum.mjs";
import { criarPool } from "./pg.mjs";

const exe = (nome) => path.join(PG_BIN, process.platform === "win32" ? `${nome}.exe` : nome);
const ENV_PG = { ...process.env, PGCLIENTENCODING: "UTF8", PGHOST: HOST, PGPORT: String(PORTAS.postgres), PGUSER: "postgres" };

function rodar(nome, args, opcoes = {}) {
  const r = spawnSync(exe(nome), args, { env: ENV_PG, encoding: "utf8", windowsHide: true, ...opcoes });
  if (r.error) throw r.error;
  return r;
}

export function clusterExiste() {
  return fs.existsSync(path.join(PASTA_PG, "PG_VERSION"));
}

/** Cria o cluster (initdb) na primeira vez. */
export function garantirCluster() {
  if (clusterExiste()) return false;
  if (!fs.existsSync(exe("initdb"))) throw new Error(`initdb não encontrado em ${PG_BIN} (defina AURA_SIM_PG_BIN)`);
  fs.mkdirSync(PASTA_PG, { recursive: true });
  registrar("banco", "criando o cluster em", PASTA_PG);
  const r = rodar("initdb", ["-D", PASTA_PG, "-U", "postgres", "-A", "trust", "-E", "UTF8", "--locale=C"]);
  if (r.status !== 0) throw new Error(`initdb falhou:\n${r.stdout}\n${r.stderr}`);
  // Só escuta no 127.0.0.1, na porta da simulação.
  fs.appendFileSync(
    path.join(PASTA_PG, "postgresql.conf"),
    `\n# simulação da Aura\nlisten_addresses = '127.0.0.1'\nport = ${PORTAS.postgres}\nmax_connections = 60\nlog_min_messages = warning\nfsync = off\nsynchronous_commit = off\nfull_page_writes = off\ntimezone = 'UTC'\n`,
  );
  return true;
}

export function pgRodando() {
  return rodar("pg_ctl", ["status", "-D", PASTA_PG]).status === 0;
}

/** PID do postmaster (primeira linha do postmaster.pid). */
export function pidPostgres() {
  try {
    return Number(fs.readFileSync(path.join(PASTA_PG, "postmaster.pid"), "utf8").split(/\r?\n/)[0]) || null;
  } catch {
    return null;
  }
}

export function iniciarPg() {
  if (pgRodando()) return pidPostgres();
  fs.mkdirSync(PASTA_LOGS, { recursive: true });
  const log = path.join(PASTA_LOGS, "postgres.log");
  // stdio ignorado: o postgres herda os descritores e uma "pipe" deixaria esta chamada presa.
  const r = rodar("pg_ctl", ["start", "-D", PASTA_PG, "-l", log, "-w", "-t", "60"], { stdio: "ignore" });
  if (r.status !== 0 || !pgRodando()) throw new Error(`o postgres não subiu (veja ${log})`);
  registrar("banco", `postgres no ar na porta ${PORTAS.postgres} (pid ${pidPostgres()})`);
  return pidPostgres();
}

export function pararPg() {
  if (!clusterExiste() || !pgRodando()) return false;
  rodar("pg_ctl", ["stop", "-D", PASTA_PG, "-m", "fast", "-w"], { stdio: "ignore" });
  return true;
}

/** psql com ON_ERROR_STOP. `arquivo` ou `sql`. Lança erro com a saída se falhar. */
export function psql({ arquivo, sql, banco = BANCO, extra = [] }) {
  const args = ["-X", "-q", "-v", "ON_ERROR_STOP=1", "-d", banco, ...extra];
  if (arquivo) args.push("-f", arquivo);
  if (sql) args.push("-c", sql);
  const r = rodar("psql", args);
  if (r.status !== 0) throw new Error(`psql falhou (${arquivo ?? sql}):\n${r.stderr || r.stdout}`);
  return r.stdout;
}

export function bancoExiste() {
  const out = psql({ banco: "postgres", sql: `select 1 from pg_database where datname = '${BANCO}'`, extra: ["-At"] });
  return out.trim() === "1";
}

/** Apaga e recria o banco: esqueleto do Supabase + supabase/schema.sql. */
export function recriarBanco() {
  registrar("banco", `recriando o banco "${BANCO}"`);
  psql({ banco: "postgres", sql: `drop database if exists ${BANCO} with (force)` });
  psql({ banco: "postgres", sql: `create database ${BANCO}` });
  psql({ arquivo: path.join(PASTA_SIM, "supabase-esqueleto.sql") });
  psql({ arquivo: path.join(RAIZ_APP, "supabase", "schema.sql"), extra: ["-v", "client_min_messages=warning"] });
  const n = psql({ sql: "select count(*) from information_schema.tables where table_schema = 'public'", extra: ["-At"] }).trim();
  registrar("banco", `schema aplicado: ${n} tabelas em public`);
}

/** Pool de conexões como postgres (superusuário: ignora a RLS, como o painel do Supabase). */
export function poolBanco(tamanho = 4) {
  return criarPool({ host: HOST, port: PORTAS.postgres, user: "postgres", database: BANCO }, tamanho);
}

// ---------------------------------------------------------------- linha de comando
if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  const [cmd, ...resto] = process.argv.slice(2);
  if (cmd === "recriar") {
    garantirCluster();
    iniciarPg();
    recriarBanco();
  } else if (cmd === "psql") {
    process.stdout.write(psql({ sql: resto.join(" ") }) || "");
  } else {
    console.log("uso: node simulacao/banco.mjs recriar | psql \"<sql>\"");
  }
}
