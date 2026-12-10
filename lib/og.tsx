import { ImageResponse } from "next/og";
import { COPY, type Lang } from "./landing-copy";

export const OG_SIZE = { width: 1200, height: 630 };

/** Imagem de compartilhamento (WhatsApp, LinkedIn, X...), em tons de azul. */
export function imagemOg(lang: Lang) {
  const t = COPY[lang];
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
          background: "radial-gradient(circle at 80% 20%, #1D4ED8 0%, #0B1B45 45%, #040A18 100%)",
          color: "#F1F6FF",
          fontFamily: "sans-serif",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 18 }}>
          <div style={{ width: 48, height: 48, borderRadius: 999, border: "9px solid #38BDF8", display: "flex" }} />
          <div style={{ fontSize: 34, letterSpacing: 8, fontWeight: 700 }}>AURA</div>
        </div>
        <div style={{ display: "flex", flexDirection: "column" }}>
          <div style={{ fontSize: 84, fontWeight: 700, lineHeight: 1.02, letterSpacing: -2 }}>{t.hero.headline[0]}</div>
          <div style={{ fontSize: 84, fontWeight: 700, lineHeight: 1.02, letterSpacing: -2, color: "#7DD3FC" }}>{t.hero.headline[1]}</div>
          <div style={{ marginTop: 28, fontSize: 30, color: "#BFDBFE", maxWidth: 900 }}>GPT · Claude · Gemini · Grok · Llama · Mistral</div>
        </div>
        <div style={{ display: "flex", gap: 16, fontSize: 24, color: "#93C5FD" }}>{t.hero.trust.join("  ·  ")}</div>
      </div>
    ),
    OG_SIZE,
  );
}
