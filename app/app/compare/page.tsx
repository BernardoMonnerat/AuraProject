import { Suspense } from "react";
import CompareView from "@/components/app/CompareView";
import { TEXTO_APP } from "@/lib/app-texto";
import { idiomaServidor } from "@/lib/app-idioma-servidor";

export async function generateMetadata() {
  return { title: TEXTO_APP[await idiomaServidor()].titulos.comparar };
}

export default function ComparePage() {
  return (
    <Suspense>
      <CompareView />
    </Suspense>
  );
}
