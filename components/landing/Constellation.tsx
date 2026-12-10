import ProviderMark from "@/components/ui/ProviderMark";
import { AuraCore } from "@/components/brand/AuraMark";
import { PROVIDERS } from "@/lib/providers";
import type { Provider } from "@/lib/models";

/**
 * The constellation: Aura at the center, the minds on two orbits, light travelling inward.
 * SVG draws orbits, links and pulses; HTML draws the nodes so text and marks stay crisp.
 * Coordinates are in a 600×600 space and positioned as percentages.
 */
const SIZE = 600;
const C = SIZE / 2;

type Node = { provider: Provider; r: number; angle: number; pulse: string; float: string };

const NODES: Node[] = [
  // Órbita de dentro fica longe do rótulo "AURA" (logo abaixo do núcleo): nada entre 60° e 120° perto do centro.
  { provider: "openai", r: 150, angle: -150, pulse: "orbit-d1", float: "orbit-f1" },
  { provider: "anthropic", r: 150, angle: -30, pulse: "orbit-d2", float: "orbit-f2" },
  { provider: "google", r: 165, angle: 90, pulse: "orbit-d3", float: "orbit-f3" },
  { provider: "xai", r: 238, angle: -90, pulse: "orbit-d4", float: "orbit-f4" },
  { provider: "meta", r: 238, angle: 30, pulse: "orbit-d5", float: "orbit-f1" },
  { provider: "mistral", r: 238, angle: 150, pulse: "orbit-d6", float: "orbit-f3" },
];

function pos(r: number, angle: number) {
  const a = (angle * Math.PI) / 180;
  return { x: C + r * Math.cos(a), y: C + r * Math.sin(a) };
}

export default function Constellation({ className = "", label = "Aura" }: { className?: string; label?: string }) {
  return (
    <div className={`relative mx-auto aspect-square w-full max-w-[560px] ${className}`} aria-label={label} role="img">
      <svg viewBox={`0 0 ${SIZE} ${SIZE}`} className="absolute inset-0 h-full w-full overflow-visible">
        <defs>
          <radialGradient id="aura-field" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="#2563EB" stopOpacity="0.24" />
            <stop offset="45%" stopColor="#38BDF8" stopOpacity="0.08" />
            <stop offset="100%" stopColor="#2563EB" stopOpacity="0" />
          </radialGradient>
        </defs>

        <circle cx={C} cy={C} r={270} fill="url(#aura-field)" />
        <circle cx={C} cy={C} r={150} className="orbit-ring" />
        <circle cx={C} cy={C} r={238} className="orbit-ring" strokeDasharray="2 6" />

        {NODES.map((n) => {
          const p = pos(n.r, n.angle);
          // Straight link from the node to the edge of the core, pulse travels the same path inward.
          const edge = pos(64, n.angle);
          const d = `M ${p.x} ${p.y} L ${edge.x} ${edge.y}`;
          return (
            <g key={n.provider}>
              <path d={d} className="orbit-link" />
              <path d={d} pathLength={100} className={`orbit-pulse ${n.pulse}`} />
            </g>
          );
        })}
      </svg>

      {/* Core */}
      <div className="absolute left-1/2 top-1/2 flex -translate-x-1/2 -translate-y-1/2 flex-col items-center">
        <AuraCore size={132} />
        <span className="mt-1 text-[11px] font-semibold tracking-[0.3em] text-text/90">AURA</span>
      </div>

      {/* Minds */}
      {NODES.map((n) => {
        const p = pos(n.r, n.angle);
        const info = PROVIDERS[n.provider];
        return (
          <div
            key={n.provider}
            className={`orbit-float ${n.float} absolute -translate-x-1/2 -translate-y-1/2`}
            style={{ left: `${(p.x / SIZE) * 100}%`, top: `${(p.y / SIZE) * 100}%` }}
          >
            <div className="flex items-center gap-2 rounded-full border border-ink/[0.12] bg-[rgb(var(--node-bg)/0.92)] py-1.5 pl-1.5 pr-3 shadow-elev backdrop-blur">
              <ProviderMark provider={n.provider} size={22} />
              <span className="text-[13px] font-medium leading-none text-text">{info.family}</span>
            </div>
          </div>
        );
      })}
    </div>
  );
}
