import type { Metadata, Viewport } from "next";
import { GeistSans } from "geist/font/sans";
import { GeistMono } from "geist/font/mono";
import "./globals.css";

/** Never lets a malformed NEXT_PUBLIC_SITE_URL break the build. */
function siteUrl(): URL {
  const raw =
    process.env.NEXT_PUBLIC_SITE_URL ||
    (process.env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}` : "");
  if (raw) {
    try {
      return new URL(/^https?:\/\//i.test(raw) ? raw : `https://${raw}`);
    } catch {
      console.warn(`[aura] NEXT_PUBLIC_SITE_URL is not a valid URL: "${raw}"`);
    }
  }
  return new URL("http://localhost:3000");
}

export const metadata: Metadata = {
  title: "Aura — One AI. Multiple minds.",
  description:
    "Access leading AI models through one intelligent interface. Ask once, compare answers or let Aura choose the right intelligence for every task.",
  metadataBase: siteUrl(),
  manifest: "/manifest.webmanifest",
  icons: { icon: "/icon.svg" },
  appleWebApp: { capable: true, title: "Aura", statusBarStyle: "black-translucent" },
  openGraph: {
    title: "Aura — One AI. Multiple minds.",
    description: "One interface. The right AI for every task.",
    type: "website",
  },
};

export const viewport: Viewport = {
  themeColor: "#070B14",
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${GeistSans.variable} ${GeistMono.variable}`}>
      <body className="min-h-dvh bg-bg font-sans text-text antialiased">{children}</body>
    </html>
  );
}
