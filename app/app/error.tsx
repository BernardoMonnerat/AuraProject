"use client";

import { useEffect } from "react";
import { AlertTriangle } from "lucide-react";
import Button from "@/components/ui/Button";

/** Errors inside the app keep the sidebar; only the content area shows the message. */
export default function AppError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => {
    console.error("[aura] app error", error);
  }, [error]);

  return (
    <div className="flex h-full flex-col items-center justify-center px-5 text-center">
      <AlertTriangle size={22} className="text-red-300" aria-hidden="true" />
      <h1 className="mt-4 text-xl font-semibold tracking-[-0.02em]">This screen couldn’t load</h1>
      <p className="mt-2 max-w-sm text-sm text-muted">
        Try again, or start a new chat.{error.digest ? ` Reference: ${error.digest}.` : ""}
      </p>
      <div className="mt-6 flex gap-2">
        <Button onClick={reset}>Try again</Button>
        <Button variant="secondary" href="/app">
          New chat
        </Button>
      </div>
    </div>
  );
}
