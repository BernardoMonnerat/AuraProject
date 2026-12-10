import Studio from "@/components/app/Studio";
import { idiomaServidor } from "@/lib/app-idioma-servidor";

export async function generateMetadata() {
  return { title: (await idiomaServidor()) === "en" ? "Studio" : "Studio" };
}

/** Aura Studio: vídeos com IA. Aberto para visitantes verem; gerar precisa de conta e créditos. */
export default function StudioPage() {
  return <Studio />;
}
