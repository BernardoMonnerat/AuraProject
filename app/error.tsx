"use client";

import { useEffect } from "react";
import AuraMark from "@/components/brand/AuraMark";
import Button from "@/components/ui/Button";

/** Catches render errors on public pages. Users see this instead of the Next.js error overlay. */
export default function ErrorPage({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => {
    console.error("[aura] page error", error);
  }, [error]);

  return (
    <main className="flex min-h-dvh flex-col items-center justify-center px-5 text-center">
      <AuraMark size={48} />
      <h1 className="mt-6 text-2xl font-semibold tracking-[-0.02em]">Something went wrong</h1>
      <p className="mt-2 max-w-sm text-sm text-muted">
        Aura hit an unexpected error. Nothing you did caused this.
        {error.digest ? ` Reference: ${error.digest}.` : ""}
      </p>
      <div className="mt-6 flex gap-2">
        <Button onClick={reset}>Try again</Button>
        <Button variant="secondary" href="/">
          Back to home
        </Button>
      </div>
    </main>
  );
}
