import { Suspense } from "react";
import Link from "next/link";
import { AuraWordmark } from "@/components/brand/AuraMark";
import ProviderMark from "@/components/ui/ProviderMark";
import { CONSTELLATION } from "@/lib/providers";
import LogoComGorro from "@/components/natal/LogoComGorro";
import Neve from "@/components/natal/Neve";
import Paisagem from "@/components/natal/Paisagem";
import LoginForm from "./LoginForm";
import { ProvedorIdioma } from "@/components/app/Idioma";
import { TEXTO_APP } from "@/lib/app-texto";
import { natalTexto } from "@/lib/natal-texto";
import { idiomaServidor } from "@/lib/app-idioma-servidor";

export const metadata = { title: "Entrar" };

export default async function LoginPage() {
  const idioma = await idiomaServidor();
  const t = TEXTO_APP[idioma];
  return (
    <main className="relative grid min-h-dvh lg:grid-cols-[1.05fr_1fr]">
      <div className="natal-luzes pointer-events-none absolute inset-x-0 top-0 z-10 h-11" aria-hidden="true" />
      <Neve tela />
      {/* Statement */}
      <section className="mesh natal-ramo-direita relative hidden flex-col justify-between overflow-hidden border-r border-line p-10 lg:flex">
        <Link href="/" aria-label={t.login.inicio}>
          <AuraWordmark size={13} />
        </Link>
        <div className="max-w-md">
          <h2 className="text-4xl font-semibold leading-[1.02] tracking-tightest">
            {t.login.slogan1}
            <br />
            {t.login.slogan2}
          </h2>
          <p className="mt-5 text-[17px] leading-relaxed text-muted">
            {t.login.texto}
          </p>
          <div className="mt-8 flex items-center gap-2">
            {CONSTELLATION.map((p) => (
              <ProviderMark key={p} provider={p} size={26} />
            ))}
          </div>
        </div>
        <div className="!absolute inset-x-0 bottom-0"><Paisagem /></div>
        <p className="relative max-w-[15rem] text-xs text-text/80">{t.login.aviso}</p>
      </section>

      {/* Form */}
      <section className="flex flex-col items-center justify-center px-5 py-12">
        <div className="w-full max-w-sm">
          <div className="flex flex-col items-center text-center">
            <div className="-mt-10 h-[190px] w-full">
              <LogoComGorro alt="Aura" acao={natalTexto(idioma).gorro} ground={false} snow={0} logoSize={0.46} logoBase={0.94} />
            </div>
            <h1 className="mt-6 text-2xl font-semibold tracking-tightest">{t.login.boasVindas}</h1>
            <p className="mt-2 text-sm text-muted">{t.login.entrarContinuar}</p>
          </div>
          <div className="mt-8 rounded-3xl border border-line bg-surface/50 p-5 sm:p-6">
            <ProvedorIdioma idioma={idioma}>
              <Suspense>
                <LoginForm />
              </Suspense>
            </ProvedorIdioma>
          </div>
          <p className="mt-6 text-center text-xs text-muted/80">
            {t.login.usoResponsavel}{" "}
            <Link href="/" className="underline underline-offset-2 hover:text-text">
              {t.login.voltarInicio}
            </Link>
          </p>
        </div>
      </section>
    </main>
  );
}
