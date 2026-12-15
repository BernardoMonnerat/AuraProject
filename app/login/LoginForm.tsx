"use client";

import { useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import Button from "@/components/ui/Button";
import { ArrowRight, Loader2, Mail } from "lucide-react";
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

      <form onSubmit={withEmail} className="grid gap-3" noValidate>
        <label htmlFor="email" className="sr-only">
          {t.login.email}
        </label>
        <div className="relative">
          <Mail size={18} className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-muted" aria-hidden="true" />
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
            className="h-12 w-full rounded-xl border border-ink/15 bg-surface/90 pl-11 pr-3.5 text-[15px] text-text placeholder:text-muted/70 focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/30 disabled:opacity-60"
          />
        </div>
        <Button type="submit" size="lg" disabled={busy || !email.trim()} className="w-full">
          {state === "email" ? <Loader2 className="animate-spin" size={18} aria-hidden="true" /> : null}
          {state === "email" ? t.login.enviando : t.login.continuarEmail}
          {state !== "email" && <ArrowRight size={17} aria-hidden="true" />}
        </Button>
      </form>
      <p className="text-center text-xs text-muted">{ts.login.semSenha}</p>
      <div className="my-1 flex items-center gap-3 text-xs text-muted">
        <span className="h-px flex-1 bg-ink/10" />
        {t.login.ou}
        <span className="h-px flex-1 bg-ink/10" />
      </div>

      <Button variant="secondary" size="lg" onClick={withGoogle} disabled={busy} className="w-full bg-surface/90">
        {state === "google" ? <Loader2 className="animate-spin" size={18} aria-hidden="true" /> : <GoogleGlyph />}
        {t.login.google}
      </Button>
      <Button variant="secondary" size="lg" disabled className="w-full bg-surface/90" title={t.login.emBreve}>
        {t.login.apple}
        <span className="ml-1 rounded-full border border-line px-2 py-0.5 text-[10px] text-muted">{t.login.emBreve}</span>
      </Button>
    </div>
  );
}

/** "G" do Google, como pedem as regras do botão de entrar com Google. */
function GoogleGlyph() {
  return (
    <svg viewBox="0 0 24 24" className="h-5 w-5" aria-hidden="true">
      <path fill="#4285F4" d="M21.6 12.2c0-.7-.1-1.4-.2-2H12v3.9h5.4a4.6 4.6 0 0 1-2 3v2.6h3.3c1.9-1.8 2.9-4.4 2.9-7.5Z" />
      <path fill="#34A853" d="M12 22c2.7 0 5-.9 6.7-2.4l-3.3-2.6c-.9.6-2.1 1-3.4 1a5.9 5.9 0 0 1-5.5-4.1H3.1v2.7A10 10 0 0 0 12 22Z" />
      <path fill="#FBBC05" d="M6.5 13.9a6 6 0 0 1 0-3.8V7.4H3.1a10 10 0 0 0 0 9.2l3.4-2.7Z" />
      <path fill="#EA4335" d="M12 6c1.5 0 2.8.5 3.9 1.5l2.9-2.9A9.8 9.8 0 0 0 3.1 7.4l3.4 2.7A5.9 5.9 0 0 1 12 6Z" />
    </svg>
  );
}
