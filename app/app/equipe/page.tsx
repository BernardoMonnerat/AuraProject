import { TEXTO_APP } from "@/lib/app-texto";
import { idiomaServidor } from "@/lib/app-idioma-servidor";
import PainelEquipe from "@/components/app/PainelEquipe";

export async function generateMetadata() {
  return { title: `${TEXTO_APP[await idiomaServidor()].novo.equipe.titulo} — Aura` };
}

export default function EquipePage() {
  return <PainelEquipe />;
}
