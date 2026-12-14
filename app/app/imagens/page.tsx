import Imagens from "@/components/app/Imagens";
import { idiomaServidor } from "@/lib/app-idioma-servidor";

export async function generateMetadata() {
  return { title: (await idiomaServidor()) === "en" ? "Images" : "Imagens" };
}

/** Imagens com Nano Banana (Google): criar e editar. Aberta para visitantes verem; gerar precisa de conta e créditos. */
export default function ImagensPage() {
  return <Imagens />;
}
