import { cn } from "@/lib/utils";
import Gorro from "@/components/natal/Gorro";

interface Props {
  size?: number;
  glow?: boolean;
  spinning?: boolean;
  className?: string;
}

/**
 * Símbolo da Aura: o "A" com brilho criado pelo designer do Guilherme (public/marca).
 * "spinning" virou um pulso suave, para indicar que a Aura está pensando.
 */
export default function AuraMark({ size = 32, glow = false, spinning = false, className }: Props) {
  const arquivo = size > 96 ? "/marca/aura-a-512.webp" : size > 32 ? "/marca/aura-a-192.webp" : "/marca/aura-a-64.png";
  return (
    <span
      className={cn("relative inline-flex shrink-0 items-center justify-center", className)}
      style={{ width: size, height: size }}
      aria-hidden="true"
    >
      {glow && <span className="aura-glow aura-breathe absolute rounded-full" style={{ inset: -size * 0.35 }} />}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={arquivo}
        alt=""
        width={size}
        height={size}
        draggable={false}
        className={cn("relative h-full w-full select-none object-contain", spinning && "aura-pulso")}
      />
      {/* Versão de Natal: gorro na ponta do "A". */}
      {size >= 18 && <Gorro className="absolute left-[34%] top-[-17%] w-[62%] rotate-[10deg]" />}
    </span>
  );
}

/**
 * The core: the ring plus two faint orbits. Used where Aura "is" — the empty chat, the hero, the synthesis panel.
 */
export function AuraCore({ size = 96, className, active = false }: { size?: number; className?: string; active?: boolean }) {
  const ring = Math.round(size * 0.42);
  return (
    <span className={cn("relative inline-flex shrink-0 items-center justify-center", className)} style={{ width: size, height: size }} aria-hidden="true">
      <span className="absolute inset-0 rounded-full border border-ink/[0.06]" />
      <span className="absolute rounded-full border border-ink/[0.09]" style={{ inset: size * 0.14 }} />
      <span className="aura-glow absolute rounded-full opacity-70" style={{ inset: size * 0.22 }} />
      <AuraMark size={ring} spinning={active} />
    </span>
  );
}

export function AuraWordmark({ size = 16, className }: { size?: number; className?: string }) {
  return (
    <span className={cn("inline-flex items-center gap-2.5", className)} aria-label="Aura">
      <AuraMark size={Math.round(size * 1.75)} />
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src="/marca/aura-nome.png" alt="" className="aura-nome select-none" style={{ height: Math.round(size * 0.78), width: "auto" }} draggable={false} />
    </span>
  );
}
