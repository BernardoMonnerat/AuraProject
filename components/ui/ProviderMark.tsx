import { providerInfo } from "@/lib/providers";
import { cn } from "@/lib/utils";

interface Props {
  provider: string;
  size?: number;
  className?: string;
  /**
   * Mostra o símbolo da IA (public/providers/<id>.svg) mesmo com `officialLogo: false`.
   * Usado onde o nome já aparece ao lado (faixa "As mentes que trabalham para você"), por isso a imagem fica sem alt.
   */
  logo?: boolean;
}

/**
 * A provider's mark: the official logo when one was added to /public/providers (or `logo` is passed),
 * otherwise a neutral monogram. Never a hand-drawn imitation of a logo.
 * The logo sits on a white disc: some marks are black (GPT, Grok) and would vanish on the dark theme.
 */
export default function ProviderMark({ provider, size = 24, className, logo }: Props) {
  const p = providerInfo(provider);
  if (p.officialLogo || (logo && p.id !== "openrouter")) {
    const icone = Math.round(size * 0.62);
    return (
      <span
        className={cn("inline-flex shrink-0 items-center justify-center rounded-full bg-white ring-1 ring-black/10", className)}
        style={{ width: size, height: size }}
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={`/providers/${p.id}.svg`} alt={logo ? "" : p.label} width={icone} height={icone} className="object-contain" />
      </span>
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
