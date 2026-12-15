import { Suspense } from "react";
import LogoComGorro from "@/components/natal/LogoComGorro";
import { natalTexto } from "@/lib/natal-texto";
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
      <div className="-mt-12 h-[160px] w-full">
        <LogoComGorro alt="Aura" acao={natalTexto(idioma).gorro} ground={false} snow={0} logoSize={0.46} logoBase={0.94} />
      </div>
      <div className="mt-3 text-center">
        <h1 className="text-[2.1rem] font-semibold leading-tight tracking-tightest">{destacar(t.boasVindas)}</h1>
        <p className="mt-2 text-muted">{t.entrarContinuar}</p>
      </div>
      <div className="mt-6">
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
