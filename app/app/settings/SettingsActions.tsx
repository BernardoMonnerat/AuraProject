"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Download, Trash2, LogOut, Loader2 } from "lucide-react";
import { createClient } from "@/lib/supabase/client";

export default function SettingsActions() {
  const router = useRouter();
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
    router.push("/");
    router.refresh();
  }

  async function deleteAccount() {
    if (!window.confirm("Delete your account and all chats permanently? This cannot be undone.")) return;
    setBusy("delete");
    setMsg(null);
    try {
      const res = await fetch("/api/account/delete", { method: "POST" });
      const j = await res.json().catch(() => ({}));
      if (!res.ok) {
        setMsg(typeof j?.error === "string" ? j.error : "Could not delete the account. Try again later.");
        setBusy(null);
        return;
      }
      const supabase = createClient();
      await supabase.auth.signOut().catch(() => undefined); // the user no longer exists; just clear local state
      router.push("/");
      router.refresh();
    } catch (err) {
      console.error("[aura] delete account failed", err);
      setMsg("Could not reach the server. Check your connection and try again.");
      setBusy(null);
    }
  }

  const btn = "inline-flex h-10 items-center gap-2 rounded-xl border border-white/15 px-4 text-sm hover:bg-white/[0.06] disabled:opacity-50";

  return (
    <div className="mt-4 flex flex-wrap gap-2">
      <a href="/api/account/export" className={btn}>
        <Download size={15} /> Export my data
      </a>
      <button onClick={signOut} disabled={busy !== null} className={btn}>
        {busy === "signout" ? <Loader2 size={15} className="animate-spin" /> : <LogOut size={15} />} Sign out
      </button>
      <button onClick={deleteAccount} disabled={busy !== null} className={`${btn} border-red-400/30 text-red-300`}>
        {busy === "delete" ? <Loader2 size={15} className="animate-spin" /> : <Trash2 size={15} />} Delete account
      </button>
      {msg && <p className="w-full text-sm text-red-300">{msg}</p>}
    </div>
  );
}
