"use client";

import { useState } from "react";
import Button from "@/components/ui/Button";
import { Loader2, Check } from "lucide-react";
import { LANDING } from "@/lib/landing-copy";

const field =
  "h-12 w-full rounded-xl border border-white/[0.12] bg-bg px-3.5 text-[15px] text-text placeholder:text-muted/60 focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/30 disabled:opacity-60";

export default function Waitlist() {
  const w = LANDING.waitlist;
  const [state, setState] = useState<"idle" | "loading" | "done" | "error">("idle");
  const [error, setError] = useState<string | null>(null);

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    setState("loading");
    const form = new FormData(e.currentTarget);
    const payload = Object.fromEntries(form.entries());
    try {
      const res = await fetch("/api/waitlist", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const j = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(typeof j?.error === "string" ? j.error : "Something went wrong. Try again.");
        setState("error");
        return;
      }
      setState("done");
    } catch {
      setError("Could not reach the server. Check your connection and try again.");
      setState("error");
    }
  }

  const busy = state === "loading";

  return (
    <section id="early-access" className="scroll-mt-20 border-t border-line bg-surface/30">
      <div className="mx-auto max-w-content px-5 py-20 sm:py-28">
        <div className="mx-auto max-w-xl">
          <h2 className="text-3xl font-semibold tracking-tightest sm:text-4xl">{w.title}</h2>
          <p className="mt-4 text-[17px] text-muted">{w.body}</p>

          {state === "done" ? (
            <div className="fade-in mt-8 flex items-start gap-3 rounded-2xl border border-primary/40 bg-primary/10 p-5" role="status">
              <Check className="mt-0.5 text-primary" size={18} aria-hidden="true" />
              <div>
                <p className="font-medium">{w.done}</p>
                <p className="mt-1 text-sm text-muted">{w.doneBody}</p>
              </div>
            </div>
          ) : (
            <form onSubmit={onSubmit} className="mt-8 grid gap-4">
              {/* Honeypot: hidden from people and screen readers; bots fill it and /api/waitlist silently drops them. */}
              <div aria-hidden="true" className="absolute -left-[10000px] top-auto h-px w-px overflow-hidden">
                <label>
                  Website
                  <input name="website" type="text" tabIndex={-1} autoComplete="off" defaultValue="" />
                </label>
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                <label className="grid gap-1.5 text-sm">
                  <span className="text-muted">{w.fields.name}</span>
                  <input name="name" required maxLength={120} className={field} autoComplete="name" disabled={busy} />
                </label>
                <label className="grid gap-1.5 text-sm">
                  <span className="text-muted">{w.fields.email}</span>
                  <input name="email" type="email" required maxLength={200} className={field} autoComplete="email" inputMode="email" disabled={busy} />
                </label>
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                <label className="grid gap-1.5 text-sm">
                  <span className="text-muted">{w.fields.whatsapp}</span>
                  <input name="whatsapp" inputMode="tel" maxLength={40} className={field} placeholder="+55 11 99999-9999" autoComplete="tel" disabled={busy} />
                </label>
                <label className="grid gap-1.5 text-sm">
                  <span className="text-muted">{w.fields.use}</span>
                  <select name="main_use" className={field} defaultValue="" disabled={busy}>
                    <option value="" disabled>
                      Select
                    </option>
                    {w.uses.map((u) => (
                      <option key={u} value={u}>
                        {u}
                      </option>
                    ))}
                  </select>
                </label>
              </div>
              {error && (
                <p role="alert" className="text-sm text-red-300">
                  {error}
                </p>
              )}
              <Button type="submit" size="lg" disabled={busy} className="mt-2">
                {busy ? <Loader2 className="animate-spin" size={18} aria-hidden="true" /> : null}
                {busy ? "Sending…" : w.cta}
              </Button>
              <p className="text-xs text-muted/80">We only use this to contact you about Aura. No spam.</p>
            </form>
          )}
        </div>
      </div>
    </section>
  );
}
