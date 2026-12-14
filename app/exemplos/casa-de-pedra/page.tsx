import type { Metadata } from "next";
import { Albert_Sans, Instrument_Serif } from "next/font/google";
import { StoneHouseScrollHero } from "@/components/ui/stone-house-scroll-hero";

/*
 * Site de exemplo do Aura Code ("Casa de Pedra"): aparece dentro da demonstração "A Aura em uso" da página inicial,
 * num iframe que a própria demonstração rola. Casa, lugar e textos são inventados. Fora do Google (noindex).
 * As fontes vêm do next/font (baixadas no build e servidas pelo próprio site).
 */

const albert = Albert_Sans({ subsets: ["latin"], weight: ["300", "400", "500", "600"], variable: "--font-albert", display: "swap" });
const instrument = Instrument_Serif({ subsets: ["latin"], weight: "400", variable: "--font-instrument", display: "swap" });

export const metadata: Metadata = {
  title: "Casa de Pedra (exemplo do Aura Code)",
  robots: { index: false, follow: false },
};

export default async function Page({ searchParams }: { searchParams: Promise<{ lang?: string; embed?: string }> }) {
  const sp = await searchParams;
  const lang = sp.lang === "pt" ? "pt" : "en";
  return (
    <div className={`${albert.variable} ${instrument.variable} w-full`}>
      {/* Dentro da demonstração, sem barra de rolagem: quem rola é a demonstração. */}
      {sp.embed === "1" && <style>{"html{scrollbar-width:none}html::-webkit-scrollbar{display:none}"}</style>}
      <StoneHouseScrollHero lang={lang} />
    </div>
  );
}
