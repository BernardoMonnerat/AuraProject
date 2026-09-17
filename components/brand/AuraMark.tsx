import { cn } from "@/lib/utils";

interface Props {
  size?: number;
  glow?: boolean;
  spinning?: boolean;
  className?: string;
}

/** The Aura symbol: a gradient ring — the layer around every model. */
export default function AuraMark({ size = 32, glow = false, spinning = false, className }: Props) {
  const thickness = Math.max(2, Math.round(size * 0.16));
  return (
    <span
      className={cn("relative inline-flex shrink-0 items-center justify-center", className)}
      style={{ width: size, height: size }}
      aria-hidden="true"
    >
      {glow && <span className="aura-glow aura-breathe absolute rounded-full" style={{ inset: -size * 0.35 }} />}
      <span className={cn("aura-ring absolute inset-0 rounded-full", spinning && "aura-spin")} />
      <span className="absolute rounded-full bg-bg" style={{ inset: thickness }} />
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
      <span className="absolute inset-0 rounded-full border border-white/[0.06]" />
      <span className="absolute rounded-full border border-white/[0.09]" style={{ inset: size * 0.14 }} />
      <span className="aura-glow absolute rounded-full opacity-70" style={{ inset: size * 0.22 }} />
      <AuraMark size={ring} spinning={active} />
    </span>
  );
}

export function AuraWordmark({ size = 16, className }: { size?: number; className?: string }) {
  return (
    <span className={cn("inline-flex items-center gap-2.5", className)}>
      <AuraMark size={size + 6} />
      <span className="font-semibold tracking-[0.2em]" style={{ fontSize: size }}>
        AURA
      </span>
    </span>
  );
}
