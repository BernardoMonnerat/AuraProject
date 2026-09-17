import { providerInfo } from "@/lib/providers";
import { cn } from "@/lib/utils";

interface Props {
  provider: string;
  size?: number;
  className?: string;
}

/**
 * A provider's mark: the official logo when one was added to /public/providers, otherwise a neutral monogram.
 * Never a hand-drawn imitation of a logo.
 */
export default function ProviderMark({ provider, size = 24, className }: Props) {
  const p = providerInfo(provider);
  if (p.officialLogo) {
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img
        src={`/providers/${p.id}.svg`}
        alt={p.label}
        width={size}
        height={size}
        className={cn("shrink-0 rounded-full object-contain", className)}
      />
    );
  }
  return (
    <span
      aria-hidden="true"
      className={cn("inline-flex shrink-0 select-none items-center justify-center rounded-full font-semibold ring-1", p.tone, className)}
      style={{ width: size, height: size, fontSize: Math.max(8, Math.round(size * 0.38)), letterSpacing: "0.02em" }}
    >
      {p.monogram}
    </span>
  );
}
