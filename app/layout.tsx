import type { Metadata, Viewport } from "next";
import { GeistSans } from "geist/font/sans";
import { GeistMono } from "geist/font/mono";
import { Instrument_Serif } from "next/font/google";
import "./globals.css";
import { siteUrl } from "@/lib/seo";

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl()),
  title: { default: "Aura", template: "%s · Aura" },
  applicationName: "Aura",
  manifest: "/manifest.webmanifest",
  icons: { icon: [{ url: "/marca/aura-a-64.png", type: "image/png" }, { url: "/icon.svg", type: "image/svg+xml" }], apple: "/marca/icone-180.png" },
  appleWebApp: { capable: true, title: "Aura", statusBarStyle: "black-translucent" },
  formatDetection: { telephone: false },
};

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: dark)", color: "#040a18" },
    { media: "(prefers-color-scheme: light)", color: "#f6f9ff" },
  ],
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

/** Fonte das palavras em destaque (degradê): serifada em itálico, contrasta com a Geist dos títulos. */
const destaque = Instrument_Serif({ weight: "400", style: ["normal", "italic"], subsets: ["latin", "latin-ext"], variable: "--font-destaque", display: "swap" });

/** Aplica o tema salvo (ou o do sistema) antes de desenhar a página, para não piscar. */
const SCRIPT_TEMA = `try{var t=localStorage.getItem("aura-tema");if(t!=="light"&&t!=="dark"){t=matchMedia("(prefers-color-scheme: light)").matches?"light":"dark"}var h=document.documentElement;h.classList.remove("dark","light");h.classList.add(t)}catch(e){}`;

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
