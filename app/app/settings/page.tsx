import { createClient } from "@/lib/supabase/server";
import { planFor } from "@/lib/plans";
import SettingsActions from "./SettingsActions";

export const metadata = { title: "Settings — Aura" };

export default async function SettingsPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  const uid = user!.id;
  const today = new Date().toISOString().slice(0, 10);
  const [{ data: sub }, { data: usage }] = await Promise.all([
    supabase.from("subscriptions").select("plan").eq("user_id", uid).maybeSingle(),
    supabase.from("usage").select("requests, prompt_tokens, completion_tokens").eq("user_id", uid).eq("day", today).maybeSingle(),
  ]);
  const plan = planFor(sub?.plan);

  return (
    <div className="mx-auto max-w-2xl px-5 py-10">
      <h1 className="text-2xl font-semibold tracking-tightest">Settings</h1>

      <section className="mt-8 rounded-3xl border border-line bg-surface/40 p-5">
        <h2 className="text-sm font-medium text-muted">Account</h2>
        <p className="mt-2">{user!.email}</p>
        <p className="mt-1 text-sm text-muted">Signed in with {user!.app_metadata?.provider ?? "email"}.</p>
      </section>

      <section className="mt-4 rounded-3xl border border-line bg-surface/40 p-5">
        <h2 className="text-sm font-medium text-muted">Plan and usage</h2>
        <p className="mt-2">
          {plan.label} plan. Today: {usage?.requests ?? 0} of {plan.dailyRequests} requests.
        </p>
        <p className="mt-1 text-sm text-muted">
          Tokens today: {(usage?.prompt_tokens ?? 0) + (usage?.completion_tokens ?? 0)} (when reported by the provider).
        </p>
      </section>

      <section className="mt-4 rounded-3xl border border-line bg-surface/40 p-5">
        <h2 className="text-sm font-medium text-muted">Your data</h2>
        <p className="mt-2 text-sm text-muted">
          You can download everything Aura stores about you, or delete your account and all its data.
        </p>
        <SettingsActions />
      </section>
    </div>
  );
}
