"use client";

import { useCallback, useState } from "react";
import { useRouter } from "next/navigation";
import { Download, Trash2, LogOut, Loader2 } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { limparDadosLocais } from "@/lib/limpar-local";
import { useT, useIdioma } from "@/components/app/Idioma";
import ConfirmarIdentidade from "@/components/seguranca/ConfirmarIdentidade";

export default function SettingsActions({ email }: { email: string }) {
  const router = useRouter();
  const t = useT();
  const idioma = useIdioma();
  const [busy, setBusy] = useState<"delete" | "signout" | "export" | null>(null);
  const [msg, setMsg] = useState<string | null>(null);
  // Apagar e baixar pedem identidade recente: o servidor recusa e a janela "confirme que é você" abre, depois a ação segue.
  const [confirmar, setConfirmar] = useState<{ porApp: boolean; seguir: () => void } | null>(null);
  const fecharConfirmar = useCallback(() => setConfirmar(null), []);

  async function pedirIdentidade(seguir: () => void) {
    const { data } = await createClient().auth.mfa.listFactors().catch(() => ({ data: null }));
    setConfirmar({ porApp: (data?.totp.length ?? 0) > 0, seguir });
    setBusy(null);
  }

  async function exportar() {
    setBusy("export");
    setMsg(null);
    try {
      const r = await fetch("/api/account/export", { cache: "no-store" });
      if (r.status === 403) return void (await pedirIdentidade(() => void exportar()));
      if (!r.ok) throw new Error(String(r.status));
      const url = URL.createObjectURL(await r.blob());
      const a = document.createElement("a");
      a.href = url;
      a.download = `aura-${new Date().toISOString().slice(0, 10)}.json`;
      a.click();
      URL.revokeObjectURL(url);
    } catch {
      setMsg(t.config.erroServidor);
    }
    setBusy(null);
  }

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

  async function deleteAccount(jaConfirmou = false) {
    if (!jaConfirmou && !window.confirm(t.config.confirmarApagar)) return;
    setBusy("delete");
    setMsg(null);
    try {
      const res = await fetch("/api/account/delete", { method: "POST" });
      const j = await res.json().catch(() => ({}));
      if (j?.codigo === "confirmar_identidade") return void (await pedirIdentidade(() => void deleteAccount(true)));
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
      <button onClick={() => void exportar()} disabled={busy !== null} className={btn}>
        {busy === "export" ? <Loader2 size={15} className="animate-spin" /> : <Download size={15} />} {t.config.exportar}
      </button>
      <button onClick={signOut} disabled={busy !== null} className={btn}>
        {busy === "signout" ? <Loader2 size={15} className="animate-spin" /> : <LogOut size={15} />} {t.config.sair}
      </button>
      <button onClick={() => void deleteAccount()} disabled={busy !== null} className={`${btn} border-red-400/40 text-red-700 dark:text-red-300`}>
        {busy === "delete" ? <Loader2 size={15} className="animate-spin" /> : <Trash2 size={15} />} {t.config.apagarConta}
      </button>
      {msg && <p role="alert" className="w-full text-sm text-red-700 dark:text-red-300">{msg}</p>}
      {confirmar && (
        <ConfirmarIdentidade
          porApp={confirmar.porApp}
          email={email}
          fechar={fecharConfirmar}
          pronto={() => {
            const { seguir } = confirmar;
            setConfirmar(null);
            seguir();
          }}
        />
      )}
    </div>
  );
}
