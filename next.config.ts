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
 * Document any new third-party domain here before adding it to the app.
 */
const csp = [
  "default-src 'self'",
  "script-src 'self' 'unsafe-inline' https://vercel.live",
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob: https://*.googleusercontent.com https://*.supabase.co https://*.fal.media https://fal.media",
  "media-src 'self' data: blob: https://*.supabase.co https://*.fal.media https://fal.media",
  "font-src 'self' data:",
  "connect-src 'self' data: blob: https://*.supabase.co wss://*.supabase.co https://*.fal.media https://fal.media https://vercel.live",
  "worker-src 'self' blob:",
  "frame-src https://vercel.live",
  "frame-ancestors 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "object-src 'none'",
  "upgrade-insecure-requests",
].join("; ");

const securityHeaders = [
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(), payment=(), usb=()" },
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
  async headers() {
    return [{ source: "/(.*)", headers: securityHeaders }];
  },
};

export default nextConfig;
