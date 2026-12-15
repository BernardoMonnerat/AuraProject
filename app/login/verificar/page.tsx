import type { Metadata } from "next";
import { redirect } from "next/navigation";
import AuraMark from "@/components/brand/AuraMark";
import { ProvedorIdioma } from "@/components/app/Idioma";
import { createClientDoLogin } from "@/lib/supabase/server";
import { idiomaServidor } from "@/lib/app-idioma-servidor";
import { safeNext } from "@/lib/auth";
import { faltaSegundoFator } from "@/lib/segundo-fator";
import VerificarForm from "./VerificarForm";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Entrar", robots: { index: false, follow: false } };

/** Segunda etapa do login: quem ligou a verificação digita o código do aplicativo (ou um de recuperação). */
export default async function VerificarPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const bruto = (await searchParams).next;
  const next = safeNext(Array.isArray(bruto) ? bruto[0] : bruto);
  const supabase = await createClientDoLogin();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect(`/login?next=${encodeURIComponent(next)}`);
  if (!faltaSegundoFator(user, (await supabase.auth.getSession()).data.session?.access_token)) redirect(next);

  return (
    <main className="mesh relative flex min-h-dvh items-center overflow-hidden justify-center px-5">
      <div className="natal-luzes pointer-events-none !absolute inset-x-0 top-0 h-11" aria-hidden="true" />
      <div className="w-full max-w-md rounded-3xl border border-line bg-surface/70 p-7 shadow-elev">
        <div className="flex justify-center">
          <AuraMark size={48} glow />
        </div>
        <ProvedorIdioma idioma={await idiomaServidor()}>
          <VerificarForm next={next} />
        </ProvedorIdioma>
      </div>
    </main>
  );
}
