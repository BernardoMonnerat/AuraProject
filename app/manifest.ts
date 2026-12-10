import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Aura",
    short_name: "Aura",
    description: "One AI. Multiple minds.",
    start_url: "/app",
    display: "standalone",
    background_color: "#040A18",
    theme_color: "#040A18",
    icons: [{ src: "/icon.svg", sizes: "any", type: "image/svg+xml" }],
  };
}
