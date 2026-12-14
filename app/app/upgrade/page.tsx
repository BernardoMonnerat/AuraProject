import { createClient } from "@/lib/supabase/server";
import { TEXTO_APP } from "@/lib/app-texto";
import { idiomaServidor } from "@/lib/app-idioma-servidor";
import { COPY } from "@/lib/landing-copy";
import { planoDaConta } from "@/lib/plano-conta";
import Planos from "@/components/landing/Planos";

export async function generateMetadata() {
  return { title: TEXTO_APP[await idiomaServidor()].titulos.upgrade };
}

/** Assinar de dentro do app: os mesmos planos e a mesma compra do site (Pix ou cartão), com o plano atual destacado. */
export default async function UpgradePage() {
  const lang = await idiomaServidor();
  const tx = TEXTO_APP[lang];
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  const atual = user ? (await planoDaConta(supabase, user.id)).id : "visitante";
  return (
    <div className="h-full overflow-y-auto">
      <div className="mx-auto max-w-content px-5 pt-10">
        <h1 className="text-2xl font-semibold tracking-tightest">{tx.upgrade.titulo}</h1>
        <p className="mt-2 text-muted">
          {tx.novo.config.plano}: <span className="font-medium text-text">{tx.novo.planos[atual] ?? atual}</span>
        </p>
      </div>
      <Planos t={COPY[lang].pricing} tc={COPY[lang].checkout} calc={COPY[lang].calc} lang={lang} />
    </div>
  );
}
