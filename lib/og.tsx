import { ImageResponse } from "next/og";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { COPY, type Lang } from "./landing-copy";

/** Símbolo e nome do logo novo, lidos do disco (a imagem é gerada no servidor). */
function dataUrl(arquivo: string) {
  return "data:image/png;base64," + readFileSync(join(process.cwd(), "public/marca", arquivo)).toString("base64");
}

export const OG_SIZE = { width: 1200, height: 630 };

/** Imagem de compartilhamento (WhatsApp, LinkedIn, X...), com o logo e as cores do designer. */
export function imagemOg(lang: Lang) {
  // A fonte embutida do gerador só tem letras latinas: em japonês, árabe, hindi… a imagem usa o texto em inglês.
  const latino = (x: string) => /^[\u0000-\u024F\u1E00-\u1EFF\u2000-\u206F]*$/.test(x);
  const t = [...COPY[lang].hero.headline, ...COPY[lang].hero.trust].every(latino) ? COPY[lang] : COPY.en;
  const simbolo = dataUrl("aura-a-512.png");
  const nome = dataUrl("aura-nome.png");
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          padding: 72,
          background: "radial-gradient(circle at 85% 15%, #9f1428 0%, #0f3a2e 32%, #071a14 70%)",
          color: "#fbf6ec",
          fontFamily: "sans-serif",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 18 }}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={simbolo} width={64} height={64} alt="" />
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={nome} width={182} height={28} alt="" />
        </div>
        <div style={{ display: "flex", flexDirection: "column" }}>
          <div style={{ fontSize: 84, fontWeight: 700, lineHeight: 1.02, letterSpacing: -2 }}>{t.hero.headline[0]}</div>
          <div style={{ fontSize: 84, fontWeight: 700, lineHeight: 1.02, letterSpacing: -2, color: "#f4cf7e" }}>{t.hero.headline[1]}</div>
          <div style={{ marginTop: 28, fontSize: 30, color: "#bfdbfe", maxWidth: 900 }}>GPT · Claude · Gemini · Grok · Llama · Mistral</div>
        </div>
        <div style={{ display: "flex", gap: 16, fontSize: 24, color: "#f5cf86" }}>{t.hero.trust.join("  ·  ")}</div>
      </div>
    ),
    OG_SIZE,
  );
}
