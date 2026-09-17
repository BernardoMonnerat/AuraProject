import { Check } from "lucide-react";
import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { PLANS } from "@/lib/plans";

export const metadata = { title: "Upgrade — Aura" };

const TIERS = [
  { id: "free", name: "Free", price: "R$0", items: [`${PLANS.free.dailyRequests} requests per day`, "Aura Auto", "Compare (basic)", "Premium models during Early Access"] },
  { id: "pro", name: "Pro", price: "Coming soon", items: ["More usage", "Premium models", "Compare Mode", "Longer context", "Priority access"] },
  { id: "business", name: "Business", price: "Coming soon", items: ["Team workspace", "Shared chats", "Usage controls", "Business integrations"] },
];

export default async function UpgradePage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  const { data: sub } = await supabase.from("subscriptions").select("plan").eq("user_id", user!.id).maybeSingle();
  const current = sub?.plan ?? "free";

  return (
    <div className="mx-auto max-w-content px-5 py-10">
      <h1 className="text-2xl font-semibold tracking-tightest">Plans</h1>
      <p className="mt-2 text-muted">Aura is free while we learn. Paid plans will open to early-access members first.</p>
      <div className="mt-8 grid gap-4 lg:grid-cols-3">
        {TIERS.map((t) => (
          <div key={t.id} className={t.id === current ? "rounded-3xl border border-primary/40 bg-surface p-6 shadow-glow" : "rounded-3xl border border-line bg-surface/40 p-6"}>
            <div className="flex items-baseline justify-between">
              <h2 className="text-lg font-medium">{t.name}</h2>
              <span className={t.price === "Coming soon" ? "text-sm text-muted" : "text-xl font-semibold"}>{t.price}</span>
            </div>
            {t.id === current && <p className="mt-1 text-xs text-primary">Your current plan</p>}
            <ul className="mt-5 space-y-2 text-sm">
              {t.items.map((i) => (
                <li key={i} className="flex items-center gap-2">
                  <Check size={15} className="text-primary" aria-hidden="true" /> {i}
                </li>
              ))}
            </ul>
            {t.id !== "free" && (
              <Link href="/#early-access" className="mt-6 inline-flex h-10 w-full items-center justify-center rounded-xl border border-white/[0.12] text-sm transition-colors hover:bg-white/[0.06]">
                Notify me
              </Link>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}
