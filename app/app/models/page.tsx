import ProviderMark from "@/components/ui/ProviderMark";
import { MODELS, TRAIT_WORDS, LAST_VERIFIED, DISCLAIMER } from "@/lib/models";
import { fetchAvailableModelIds } from "@/lib/openrouter";

export const metadata = { title: "Minds — Aura" };

const TRAITS = ["speed", "reasoning", "coding", "cost", "context"] as const;

export default async function ModelsPage() {
  const available = await fetchAvailableModelIds();

  return (
    <div className="mx-auto max-w-content px-5 py-10">
      <h1 className="text-2xl font-semibold tracking-tightest">The minds behind Aura</h1>
      <p className="mt-2 max-w-2xl text-muted">
        Every model Aura can route to. Aura Auto picks among them per request; you can also choose one yourself. Traits are editorial descriptions, not benchmarks.
      </p>

      <div className="mt-8 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {MODELS.map((m) => {
          const status = available === null ? "unknown" : available.has(m.openRouterId) ? "available" : "missing";
          return (
            <div key={m.id} className="rounded-3xl border border-line bg-surface/40 p-5">
              <div className="flex items-center gap-3">
                <ProviderMark provider={m.provider} size={34} />
                <div className="min-w-0">
                  <h2 className="text-base font-medium leading-tight">{m.label}</h2>
                  <p className="text-xs text-muted">{m.providerLabel}</p>
                </div>
              </div>
              <p className="mt-3 text-sm text-text/85">{m.strength}</p>
              <p className="mt-1 text-sm text-muted">{m.description}</p>
              <dl className="mt-4 grid grid-cols-2 gap-x-4 gap-y-1.5 text-xs">
                {TRAITS.map((k) => (
                  <div key={k} className="flex justify-between border-b border-white/5 pb-1">
                    <dt className="capitalize text-muted">{k}</dt>
                    <dd>{TRAIT_WORDS[m.traits[k]]}</dd>
                  </div>
                ))}
              </dl>
              <div className="mt-4 flex items-center justify-between text-[11px]">
                <code className="truncate text-muted/70">{m.openRouterId}</code>
                <span className={status === "available" ? "text-emerald-300" : status === "missing" ? "text-amber-300" : "text-muted"}>
                  {status === "available" ? "Available" : status === "missing" ? "Check id" : "Unverified"}
                </span>
              </div>
            </div>
          );
        })}
      </div>

      <p className="mt-8 text-xs text-muted/70">
        Catalog last verified {LAST_VERIFIED}. {DISCLAIMER}
      </p>
    </div>
  );
}
