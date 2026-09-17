import ProviderMark from "@/components/ui/ProviderMark";
import { providerInfo } from "@/lib/providers";
import { cn } from "@/lib/utils";

interface Props {
  provider: string;
  label?: string;
  className?: string;
  size?: "sm" | "md";
}

/** Quiet chip naming the provider behind an answer. Names are used descriptively only. */
export default function ProviderChip({ provider, label, className, size = "sm" }: Props) {
  const p = providerInfo(provider);
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full border border-line bg-white/[0.03] text-muted",
        size === "sm" ? "py-0.5 pl-0.5 pr-2 text-[11px]" : "py-1 pl-1 pr-3 text-sm text-text",
        className,
      )}
    >
      <ProviderMark provider={provider} size={size === "sm" ? 16 : 20} />
      {label ?? p.label}
    </span>
  );
}
