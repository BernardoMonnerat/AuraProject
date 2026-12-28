import type { NextConfig } from "next";

const isProd = process.env.NODE_ENV === "production";

/**
 * Content-Security-Policy for production.
 * - script-src keeps 'unsafe-inline' because Next.js hydration relies on inline scripts without a nonce
 *   pipeline; external scripts are still restricted to this origin (and Vercel's preview toolbar).
 * - connect-src: Supabase (REST + realtime). OpenRouter is server-side only and is NOT listed on purpose.
 * - img-src: Google avatars from OAuth.
 * - media-src / connect-src: vídeos e áudios do Studio (fal.ai e armazenamento do Supabase) e arquivos que a pessoa
 *   abre no editor (blob:). O editor lê os vídeos com fetch para montar o MP4, por isso também em connect-src.
 * - Supabase: SÓ o projeto da Aura (host de NEXT_PUBLIC_SUPABASE_URL, lido no build), nunca *.supabase.co: qualquer
 *   pessoa cria um projeto Supabase, e um curinga deixaria uma resposta da IA (ou um arquivo) mandar dados da
 *   conversa para o projeto de um atacante. Sem a variável no build, nenhum Supabase é liberado (falha fechada).
 * Document any new third-party domain here before adding it to the app.
 */
function supabaseOrigens(): { http: string; ws: string } | null {
  const raw = (process.env.NEXT_PUBLIC_SUPABASE_URL ?? "").trim();
  if (!raw) return null;
  try {
    const u = new URL(raw);
    if (u.protocol !== "https:" && u.protocol !== "http:") return null;
    return { http: u.origin, ws: `${u.protocol === "https:" ? "wss:" : "ws:"}//${u.host}` };
  } catch {
    return null;
  }
}
const supa = supabaseOrigens();
if (isProd && !supa) console.warn("[aura][security] NEXT_PUBLIC_SUPABASE_URL ausente ou inválida no build: a CSP não libera nenhum Supabase.");
const supaHttp = supa ? ` ${supa.http}` : "";
const supaWs = supa ? ` ${supa.ws}` : "";

/** CSP do site. `exemplo` = /exemplos/ (sites de exemplo do Aura Code): abre num iframe da própria Aura e usa o filme e
 * as fotos do CDN do 21st.dev, de onde o componente veio. */
/** Barra de comentários da Vercel só nas prévias; no site de produção fica de fora da CSP (auditoria L6). */
const live = process.env.VERCEL_ENV === "production" ? "" : " https://vercel.live";
const montarCsp = (exemplo = false) => [
  "default-src 'self'",
  `script-src 'self' 'unsafe-inline' 'wasm-unsafe-eval'${live}`, // wasm: a física do chaveiro do Studio (Rapier)
  "style-src 'self' 'unsafe-inline'",
  `img-src 'self' data: blob: https://*.googleusercontent.com${supaHttp} https://*.fal.media https://fal.media${exemplo ? " https://cdn.21st.dev" : ""}`,
  `media-src 'self' data: blob:${supaHttp} https://*.fal.media https://fal.media${exemplo ? " https://cdn.21st.dev" : ""}`,
  "font-src 'self' data:",
  `connect-src 'self' data: blob:${supaHttp}${supaWs} https://*.fal.media https://fal.media${live}`,
  "worker-src 'self' blob:",
  `frame-src 'self'${live}`, // 'self': a prévia do Aura Code (/s/r_<chave>/)
  exemplo ? "frame-ancestors 'self'" : "frame-ancestors 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "object-src 'none'",
  "upgrade-insecure-requests",
].join("; ");
const csp = montarCsp();

const securityHeaders = [
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(self), geolocation=(), payment=(), usb=()" },
  { key: "X-DNS-Prefetch-Control", value: "off" },
  ...(isProd
    ? [
        { key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains" },
        { key: "Content-Security-Policy", value: csp },
      ]
    : []),
];

const nextConfig: NextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  productionBrowserSourceMaps: false,
  images: { formats: ["image/avif", "image/webp"], minimumCacheTTL: 2678400 },
  // O Mediabunny roda no servidor (medirDuracao, lib/studio-servidor.ts, com await import): fica fora do bundle e é
  // carregado do node_modules como está, para o empacotador não quebrar o pacote ESM dele.
  serverExternalPackages: ["mediabunny"],
  async headers() {
    // /s/ (sites do Aura Code) fica de fora: a rota manda a própria CSP com "sandbox" e precisa aparecer na prévia.
    // /exemplos/ (site de exemplo da demonstração) também: pode abrir num iframe da própria Aura.
    const exemplo = securityHeaders.map((h) =>
      h.key === "X-Frame-Options" ? { ...h, value: "SAMEORIGIN" } : h.key === "Content-Security-Policy" ? { ...h, value: montarCsp(true) } : h,
    );
    return [
      { source: "/((?!s/|exemplos/).*)", headers: securityHeaders },
      { source: "/exemplos/:path*", headers: exemplo },
      // Imagens do site: o navegador guarda por uma semana e atualiza por trás. Mudou a imagem? Use um nome novo.
      ...["marca", "posts", "providers", "segmentos", "code/exemplos", "natal"].map((pasta) => ({
        source: `/${pasta}/:arquivo*`,
        headers: [{ key: "Cache-Control", value: "public, max-age=604800, stale-while-revalidate=2592000" }],
      })),
    ];
  },
};

export default nextConfig;
