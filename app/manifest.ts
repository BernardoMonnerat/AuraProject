import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Aura",
    short_name: "Aura",
    description: "One AI. Multiple minds.",
    start_url: "/app",
    display: "standalone",
    background_color: "#071a14",
    theme_color: "#071a14",
    icons: [
      { src: "/marca/icone-512.png", sizes: "512x512", type: "image/png" },
      { src: "/marca/icone-180.png", sizes: "180x180", type: "image/png" },
      { src: "/marca/aura-a-192.png", sizes: "192x192", type: "image/png" },
    ],
  };
}
