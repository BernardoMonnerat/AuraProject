"use client";

import { SantaHatAvatar, type SantaHatAvatarProps } from "@/components/ui/santa-hat-avatar";
import { GORRO } from "@/lib/natal-gorro";

/**
 * Qualquer foto ou símbolo redondo com o gorro da Aura: ele cai do alto, o pompom balança e o gorro acena quando o
 * mouse passa ou quando `nudge` aumenta. Sem foto, use `children`.
 */
export default function FotoComGorro(props: Omit<SantaHatAvatarProps, "hat">) {
  return (
    <SantaHatAvatar
      hat={(props.size ?? 40) > 120 ? GORRO.grande : GORRO.pequeno}
      hatAspect={GORRO.proporcao}
      hatAnchor={GORRO.ancora}
      tail={GORRO.ponta}
      hatAt={[0.5, 0.13]}
      hatScale={1.02}
      hatRotate={7}
      ring={false}
      {...props}
    />
  );
}

/** O "A" da Aura numa moeda escura, com o gorro: rosto da Aura nos chats do site. */
export function RostoAura({ size = 38, nudge = 0 }: { size?: number; nudge?: number }) {
  return (
    <FotoComGorro size={size} nudge={nudge} delay={600} aria-hidden="true" className="mt-2">
      <span className="grid h-full w-full place-items-center rounded-full bg-[radial-gradient(circle_at_35%_25%,#2d6b58,#0f3a2e_45%,#071a14)] ring-1 ring-white/20">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/marca/aura-a-64.png" alt="" width={size} height={size} className="h-[58%] w-[58%] translate-y-[12%] object-contain" draggable={false} />
      </span>
    </FotoComGorro>
  );
}
