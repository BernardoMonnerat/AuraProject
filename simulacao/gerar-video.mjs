/**
 * Gera simulacao/recursos/video-5s.mp4: um MP4 H.264 de verdade, 5 segundos, 9:16 (180x320, 24 quadros/s),
 * usado pelo fal.ai falso como resultado dos vídeos. Só precisa rodar de novo se o arquivo sumir.
 * Usa o Chrome instalado (playwright-core) + WebCodecs + Mediabunny (já é dependência da Aura). Sem ffmpeg.
 *
 *   node simulacao/gerar-video.mjs
 *   (playwright-core em outro lugar: AURA_SIM_PLAYWRIGHT=<pasta do playwright-core>)
 */
import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";
import { RAIZ_APP, VIDEO_5S } from "./comum.mjs";

const PLAYWRIGHT = process.env.AURA_SIM_PLAYWRIGHT || "C:/Users/User/AppData/Local/npm-cache/_npx/705bc6b22212b352/node_modules/playwright-core";
const { chromium } = createRequire(import.meta.url)(PLAYWRIGHT);
const MEDIABUNNY = path.join(RAIZ_APP, "node_modules", "mediabunny", "dist", "bundles", "mediabunny.min.mjs");

const pagina = `<!doctype html><meta charset="utf-8"><canvas id="c" width="180" height="320"></canvas>
<script type="module">
import { Output, Mp4OutputFormat, BufferTarget, CanvasSource, QUALITY_LOW } from "/mediabunny.mjs";
window.gerar = async () => {
  const c = document.getElementById("c");
  const g = c.getContext("2d");
  const saida = new Output({ format: new Mp4OutputFormat({ fastStart: "in-memory" }), target: new BufferTarget() });
  const fonte = new CanvasSource(c, { codec: "avc", bitrate: QUALITY_LOW });
  saida.addVideoTrack(fonte, { frameRate: 24 });
  await saida.start();
  for (let i = 0; i < 120; i++) {
    const t = i / 24;
    g.fillStyle = "hsl(" + (260 + i * 2) + ", 70%, 35%)";
    g.fillRect(0, 0, 180, 320);
    g.fillStyle = "#fff";
    g.font = "bold 22px sans-serif";
    g.fillText("Aura", 60, 140);
    g.font = "16px sans-serif";
    g.fillText("simulação " + t.toFixed(1) + " s", 34, 180);
    g.beginPath();
    g.arc(90, 240, 10 + (i % 24), 0, Math.PI * 2);
    g.fill();
    await fonte.add(t, 1 / 24);
  }
  await saida.finalize();
  const b = new Uint8Array(saida.target.buffer);
  let s = "";
  for (let i = 0; i < b.length; i += 0x8000) s += String.fromCharCode(...b.subarray(i, i + 0x8000));
  return btoa(s);
};
window.pronto = true;
</script>`;

const servidor = http.createServer((req, res) => {
  if (req.url === "/mediabunny.mjs") {
    res.writeHead(200, { "Content-Type": "text/javascript" });
    return fs.createReadStream(MEDIABUNNY).pipe(res);
  }
  res.writeHead(200, { "Content-Type": "text/html; charset=utf-8" });
  res.end(pagina);
});
await new Promise((r) => servidor.listen(0, "127.0.0.1", r));
const porta = servidor.address().port;

const navegador = await chromium.launch({ channel: "chrome", headless: true });
try {
  const p = await navegador.newPage();
  await p.goto(`http://127.0.0.1:${porta}/`);
  await p.waitForFunction(() => window.pronto === true);
  const b64 = await p.evaluate(() => window.gerar());
  fs.mkdirSync(path.dirname(VIDEO_5S), { recursive: true });
  fs.writeFileSync(VIDEO_5S, Buffer.from(b64, "base64"));
  console.log(`gerado ${VIDEO_5S} (${fs.statSync(VIDEO_5S).size} bytes)`);
} finally {
  await navegador.close();
  servidor.close();
}
