"use client";

import { useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import Button from "@/components/ui/Button";
import { Loader2, Mail } from "lucide-react";
import { NEXT_COOKIE, safeNext, LOGIN_ERROR_MESSAGES, friendlyAuthMessage } from "@/lib/auth";

const RESEND_SECONDS = 60;
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export default function LoginForm() {
  const params = useSearchParams();
  const next = safeNext(params.get("next"));
  const reason = params.get("error");

  const [email, setEmail] = useState("");
  const [state, setState] = useState<"idle" | "google" | "email" | "sent">("idle");
  const [error, setError] = useState<string | null>(reason ? (LOGIN_ERROR_MESSAGES[reason] ?? LOGIN_ERROR_MESSAGES.auth) : null);
  const [cooldown, setCooldown] = useState(0);

  useEffect(() => {
    if (cooldown <= 0) return;
    const t = setTimeout(() => setCooldown((c) => c - 1), 1000);
    return () => clearTimeout(t);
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
        setError(friendlyAuthMessage(error.message));
        setState("idle");
      }
      // On success the browser navigates to Google; nothing else to do here.
    } catch (err) {
      setError(friendlyAuthMessage((err as Error)?.message ?? ""));
      setState("idle");
    }
  }

  async function sendLink() {
    const address = email.trim().toLowerCase();
    if (!EMAIL.test(address)) {
      setError("That email address doesn't look right.");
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
        setError(friendlyAuthMessage(error.message));
        setState("idle");
        return;
      }
      setEmail(address);
      setCooldown(RESEND_SECONDS);
      setState("sent");
    } catch (err) {
      setError(friendlyAuthMessage((err as Error)?.message ?? ""));
      setState("idle");
    }
  }

  function withEmail(e: React.FormEvent) {
    e.preventDefault();
    void sendLink();
  }

  if (state === "sent") {
    return (
      <div className="fade-in text-center">
        <Mail className="mx-auto text-primary" size={22} aria-hidden="true" />
        <p className="mt-3 font-medium">Check your email</p>
        <p className="mt-1 text-sm text-muted">
          We sent a sign-in link to <span className="text-text">{email}</span>. It works once and expires after a short while.
        </p>
        <p className="mt-3 text-xs text-muted/80">Nothing there? Check spam, or resend below.</p>
        {error && <p className="mt-3 text-sm text-red-300">{error}</p>}
        <div className="mt-4 flex flex-col items-center gap-2 text-sm">
          <button
            onClick={() => void sendLink()}
            disabled={cooldown > 0}
            className="text-text underline disabled:cursor-not-allowed disabled:no-underline disabled:opacity-60"
          >
            {cooldown > 0 ? `Resend link in ${cooldown}s` : "Resend link"}
          </button>
          <button onClick={() => { setState("idle"); setError(null); }} className="text-muted underline">
            Use a different email
          </button>
        </div>
      </div>
    );
  }

  const busy = state !== "idle";

  return (
    <div className="grid gap-3">
      {error && (
        <p role="alert" className="rounded-xl border border-red-400/30 bg-red-400/[0.06] px-3 py-2 text-sm text-red-200">
          {error}
        </p>
      )}

      <Button variant="secondary" size="lg" onClick={withGoogle} disabled={busy} className="w-full">
        {state === "google" ? <Loader2 className="animate-spin" size={18} aria-hidden="true" /> : <GoogleGlyph />}
        Continue with Google
      </Button>
      <Button variant="secondary" size="lg" disabled className="w-full" title="Coming soon">
        Continue with Apple
        <span className="ml-1 rounded-full border border-line px-2 py-0.5 text-[10px] text-muted">Coming soon</span>
      </Button>

      <div className="my-1 flex items-center gap-3 text-xs text-muted">
        <span className="h-px flex-1 bg-white/10" />
        or
        <span className="h-px flex-1 bg-white/10" />
      </div>

      <form onSubmit={withEmail} className="grid gap-3" noValidate>
        <label htmlFor="email" className="sr-only">
          Email
        </label>
        <input
          id="email"
          type="email"
          required
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="you@company.com"
          autoComplete="email"
          inputMode="email"
          disabled={busy}
          className="h-12 w-full rounded-xl border border-white/15 bg-bg px-3.5 text-sm text-text placeholder:text-muted/70 focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/30 disabled:opacity-60"
        />
        <Button type="submit" size="lg" disabled={busy || !email.trim()} className="w-full">
          {state === "email" ? <Loader2 className="animate-spin" size={18} aria-hidden="true" /> : null}
          {state === "email" ? "Sending link…" : "Continue with email"}
        </Button>
      </form>
      <p className="text-center text-xs text-muted/70">We’ll email you a sign-in link. No password needed.</p>
    </div>
  );
}

function GoogleGlyph() {
  // Neutral "G" glyph drawn inline; not the official logo asset.
  return (
    <span
      className="flex h-5 w-5 items-center justify-center rounded-full border border-white/20 text-[11px] font-semibold"
      aria-hidden="true"
    >
      G
    </span>
  );
}
