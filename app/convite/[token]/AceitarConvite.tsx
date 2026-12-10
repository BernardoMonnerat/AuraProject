"use client";

import { useState } from "react";
import Link from "next/link";
import { CheckCircle2, Loader2 } from "lucide-react";
import { useT } from "@/components/app/Idioma";

export default function AceitarConvite({ token }: { token: string }) {
  const t = useT().novo.convite;
  const [estado, setEstado] = useState<"idle" | "enviando" | "ok" | "erro">("idle");
  const [erro, setErro] = useState("");

  async function aceitar() {
    setEstado("enviando");
    const r = await fetch("/api/equipe/aceitar", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ token }) }).catch(() => null);
    const j = r ? await r.json().catch(() => ({})) : {};
    if (r?.ok) setEstado("ok");
    else {
      setErro(t.erros[j?.erro] ?? t.erros.falhou);
      setEstado("erro");
    }
  }

  if (estado === "ok")
    return (
      <div className="mt-6">
        <p className="flex items-center justify-center gap-2 text-sm text-primary">
          <CheckCircle2 size={16} /> {t.ok}
        </p>
        <Link href="/app" className="mt-4 inline-flex h-11 w-full items-center justify-center rounded-xl bg-aura-gradient text-sm font-medium text-white">
          {t.abrir}
        </Link>
      </div>
    );
  return (
    <div className="mt-6">
      <button onClick={aceitar} disabled={estado === "enviando"} className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-aura-gradient text-sm font-medium text-white disabled:opacity-50">
        {estado === "enviando" && <Loader2 size={15} className="animate-spin" />} {t.aceitar}
      </button>
      {estado === "erro" && <p className="mt-3 text-sm text-red-300">{erro}</p>}
    </div>
  );
}
