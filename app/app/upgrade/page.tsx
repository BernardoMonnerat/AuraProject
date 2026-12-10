import { Check } from "lucide-react";
import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { PLANS } from "@/lib/plans";
import { TEXTO_APP } from "@/lib/app-texto";
import { idiomaServidor } from "@/lib/app-idioma-servidor";

export async function generateMetadata() {
  return { title: TEXTO_APP[await idiomaServidor()].titulos.upgrade };
}

const TIERS = [
  { id: "free", price: "R$0" },
  { id: "pro", price: null },
  { id: "business", price: null },
] as const;

export default async function UpgradePage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  const { data: sub } = await supabase.from("subscriptions").select("plan").eq("user_id", user!.id).maybeSingle();
  const current = sub?.plan ?? "free";
  const tx = TEXTO_APP[await idiomaServidor()];

  return (
    <div className="mx-auto max-w-content px-5 py-10">
      <h1 className="text-2xl font-semibold tracking-tightest">{tx.upgrade.titulo}</h1>
      <p className="mt-2 text-muted">{tx.upgrade.intro}</p>
      <div className="mt-8 grid gap-4 lg:grid-cols-3">
        {TIERS.map((t) => {
          const p = tx.upgrade.planos[t.id];
          const price = t.price ?? tx.upgrade.emBreve;
          return (
          <div key={t.id} className={t.id === current ? "rounded-3xl border border-primary/40 bg-surface p-6 shadow-glow" : "rounded-3xl border border-line bg-surface/40 p-6"}>
            <div className="flex items-baseline justify-between">
              <h2 className="text-lg font-medium">{p.nome}</h2>
              <span className={t.price === null ? "text-sm text-muted" : "text-xl font-semibold"}>{price}</span>
            </div>
            {t.id === current && <p className="mt-1 text-xs text-primary">{tx.upgrade.planoAtual}</p>}
            <ul className="mt-5 space-y-2 text-sm">
              {p.itens(PLANS.free.dailyRequests).map((i) => (
                <li key={i} className="flex items-center gap-2">
                  <Check size={15} className="text-primary" aria-hidden="true" /> {i}
                </li>
              ))}
            </ul>
            {t.id !== "free" && (
              <Link href="/#early-access" className="mt-6 inline-flex h-10 w-full items-center justify-center rounded-xl border border-ink/[0.12] text-sm transition-colors hover:bg-ink/[0.06]">
                {tx.upgrade.avisar}
              </Link>
            )}
          </div>
          );
        })}
      </div>
    </div>
  );
}
