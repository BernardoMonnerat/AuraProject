import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { TEXTO_APP } from "@/lib/app-texto";
import { idiomaServidor } from "@/lib/app-idioma-servidor";
import { ProvedorIdioma } from "@/components/app/Idioma";
import AceitarConvite from "./AceitarConvite";
import AuraMark from "@/components/brand/AuraMark";

export const dynamic = "force-dynamic";
export const metadata = { title: "Convite — Aura", robots: { index: false } };

/** Link de convite da equipe Business. Sem conta: manda entrar e volta para cá. */
export default async function ConvitePage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  if (!/^[\w-]{20,64}$/.test(token)) redirect("/app");
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect(`/login?next=${encodeURIComponent(`/convite/${token}`)}`);
  const idioma = await idiomaServidor();
  const t = TEXTO_APP[idioma].novo.convite;
  return (
    <main className="mesh flex min-h-dvh items-center justify-center px-5">
      <div className="w-full max-w-md rounded-3xl border border-line bg-surface/70 p-7 text-center shadow-elev">
        <div className="flex justify-center">
          <AuraMark size={48} glow />
        </div>
        <h1 className="mt-5 text-xl font-semibold tracking-tightest">{t.titulo}</h1>
        <p className="mt-2 text-sm text-muted">{t.texto}</p>
        <ProvedorIdioma idioma={idioma}>
          <AceitarConvite token={token} />
        </ProvedorIdioma>
      </div>
    </main>
  );
}
