/**
 * Para tudo o que a simulação subiu: o app iniciado por simulacao/app.mjs (se houver), o subir.mjs,
 * o PostgREST, o Supabase falso, os serviços falsos e o Postgres da simulação. Só os PIDs guardados por ela.
 *   node simulacao/descer.mjs
 */
import fs from "node:fs";
import path from "node:path";
import { ARQUIVO_PIDS, PASTA_DADOS, registrar } from "./comum.mjs";
import { pararPg } from "./banco.mjs";
import { matar } from "./processos.mjs";

const ARQUIVO_APP = path.join(PASTA_DADOS, "app.pid");

if (fs.existsSync(ARQUIVO_APP)) {
  const pid = Number(fs.readFileSync(ARQUIVO_APP, "utf8").trim());
  if (matar(pid, "node")) registrar("descer", `app (pid ${pid}) parado`);
  fs.rmSync(ARQUIVO_APP, { force: true });
}

if (fs.existsSync(ARQUIVO_PIDS)) {
  const pids = JSON.parse(fs.readFileSync(ARQUIVO_PIDS, "utf8"));
  // Primeiro o subir.mjs (para ele não reagir à queda dos filhos), depois os filhos.
  for (const [nome, imagem] of [["subir", "node"], ["supabase", "node"], ["servicos", "node"], ["postgrest", "postgrest"]]) {
    if (matar(pids[nome], imagem)) registrar("descer", `${nome} (pid ${pids[nome]}) parado`);
  }
  fs.rmSync(ARQUIVO_PIDS, { force: true });
}

if (pararPg()) registrar("descer", "postgres da simulação parado");
registrar("descer", "pronto.");
