"use client";

import { useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import Button from "@/components/ui/Button";
import { Loader2, Mail } from "lucide-react";
import { NEXT_COOKIE, safeNext, tipoFalhaAuth } from "@/lib/auth";
import { useIdioma, useT } from "@/components/app/Idioma";
import { TEXTO_SEGURANCA } from "@/lib/seguranca-texto";
import CampoCodigo from "@/components/seguranca/CampoCodigo";
import { conferirCodigoDoEmail } from "@/components/seguranca/conferir-app";

const RESEND_SECONDS = 60;
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export default function LoginForm() {
  const params = useSearchParams();
  const next = safeNext(params.get("next"));
  const reason = params.get("error");
  const t = useT();
  const ts = TEXTO_SEGURANCA[useIdioma()];

  const [email, setEmail] = useState("");
  const [state, setState] = useState<"idle" | "google" | "email" | "sent">("idle");
  const [error, setError] = useState<string | null>(reason ? (t.login.erros[reason] ?? t.login.erros.auth) : null);
  const [cooldown, setCooldown] = useState(0);
  const [codigo, setCodigo] = useState("");
  const [entrando, setEntrando] = useState(false);

  useEffect(() => {
    if (cooldown <= 0) return;
    const id = setTimeout(() => setCooldown((c) => c - 1), 1000);
    return () => clearTimeout(id);
  }, [cooldown]);

  const origin = () => window.location.origin;

  async function withGoogle() {
    setError(null);
    setState("google");
    try {
      const supabase = createClient();
      const { error } = await supabase.auth.signInWithOAuth({
        provider: "google",
        // Google returns to the same browser, so the destination can travel in the URL.
        options: { redirectTo: `${origin()}/auth/callback?next=${encodeURIComponent(next)}` },
      });
      if (error) {
        setError(t.login.falhas[tipoFalhaAuth(error.message)]);
        setState("idle");
      }
      // On success the browser navigates to Google; nothing else to do here.
    } catch (err) {
      setError(t.login.falhas[tipoFalhaAuth((err as Error)?.message ?? "")]);
      setState("idle");
    }
  }

  async function sendLink() {
    const address = email.trim().toLowerCase();
    if (!EMAIL.test(address)) {
      setError(t.login.emailInvalido);
      return;
    }
    setError(null);
    setState("email");
    try {
      // The magic link may be opened on another device, so the destination lives in a short-lived cookie,
      // not in the link. The link itself must have no query string (see README: email template).
      const secure = window.location.protocol === "https:" ? "; secure" : "";
      document.cookie = `${NEXT_COOKIE}=${encodeURIComponent(next)}; path=/; max-age=900; samesite=lax${secure}`;

      const supabase = createClient();
      const { error } = await supabase.auth.signInWithOtp({
        email: address,
        options: { emailRedirectTo: `${origin()}/auth/callback` },
      });
      if (error) {
        setError(t.login.falhas[tipoFalhaAuth(error.message)]);
        setState("idle");
        return;
      }
      setEmail(address);
      setCodigo("");
      setCooldown(RESEND_SECONDS);
      setState("sent");
    } catch (err) {
      setError(t.login.falhas[tipoFalhaAuth((err as Error)?.message ?? "")]);
      setState("idle");
    }
  }

  async function comCodigo(v: string) {
    if (entrando) return;
    setEntrando(true);
    setError(null);
    const r = await conferirCodigoDoEmail(email, v, next);
    if (r.destino) {
      window.location.assign(safeNext(r.destino)); // página inteira: o servidor já responde com a conta conectada
      return;
    }
    setError(ts.erros[r.erro ?? "rede"] ?? ts.erros.rede);
    setCodigo("");
    setEntrando(false);
  }

  function withEmail(e: React.FormEvent) {
    e.preventDefault();
    void sendLink();
  }

  if (state === "sent") {
    return (
      <div className="fade-in text-center">
        <Mail className="mx-auto text-primary" size={22} aria-hidden="true" />
        <p className="mt-3 font-medium">{t.login.confiraEmail}</p>
        <p className="mt-1 text-sm text-muted">
          {ts.login.texto} <span className="break-words text-text">{email}</span>.
        </p>
        <form className="mt-5 grid gap-3" onSubmit={(e) => { e.preventDefault(); if (codigo.length >= 6) void comCodigo(codigo); }}>
          <CampoCodigo rotulo={ts.login.campo} valor={codigo} mudar={setCodigo} completar={(v) => void comCodigo(v)} ocupado={entrando} erro={error} max={10} />
          <Button type="submit" size="lg" disabled={entrando || codigo.length < 6} className="w-full">
            {entrando && <Loader2 className="animate-spin" size={18} aria-hidden="true" />}
            {entrando ? ts.login.entrando : ts.login.entrar}
          </Button>
        </form>
        <p className="mt-4 text-xs text-muted">{ts.login.ouLink} {t.login.nadaLa}</p>
        <div className="mt-4 flex flex-col items-center gap-2 text-sm">
          <button
            onClick={() => void sendLink()}
            disabled={cooldown > 0}
            className="text-text underline disabled:cursor-not-allowed disabled:no-underline disabled:opacity-60"
          >
            {cooldown > 0 ? t.login.reenviarEm(cooldown) : t.login.reenviar}
          </button>
          <button onClick={() => { setState("idle"); setError(null); }} className="text-muted underline">
            {t.login.outroEmail}
          </button>
        </div>
      </div>
    );
  }

  const busy = state !== "idle";

  return (
    <div className="grid gap-3">
      {error && (
        <p role="alert" className="rounded-xl border border-red-400/30 bg-red-400/[0.06] px-3 py-2 text-sm text-red-700 dark:text-red-200">
          {error}
        </p>
      )}

      <Button variant="secondary" size="lg" onClick={withGoogle} disabled={busy} className="w-full">
        {state === "google" ? <Loader2 className="animate-spin" size={18} aria-hidden="true" /> : <GoogleGlyph />}
        {t.login.google}
      </Button>
      <Button variant="secondary" size="lg" disabled className="w-full" title={t.login.emBreve}>
        {t.login.apple}
        <span className="ml-1 rounded-full border border-line px-2 py-0.5 text-[10px] text-muted">{t.login.emBreve}</span>
      </Button>

      <div className="my-1 flex items-center gap-3 text-xs text-muted">
        <span className="h-px flex-1 bg-ink/10" />
        {t.login.ou}
        <span className="h-px flex-1 bg-ink/10" />
      </div>

      <form onSubmit={withEmail} className="grid gap-3" noValidate>
        <label htmlFor="email" className="sr-only">
          {t.login.email}
        </label>
        <input
          id="email"
          type="email"
          required
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder={t.login.emailPlaceholder}
          autoComplete="email"
          inputMode="email"
          disabled={busy}
          className="h-12 w-full rounded-xl border border-ink/15 bg-bg px-3.5 text-sm text-text placeholder:text-muted/70 focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/30 disabled:opacity-60"
        />
        <Button type="submit" size="lg" disabled={busy || !email.trim()} className="w-full">
          {state === "email" ? <Loader2 className="animate-spin" size={18} aria-hidden="true" /> : null}
          {state === "email" ? t.login.enviando : t.login.continuarEmail}
        </Button>
      </form>
      <p className="text-center text-xs text-muted/70">{ts.login.semSenha}</p>
    </div>
  );
}

function GoogleGlyph() {
  // Neutral "G" glyph drawn inline; not the official logo asset.
  return (
    <span
      className="flex h-5 w-5 items-center justify-center rounded-full border border-ink/20 text-[11px] font-semibold"
      aria-hidden="true"
    >
      G
    </span>
  );
}
