#!/usr/bin/env node
/**
 * Gera as 4 fotos de exemplo do site (hoje feitas com a IA do Canva, com selo "Imagem ilustrativa") (seção "Qualquer imagem" e cena de imagens de "A Aura em uso")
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

const ESTILO = "premium advertising photography, rich mood that fits the product, shallow depth of field, ultra detailed, no text, no logos, no watermark";
const PEDIDOS = [
  `Gourmet Brazilian brigadeiros in a matte black gift box with gold paper cups, some topped with gold leaf and pistachio, one cut in half showing a glossy ganache center, cocoa powder on dark slate, dramatic chiaroscuro side light. ${ESTILO}`,
  `A white and electric-blue running sneaker frozen mid-air bursting through an explosive splash of turquoise water, droplets suspended, deep navy gradient background, studio strobe light. ${ESTILO}`,
  `A bottle of artisanal amber aged cachaça with a blank kraft label, a crystal glass with ice and lime, sugarcane stalks on a rustic wooden bar, golden hour sunlight through a window. ${ESTILO}`,
  `Top-down vibrant açaí bowl in a coconut shell with banana, strawberries, kiwi, passion fruit, granola and condensed milk drizzle, on a sunlit turquoise tiled table with monstera leaf shadows. ${ESTILO}`,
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
