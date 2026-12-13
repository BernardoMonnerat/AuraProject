/**
 * Roda o app da Aura com as variáveis da simulação (simulacao/.env.simulacao, escrito pelo subir.mjs):
 *   node simulacao/app.mjs build    → next build
 *   node simulacao/app.mjs start    → next start -p 3200 (o PID fica em .dados/app.pid; o descer.mjs também para o app)
 * O build guarda NEXT_PUBLIC_SUPABASE_URL (Supabase falso) no .next: para voltar ao Supabase real, faça um build novo.
 */
import { spawn } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { PASTA_DADOS, PORTAS, RAIZ_APP, lerEnvSimulacao } from "./comum.mjs";

const cmd = process.argv[2];
if (cmd !== "build" && cmd !== "start") {
  console.log("uso: node simulacao/app.mjs build | start");
  process.exit(1);
}
for (const f of [".env", ".env.local", ".env.production", ".env.production.local"]) {
  if (fs.existsSync(path.join(RAIZ_APP, f)))
    console.warn(`[app] atenção: ${f} existe na raiz. O Next também lê esse arquivo (as variáveis da simulação têm prioridade, mas as que faltarem nela vêm de lá).`);
}

const env = { ...process.env, ...lerEnvSimulacao(), NEXT_TELEMETRY_DISABLED: "1" };
const next = path.join(RAIZ_APP, "node_modules", "next", "dist", "bin", "next");
const args = cmd === "build" ? [next, "build"] : [next, "start", "-p", String(PORTAS.app)];
const filho = spawn(process.execPath, args, { cwd: RAIZ_APP, env, stdio: "inherit" });
const ARQUIVO_APP = path.join(PASTA_DADOS, "app.pid");
if (cmd === "start") {
  fs.mkdirSync(PASTA_DADOS, { recursive: true });
  fs.writeFileSync(ARQUIVO_APP, String(filho.pid));
}
const sair = () => filho.kill();
process.on("SIGINT", sair);
process.on("SIGTERM", sair);
filho.on("exit", (codigo) => {
  if (cmd === "start") fs.rmSync(ARQUIVO_APP, { force: true });
  process.exit(codigo ?? 0);
});
