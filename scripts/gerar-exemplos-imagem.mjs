#!/usr/bin/env node
/**
 * Gera as 4 fotos de exemplo do site (seção "Qualquer imagem" e cena de imagens de "A Aura em uso")
 * com o Nano Banana Pro de verdade, no fal.ai, e grava em public/exemplos/imagem-1..4.webp.
 *
 * Custo: 4 imagens × US$ 0,15 = US$ 0,60 (preço do fal.ai conferido em 13/12/2026).
 * Uso (a chave fica só no terminal, nunca no código):
 *   FAL_KEY=xxxxx node scripts/gerar-exemplos-imagem.mjs
 * Depois: npm run build. Sem as 4 fotos, o site mostra quadros coloridos com ícones (nunca uma foto que a Aura não fez).
 */
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import sharp from "sharp";

const chave = (process.env.FAL_KEY ?? "").trim();
if (!chave) {
  console.error("Falta a chave: rode com FAL_KEY=... node scripts/gerar-exemplos-imagem.mjs");
  process.exit(1);
}

const ESTILO = "professional studio product photography for an ad campaign, soft diffused light, clean minimal background, shallow depth of field, high detail, no text, no logos";
const PEDIDOS = [
  `A glass perfume bottle on a beige travertine stone block, warm sunlight and soft shadows. ${ESTILO}`,
  `Two green glass serum dropper bottles on wet mossy rocks with a gentle water ripple, lush leaves. ${ESTILO}`,
  `A pour-over coffee dripper on a glass carafe and a ceramic mug on linen, warm window light with shadows. ${ESTILO}`,
  `Cream colored over-ear wireless headphones floating above a pastel pink pedestal, pastel pink background. ${ESTILO}`,
];

const pasta = join(process.cwd(), "public", "exemplos");
mkdirSync(pasta, { recursive: true });

for (const [i, prompt] of PEDIDOS.entries()) {
  process.stdout.write(`Imagem ${i + 1} de 4... `);
  const r = await fetch("https://fal.run/fal-ai/nano-banana-pro", {
    method: "POST",
    headers: { Authorization: `Key ${chave}`, "Content-Type": "application/json" },
    body: JSON.stringify({ prompt, aspect_ratio: "16:9", resolution: "1K", num_images: 1, output_format: "png" }),
  });
  if (!r.ok) {
    console.error(`erro ${r.status}: ${(await r.text()).slice(0, 300)}`);
    process.exit(1);
  }
  const dados = await r.json();
  const url = dados?.images?.[0]?.url;
  if (!url) {
    console.error("o fal.ai não devolveu imagem");
    process.exit(1);
  }
  const bytes = Buffer.from(await (await fetch(url)).arrayBuffer());
  const webp = await sharp(bytes).resize({ width: 1024, withoutEnlargement: true }).webp({ quality: 82 }).toBuffer();
  writeFileSync(join(pasta, `imagem-${i + 1}.webp`), webp);
  console.log(`ok (${Math.round(webp.length / 1024)} KB)`);
}
console.log("Pronto: public/exemplos/imagem-1..4.webp. Rode o build de novo para o site usar as fotos.");
