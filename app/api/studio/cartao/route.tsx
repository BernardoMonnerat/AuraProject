import { ImageResponse } from "next/og";
import { createAdminClient } from "@/lib/supabase/admin";
import { avisoValido } from "@/lib/fal";
import { urlAssinada } from "@/lib/studio-servidor";
import { siteUrl } from "@/lib/seo";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const TAMANHOS: Record<string, { width: number; height: number }> = {
  "9x16": { width: 720, height: 1280 },
  "16x9": { width: 1280, height: 720 },
  "1x1": { width: 1080, height: 1080 },
};

/**
 * Imagem da tela final que entra no fim do vídeo. O fal baixa esta imagem, por isso o endereço é público,
 * mas assinado (k): ninguém de fora consegue pedir a tela de uma marca que não seja a do vídeo.
 * m=aura → "Feito com Aura Studio" (vídeos de teste grátis). m=<id> → kit de marca do cliente.
 */
export async function GET(req: Request) {
  const u = new URL(req.url);
  const m = u.searchParams.get("m") ?? "";
  const f = u.searchParams.get("f") ?? "9x16";
  const k = u.searchParams.get("k") ?? "";
  const tam = TAMANHOS[f];
  if (!tam || !(m === "aura" || /^[0-9a-f-]{36}$/i.test(m)) || !avisoValido(`cartao:${m}:${f}`, k)) return new Response(null, { status: 404 });
  const base = Math.min(tam.width, tam.height);

  if (m === "aura") {
    const dominio = siteUrl().replace(/^https?:\/\//, "");
    return new ImageResponse(
      (
        <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", background: "linear-gradient(135deg,#0B1B45 0%,#1E40AF 55%,#0E7490 100%)", color: "white" }}>
          <div style={{ width: base * 0.16, height: base * 0.16, borderRadius: 9999, border: `${base * 0.02}px solid white`, display: "flex" }} />
          <div style={{ marginTop: base * 0.05, fontSize: base * 0.06, opacity: 0.85, display: "flex" }}>Feito com</div>
          <div style={{ fontSize: base * 0.11, fontWeight: 700, letterSpacing: -2, display: "flex" }}>Aura Studio</div>
          <div style={{ marginTop: base * 0.04, fontSize: base * 0.045, opacity: 0.8, display: "flex" }}>{`${dominio}/studio`}</div>
        </div>
      ),
      tam,
    );
  }

  const admin = createAdminClient();
  if (!admin) return new Response(null, { status: 500 });
  const { data: marca } = await admin.from("studio_marcas").select("nome,contato,cor,cor2,logo_path").eq("id", m).maybeSingle();
  if (!marca) return new Response(null, { status: 404 });
  let logo: string | null = null;
  const url = await urlAssinada(admin, marca.logo_path, 300);
  if (url) {
    const r = await fetch(url).catch(() => null);
    if (r?.ok) logo = `data:${r.headers.get("content-type") ?? "image/png"};base64,${Buffer.from(await r.arrayBuffer()).toString("base64")}`;
  }
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", background: marca.cor2, color: "white", padding: base * 0.08 }}>
        {logo ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={logo} alt="" style={{ maxWidth: base * 0.55, maxHeight: base * 0.3, objectFit: "contain" }} />
        ) : null}
        <div style={{ marginTop: base * 0.05, fontSize: base * 0.085, fontWeight: 700, textAlign: "center", display: "flex" }}>{marca.nome}</div>
        <div style={{ marginTop: base * 0.03, width: base * 0.2, height: base * 0.012, background: marca.cor, borderRadius: 999, display: "flex" }} />
        {marca.contato ? <div style={{ marginTop: base * 0.04, fontSize: base * 0.05, opacity: 0.9, textAlign: "center", display: "flex" }}>{marca.contato}</div> : null}
      </div>
    ),
    tam,
  );
}
