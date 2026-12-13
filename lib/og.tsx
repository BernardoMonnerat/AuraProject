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
  const t = COPY[lang];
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
          background: "radial-gradient(circle at 85% 15%, #3B2FD0 0%, #1B1160 32%, #07071A 70%)",
          color: "#F4F3FF",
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
          <div style={{ fontSize: 84, fontWeight: 700, lineHeight: 1.02, letterSpacing: -2, color: "#C4A6FF" }}>{t.hero.headline[1]}</div>
          <div style={{ marginTop: 28, fontSize: 30, color: "#D9D3FF", maxWidth: 900 }}>GPT · Claude · Gemini · Grok · Llama · Mistral</div>
        </div>
        <div style={{ display: "flex", gap: 16, fontSize: 24, color: "#B3A9F5" }}>{t.hero.trust.join("  ·  ")}</div>
      </div>
    ),
    OG_SIZE,
  );
}
