import type { Metadata } from "next";
import { redirect } from "next/navigation";
import Moldura from "../Moldura";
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
    <Moldura>
      <div className="w-full rounded-3xl border border-line bg-surface/80 p-6 sm:p-7 shadow-elev">
        <div className="flex justify-center">
          <AuraMark size={48} glow />
        </div>
        <ProvedorIdioma idioma={await idiomaServidor()}>
          <VerificarForm next={next} />
        </ProvedorIdioma>
      </div>
    </Moldura>
  );
}
