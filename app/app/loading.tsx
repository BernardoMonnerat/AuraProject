import AuraMark from "@/components/brand/AuraMark";
import { TEXTO_APP } from "@/lib/app-texto";
import { idiomaServidor } from "@/lib/app-idioma-servidor";

/** Shown while a chat (or another app screen) is being loaded on the server. */
export default async function AppLoading() {
  const t = TEXTO_APP[await idiomaServidor()];
  return (
    <div className="flex h-full items-center justify-center" aria-busy="true" aria-live="polite">
      <div className="flex items-center gap-3 text-sm text-muted">
        <AuraMark size={22} spinning />
        {t.geral.carregando}
      </div>
    </div>
  );
}
