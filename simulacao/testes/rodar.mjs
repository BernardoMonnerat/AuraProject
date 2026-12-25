/**
 * Roda a suíte inteira de ponta a ponta (com a simulação e o app no ar) e imprime o placar por cenário.
 *
 *   node simulacao/testes/rodar.mjs                 (todas as áreas, na ordem abaixo)
 *   node simulacao/testes/rodar.mjs chat studio     (só essas áreas)
 *
 * Cada área roda num processo próprio, uma depois da outra (os modos dos serviços falsos são globais).
 * Sai com código 1 se algum cenário falhar. Resultados em simulacao/.dados/testes/<área>.json.
 */
import { spawn } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { PASTA_DADOS, URL_APP, URL_SERVICOS, URL_SUPABASE } from "../comum.mjs";

const AQUI = path.dirname(fileURLToPath(import.meta.url));
const AREAS = ["conta", "chat", "pagamentos", "studio", "equipe", "whatsapp", "rls", "afiliados", "code", "conexoes", "creditos", "atendimento", "cancelar", "empresa", "paginas"];
const pedidas = process.argv.slice(2).filter((a) => AREAS.includes(a));
const rodar = pedidas.length ? pedidas : AREAS;

async function noAr(url) {
  try {
    const r = await fetch(url, { signal: AbortSignal.timeout(5000) });
    return r.status < 500;
  } catch {
    return false;
  }
}
for (const [nome, url] of [["app", `${URL_APP}/`], ["Supabase falso", `${URL_SUPABASE}/_controle/saude`], ["serviços falsos", `${URL_SERVICOS}/_controle/saude`]]) {
  if (!(await noAr(url))) {
    console.error(`${nome} fora do ar (${url}). Suba antes: node simulacao/subir.mjs --zerar, node simulacao/app.mjs build, node simulacao/app.mjs start`);
    process.exit(2);
  }
}

const inicio = Date.now();
const placar = [];
for (const a of rodar) {
  const arquivo = path.join(AQUI, `${a}.mjs`);
  const res = path.join(PASTA_DADOS, "testes", `${a}.json`);
  fs.rmSync(res, { force: true });
  const codigo = await new Promise((ok) => {
    const p = spawn(process.execPath, [arquivo], { stdio: "inherit" });
    p.on("exit", (c) => ok(c ?? 1));
  });
  if (fs.existsSync(res)) placar.push(JSON.parse(fs.readFileSync(res, "utf8")));
  else placar.push({ area: a, resultados: [{ area: a, cenario: "(a área não terminou)", ok: false, erro: `processo saiu com ${codigo}` }] });
}

console.log("\n\n================ RESUMO ================");
let total = 0;
let ok = 0;
for (const p of placar) {
  const n = p.resultados.length;
  const k = p.resultados.filter((r) => r.ok).length;
  total += n;
  ok += k;
  console.log(`\n${p.area}: ${k}/${n}`);
  for (const r of p.resultados) console.log(`  ${r.ok ? "OK     " : "FALHOU "} ${r.cenario}${r.ok ? "" : `\n           ${r.erro}`}`);
}
console.log(`\nTotal: ${ok}/${total} cenários OK em ${((Date.now() - inicio) / 60_000).toFixed(1)} min`);
process.exit(ok === total ? 0 : 1);
