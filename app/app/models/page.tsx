import ProviderMark from "@/components/ui/ProviderMark";
import { MODELOS_TOP, LAST_VERIFIED } from "@/lib/models";
import { fetchAvailableModelIds } from "@/lib/openrouter";
import { TEXTO_APP } from "@/lib/app-texto";
import { idiomaServidor } from "@/lib/app-idioma-servidor";

export async function generateMetadata() {
  return { title: TEXTO_APP[await idiomaServidor()].titulos.modelos };
}

const TRAITS = ["speed", "reasoning", "coding", "cost", "context"] as const;

export default async function ModelsPage() {
  const available = await fetchAvailableModelIds();
  const t = TEXTO_APP[await idiomaServidor()];

  return (
    <div className="mx-auto max-w-content px-5 py-10">
      <h1 className="text-2xl font-semibold tracking-tightest">{t.modelos.titulo}</h1>
      <p className="mt-2 max-w-2xl text-muted">
        {t.modelos.intro}
      </p>

      <div className="mt-8 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {MODELOS_TOP.map((m) => {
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
              <p className="mt-3 text-sm text-text/85">{t.modelos.forca[m.id] ?? m.strength}</p>
              <p className="mt-1 text-sm text-muted">{t.modelos.descricao[m.id] ?? m.description}</p>
              <dl className="mt-4 grid grid-cols-2 gap-x-4 gap-y-1.5 text-xs">
                {TRAITS.map((k) => (
                  <div key={k} className="flex justify-between border-b border-ink/5 pb-1">
                    <dt className="capitalize text-muted">{t.modelos.atributo[k] ?? k}</dt>
                    <dd>{t.modelos.traco[m.traits[k]] ?? m.traits[k]}</dd>
                  </div>
                ))}
              </dl>
              <div className="mt-4 flex items-center justify-between text-[11px]">
                <code className="truncate text-muted">{m.openRouterId}</code>
                <span className={status === "available" ? "text-emerald-700 dark:text-emerald-300" : status === "missing" ? "text-amber-700 dark:text-amber-300" : "text-muted"}>
                  {status === "available" ? t.modelos.disponivel : status === "missing" ? t.modelos.conferirId : t.modelos.naoVerificado}
                </span>
              </div>
            </div>
          );
        })}
      </div>

      <p className="mt-8 text-xs text-muted">
        {t.modelos.verificadoEm(LAST_VERIFIED)} {t.modelos.aviso}
      </p>
    </div>
  );
}
