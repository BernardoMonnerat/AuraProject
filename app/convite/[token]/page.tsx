import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { TEXTO_APP } from "@/lib/app-texto";
import { idiomaServidor } from "@/lib/app-idioma-servidor";
import { ProvedorIdioma } from "@/components/app/Idioma";
import AceitarConvite from "./AceitarConvite";
import AuraMark from "@/components/brand/AuraMark";

export const dynamic = "force-dynamic";
export const metadata = { title: "Convite", robots: { index: false } };

/** Link de convite da equipe Business. Sem conta: manda entrar e volta para cá. Convite vencido (7 dias) ou usado não mostra o botão. */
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

  // Confere o convite antes de mostrar o botão (a rota /api/equipe/aceitar confere de novo ao aceitar).
  let problema: "convite" | "vencido" | null = null;
  const admin = createAdminClient();
  if (admin) {
    const { data: m, error } = await admin.from("equipe_membros").select("convite_expira").eq("convite_token", token).eq("status", "convidado").maybeSingle();
    if (!error) {
      if (!m) problema = "convite";
      else if (!m.convite_expira || new Date(m.convite_expira).getTime() <= Date.now()) problema = "vencido";
    }
  }
  return (
    <main className="mesh flex min-h-dvh items-center justify-center px-5">
      <div className="w-full max-w-md rounded-3xl border border-line bg-surface/70 p-7 text-center shadow-elev">
        <div className="flex justify-center">
          <AuraMark size={48} glow />
        </div>
        <h1 className="mt-5 text-xl font-semibold tracking-tightest">{t.titulo}</h1>
        <p className="mt-2 text-sm text-muted">{t.texto}</p>
        {problema ? (
          <p className="mt-6 text-sm text-red-300">{t.erros[problema]}</p>
        ) : (
          <ProvedorIdioma idioma={idioma}>
            <AceitarConvite token={token} />
          </ProvedorIdioma>
        )}
      </div>
    </main>
  );
}
