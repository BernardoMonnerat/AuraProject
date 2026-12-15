import { Suspense } from "react";
import AuraMark from "@/components/brand/AuraMark";
import { destacar } from "@/components/ui/Destaque";
import { ProvedorIdioma } from "@/components/app/Idioma";
import { TEXTO_APP } from "@/lib/app-texto";
import { idiomaServidor } from "@/lib/app-idioma-servidor";
import LoginForm from "./LoginForm";
import Moldura from "./Moldura";

export const metadata = { title: "Entrar" };

export default async function LoginPage() {
  const idioma = await idiomaServidor();
  const t = TEXTO_APP[idioma].login;
  return (
    <Moldura>
      <div className="flex justify-center">
        <AuraMark size={64} glow />
      </div>
      <div className="mt-6 text-center">
        <h1 className="text-[2.1rem] font-semibold leading-tight tracking-tightest">{destacar(t.boasVindas)}</h1>
        <p className="mt-2 text-muted">{t.entrarContinuar}</p>
      </div>
      <div className="mt-8">
        <ProvedorIdioma idioma={idioma}>
          <Suspense>
            <LoginForm />
          </Suspense>
        </ProvedorIdioma>
      </div>
      <p className="mt-6 text-center text-xs text-muted">{t.usoResponsavel}</p>
    </Moldura>
  );
}
