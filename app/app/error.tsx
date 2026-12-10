"use client";

import { useEffect } from "react";
import { AlertTriangle } from "lucide-react";
import Button from "@/components/ui/Button";
import { useT } from "@/components/app/Idioma";

/** Errors inside the app keep the sidebar; only the content area shows the message. */
export default function AppError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  const t = useT();
  useEffect(() => {
    console.error("[aura] app error", error);
  }, [error]);

  return (
    <div className="flex h-full flex-col items-center justify-center px-5 text-center">
      <AlertTriangle size={22} className="text-red-300" aria-hidden="true" />
      <h1 className="mt-4 text-xl font-semibold tracking-[-0.02em]">{t.telaErro.titulo}</h1>
      <p className="mt-2 max-w-sm text-sm text-muted">
        {t.telaErro.texto}{error.digest ? t.telaErro.referencia(error.digest) : ""}
      </p>
      <div className="mt-6 flex gap-2">
        <Button onClick={reset}>{t.telaErro.tentarDeNovo}</Button>
        <Button variant="secondary" href="/app">
          {t.telaErro.novoChat}
        </Button>
      </div>
    </div>
  );
}
