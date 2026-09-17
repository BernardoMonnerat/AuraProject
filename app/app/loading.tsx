import AuraMark from "@/components/brand/AuraMark";

/** Shown while a chat (or another app screen) is being loaded on the server. */
export default function AppLoading() {
  return (
    <div className="flex h-full items-center justify-center" aria-busy="true" aria-live="polite">
      <div className="flex items-center gap-3 text-sm text-muted">
        <AuraMark size={22} spinning />
        Loading…
      </div>
    </div>
  );
}
