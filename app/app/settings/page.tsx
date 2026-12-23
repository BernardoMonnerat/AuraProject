import { createClient } from "@/lib/supabase/server";
import SettingsActions from "./SettingsActions";
import Seguranca from "@/components/seguranca/Seguranca";
import { temSegundoFator } from "@/lib/segundo-fator";
import ConfigExtras from "@/components/app/ConfigExtras";
import CancelarAssinatura from "@/components/app/CancelarAssinatura";
import { Suspense } from "react";
import { TEXTO_APP } from "@/lib/app-texto";
import { idiomaServidor } from "@/lib/app-idioma-servidor";

export async function generateMetadata() {
  return { title: TEXTO_APP[await idiomaServidor()].titulos.config };
}

export default async function SettingsPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  // O plano e o uso aparecem em ConfigExtras (via /api/uso → planoDaConta, que confere status e vencimento).
  const t = TEXTO_APP[await idiomaServidor()];

  return (
    <div className="mx-auto max-w-2xl px-5 py-10">
      <h1 className="text-2xl font-semibold tracking-tightest">{t.config.titulo}</h1>

      <section className="mt-8 rounded-3xl border border-line bg-surface/40 p-5">
        <h2 className="text-sm font-medium text-muted">{t.config.conta}</h2>
        <p className="mt-2">{user!.email}</p>
        <p className="mt-1 text-sm text-muted">{t.config.entrouCom(user!.app_metadata?.provider ?? "email")}</p>
      </section>


      <Suspense>
        <ConfigExtras nome={String(user!.user_metadata?.full_name ?? user!.user_metadata?.name ?? "")} email={user!.email ?? ""} />
      </Suspense>

      <CancelarAssinatura />

      <Seguranca email={user!.email ?? ""} ligadaInicial={temSegundoFator(user)} />

      <section className="mt-4 rounded-3xl border border-line bg-surface/40 p-5">
        <h2 className="text-sm font-medium text-muted">{t.config.seusDados}</h2>
        <p className="mt-2 text-sm text-muted">
          {t.config.seusDadosTexto}
        </p>
        <SettingsActions email={user!.email ?? ""} />
      </section>
    </div>
  );
}
