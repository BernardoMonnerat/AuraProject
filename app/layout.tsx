import type { Metadata, Viewport } from "next";
import { GeistSans } from "geist/font/sans";
import localFont from "next/font/local";
import { Fraunces } from "next/font/google";
import "./globals.css";
import { siteUrl } from "@/lib/seo";

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl()),
  title: { default: "Aura", template: "%s · Aura" },
  applicationName: "Aura",
  manifest: "/manifest.webmanifest",
  // Ícone da aba: no Natal, o "A" da Aura com gorro (public/natal/favicon-*).
  icons: { icon: [{ url: "/natal/favicon.ico", sizes: "48x48" }, { url: "/natal/favicon-64.png", type: "image/png", sizes: "64x64" }, { url: "/natal/favicon-192.png", type: "image/png", sizes: "192x192" }], apple: "/marca/icone-180.png" },
  appleWebApp: { capable: true, title: "Aura", statusBarStyle: "black-translucent" },
  formatDetection: { telephone: false },
};

/** A mesma Geist Mono do pacote "geist", sem pré-carregar: só baixa na página que usa letra de código. */
const GeistMono = localFont({
  src: "../node_modules/geist/dist/fonts/geist-mono/GeistMono-Variable.woff2",
  variable: "--font-geist-mono",
  weight: "100 900",
  display: "swap",
  preload: false,
  adjustFontFallback: false,
  fallback: ["ui-monospace", "SFMono-Regular", "Roboto Mono", "Menlo", "Monaco", "Liberation Mono", "DejaVu Sans Mono", "Courier New", "monospace"],
});

export const viewport: Viewport = {
  themeColor: "#8f1226",
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

/** As páginas prontas se refazem de hora em hora: é assim que a promoção (lib/natal.ts) some sozinha no fim do prazo. */
export const revalidate = 3600;

/** Fonte das palavras em destaque (degradê): Fraunces em itálico, serifada e encorpada, contrasta com a Geist dos títulos. */
const destaque = Fraunces({ weight: ["600", "700"], style: ["normal", "italic"], subsets: ["latin", "latin-ext"], variable: "--font-destaque", display: "swap" });

/** Aplica o tema salvo antes de desenhar a página, para não piscar. Sem escolha salva, o padrão é o claro. */
const SCRIPT_TEMA = `try{var t=localStorage.getItem("aura-tema");if(t!=="light"&&t!=="dark"){t="dark"}var h=document.documentElement;h.classList.remove("dark","light");h.classList.add(t)}catch(e){}`;

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="pt-BR" className={`dark ${GeistSans.variable} ${GeistMono.variable} ${destaque.variable}`} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: SCRIPT_TEMA }} />
      </head>
      <body className="min-h-dvh bg-bg font-sans text-text antialiased">{children}</body>
    </html>
  );
}
