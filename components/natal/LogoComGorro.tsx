"use client";

import { SantaHatLogo, type SantaHatLogoProps } from "@/components/ui/santa-hat-logo";
import { GORRO } from "@/lib/natal-gorro";

/**
 * O símbolo da Aura num palco de neve: o gorro cai na ponta do "A". Passar o mouse inclina o gorro; clicar joga para o
 * alto. Ocupa o elemento pai, que precisa ter altura.
 */
export default function LogoComGorro({ alt, acao, ...resto }: { alt: string; acao: string } & Omit<SantaHatLogoProps, "src" | "hat" | "alt" | "actionLabel">) {
  return (
    <SantaHatLogo
      src="/natal/aura-a-neve.webp"
      hat={GORRO.grande}
      alt={alt}
      actionLabel={acao}
      hatAnchor={GORRO.ancora}
      hatTail={GORRO.pontaLogo}
      hatWidth={0.62}
      hatX={0.5}
      hatY={0.1}
      hatRotate={6}
      logoSize={0.44}
      logoBase={0.8}
      groundLight="rgb(244 250 247)"
      groundShade="rgb(150 190 174)"
      {...resto}
    />
  );
}
