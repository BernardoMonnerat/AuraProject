/** Conferir e parar processos por PID (só os que a simulação iniciou: o nome do executável também é conferido). */
import { spawnSync } from "node:child_process";

/** O processo existe e o executável começa com `imagem` (ex.: "node", "postgres")? */
export function processoVivo(pid, imagem) {
  if (!Number.isInteger(pid) || pid <= 0) return false;
  if (process.platform !== "win32") {
    try {
      process.kill(pid, 0);
      return true;
    } catch {
      return false;
    }
  }
  const r = spawnSync("tasklist", ["/FI", `PID eq ${pid}`, "/FO", "CSV", "/NH"], { encoding: "utf8", windowsHide: true });
  const linha = (r.stdout ?? "").split(/\r?\n/).find((l) => l.includes(`"${pid}"`));
  if (!linha) return false;
  const nome = linha.split(",")[0].replace(/"/g, "").toLowerCase();
  return !imagem || nome.startsWith(imagem.toLowerCase());
}

/** Para o processo (e, no Windows, os filhos dele). Devolve true se havia o que parar. */
export function matar(pid, imagem) {
  if (!processoVivo(pid, imagem)) return false;
  if (process.platform === "win32") spawnSync("taskkill", ["/PID", String(pid), "/T", "/F"], { windowsHide: true });
  else process.kill(pid, "SIGTERM");
  return true;
}
