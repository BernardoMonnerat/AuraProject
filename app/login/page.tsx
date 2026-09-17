import { Suspense } from "react";
import Link from "next/link";
import AuraMark, { AuraWordmark } from "@/components/brand/AuraMark";
import ProviderMark from "@/components/ui/ProviderMark";
import { CONSTELLATION } from "@/lib/providers";
import LoginForm from "./LoginForm";

export const metadata = { title: "Sign in — Aura" };

export default function LoginPage() {
  return (
    <main className="grid min-h-dvh lg:grid-cols-[1.05fr_1fr]">
      {/* Statement */}
      <section className="mesh relative hidden flex-col justify-between overflow-hidden border-r border-line p-10 lg:flex">
        <Link href="/" aria-label="Aura home">
          <AuraWordmark size={13} />
        </Link>
        <div className="max-w-md">
          <h2 className="text-4xl font-semibold leading-[1.02] tracking-tightest">
            One AI.
            <br />
            Multiple minds.
          </h2>
          <p className="mt-5 text-[17px] leading-relaxed text-muted">
            Ask once. Aura chooses, compares and combines the best models for every task.
          </p>
          <div className="mt-8 flex items-center gap-2">
            {CONSTELLATION.map((p) => (
              <ProviderMark key={p} provider={p} size={26} />
            ))}
          </div>
        </div>
        <p className="text-xs text-muted/70">Aura is an independent product and is not affiliated with the AI providers shown.</p>
      </section>

      {/* Form */}
      <section className="flex flex-col items-center justify-center px-5 py-12">
        <div className="w-full max-w-sm">
          <div className="flex flex-col items-center text-center">
            <AuraMark size={52} glow />
            <h1 className="mt-6 text-2xl font-semibold tracking-tightest">Welcome to Aura</h1>
            <p className="mt-2 text-sm text-muted">Sign in to continue.</p>
          </div>
          <div className="mt-8 rounded-3xl border border-line bg-surface/50 p-5 sm:p-6">
            <Suspense>
              <LoginForm />
            </Suspense>
          </div>
          <p className="mt-6 text-center text-xs text-muted/80">
            By continuing you agree to use Aura responsibly.{" "}
            <Link href="/" className="underline underline-offset-2 hover:text-text">
              Back to home
            </Link>
          </p>
        </div>
      </section>
    </main>
  );
}
