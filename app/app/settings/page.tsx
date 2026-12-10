import { createClient } from "@/lib/supabase/server";
import { planFor } from "@/lib/plans";
import SettingsActions from "./SettingsActions";
import { TEXTO_APP } from "@/lib/app-texto";
import { idiomaServidor } from "@/lib/app-idioma-servidor";

export async function generateMetadata() {
  return { title: TEXTO_APP[await idiomaServidor()].titulos.config };
}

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
  const t = TEXTO_APP[await idiomaServidor()];

  return (
    <div className="mx-auto max-w-2xl px-5 py-10">
      <h1 className="text-2xl font-semibold tracking-tightest">{t.config.titulo}</h1>

      <section className="mt-8 rounded-3xl border border-line bg-surface/40 p-5">
        <h2 className="text-sm font-medium text-muted">{t.config.conta}</h2>
        <p className="mt-2">{user!.email}</p>
        <p className="mt-1 text-sm text-muted">{t.config.entrouCom(user!.app_metadata?.provider ?? "email")}</p>
      </section>

      <section className="mt-4 rounded-3xl border border-line bg-surface/40 p-5">
        <h2 className="text-sm font-medium text-muted">{t.config.planoUso}</h2>
        <p className="mt-2">
          {t.config.usoHoje(t.config.nomePlano[plan.label] ?? plan.label, usage?.requests ?? 0, plan.dailyRequests)}
        </p>
        <p className="mt-1 text-sm text-muted">
          {t.config.tokensHoje((usage?.prompt_tokens ?? 0) + (usage?.completion_tokens ?? 0))}
        </p>
      </section>

      <section className="mt-4 rounded-3xl border border-line bg-surface/40 p-5">
        <h2 className="text-sm font-medium text-muted">{t.config.seusDados}</h2>
        <p className="mt-2 text-sm text-muted">
          {t.config.seusDadosTexto}
        </p>
        <SettingsActions />
      </section>
    </div>
  );
}
