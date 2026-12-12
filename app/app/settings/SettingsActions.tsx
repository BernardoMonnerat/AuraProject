"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Download, Trash2, LogOut, Loader2 } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { limparDadosLocais } from "@/lib/limpar-local";
import { useT, useIdioma } from "@/components/app/Idioma";

export default function SettingsActions() {
  const router = useRouter();
  const t = useT();
  const idioma = useIdioma();
  const [busy, setBusy] = useState<"delete" | "signout" | null>(null);
  const [msg, setMsg] = useState<string | null>(null);

  async function signOut() {
    setBusy("signout");
    try {
      const supabase = createClient();
      await supabase.auth.signOut();
    } catch (err) {
      console.error("[aura] sign out failed", err);
    }
    limparDadosLocais();
    router.push("/");
    router.refresh();
  }

  async function deleteAccount() {
    if (!window.confirm(t.config.confirmarApagar)) return;
    setBusy("delete");
    setMsg(null);
    try {
      const res = await fetch("/api/account/delete", { method: "POST" });
      const j = await res.json().catch(() => ({}));
      if (!res.ok) {
        // A mensagem do servidor vem em inglês (error); algumas também vêm em português (erro), como a da assinatura no cartão.
        setMsg(idioma === "en" && typeof j?.error === "string" ? j.error : idioma !== "en" && typeof j?.erro === "string" ? j.erro : t.config.erroApagar);
        setBusy(null);
        return;
      }
      const supabase = createClient();
      await supabase.auth.signOut().catch(() => undefined); // the user no longer exists; just clear local state
      limparDadosLocais();
      router.push("/");
      router.refresh();
    } catch (err) {
      console.error("[aura] delete account failed", err);
      setMsg(t.config.erroServidor);
      setBusy(null);
    }
  }

  const btn = "inline-flex h-10 items-center gap-2 rounded-xl border border-ink/15 px-4 text-sm hover:bg-ink/[0.06] disabled:opacity-50";

  return (
    <div className="mt-4 flex flex-wrap gap-2">
      <a href="/api/account/export" className={btn}>
        <Download size={15} /> {t.config.exportar}
      </a>
      <button onClick={signOut} disabled={busy !== null} className={btn}>
        {busy === "signout" ? <Loader2 size={15} className="animate-spin" /> : <LogOut size={15} />} {t.config.sair}
      </button>
      <button onClick={deleteAccount} disabled={busy !== null} className={`${btn} border-red-400/30 text-red-300`}>
        {busy === "delete" ? <Loader2 size={15} className="animate-spin" /> : <Trash2 size={15} />} {t.config.apagarConta}
      </button>
      {msg && <p className="w-full text-sm text-red-300">{msg}</p>}
    </div>
  );
}
