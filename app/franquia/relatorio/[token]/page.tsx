import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { AuraWordmark } from "@/components/brand/AuraMark";
import { createAdminClient } from "@/lib/supabase/admin";
import { relatorioPorToken } from "@/lib/empresa-relatorios";
import { CHAVES, formatar, nomeMes, type ChaveMetrica, type Metricas } from "@/lib/empresa-trafego";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Relatório da unidade", robots: { index: false, follow: false } };

const FUNIL: { id: keyof Metricas; nome: string }[] = [
  { id: "impressoes", nome: "Impressões" },
  { id: "cliques", nome: "Cliques" },
  { id: "leads", nome: "Leads" },
  { id: "mql", nome: "MQL" },
  { id: "sql", nome: "SQL" },
  { id: "vendas", nome: "Vendas" },
];

function variacao(c: (typeof CHAVES)[number], atual: number | null, antes: number | null) {
  if (atual === null || antes === null || antes === 0) return null;
  const v = atual / antes - 1;
  if (Math.abs(v) < 0.01) return { texto: "igual ao mês anterior", bom: null as boolean | null };
  const melhorou = c.melhor === "maior" ? v > 0 : v < 0;
  return { texto: `${v > 0 ? "+" : ""}${Math.round(v * 100)}% sobre o mês anterior`, bom: melhorou };
}

/**
 * Relatório de tráfego de um franqueado (2.21.0): link com token longo, sem login, fora do Google.
 * Só os números da própria unidade; a rede aparece como mediana e posição (nunca o número de outra unidade).
 */
export default async function Pagina({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const admin = createAdminClient();
  const r = admin ? await relatorioPorToken(admin, token) : null;
  if (!r) notFound();
  const d = r.dados;
  const a = d.atual;
  return (
    <main className="min-h-screen bg-bg px-5 py-10 text-text sm:py-14">
      <div className="mx-auto max-w-3xl">
        <header className="flex items-center justify-between gap-4">
          <AuraWordmark size={12} />
          <span className="text-xs text-muted">{r.equipe ?? "Relatório da rede"}</span>
        </header>
        <p className="mt-10 text-sm font-medium text-sky">Relatório de tráfego · {nomeMes(d.mes)}</p>
        <h1 className="mt-2 text-3xl font-semibold tracking-tight sm:text-4xl">{d.unidade}</h1>
        <p className="mt-2 text-sm text-muted">
          Números da sua unidade{d.rede > 1 ? `, comparados com a mediana das ${d.rede} unidades com campanha no mês` : ""}. A rede aparece só como mediana.
        </p>

        <section className="mt-8 grid grid-cols-2 gap-3 sm:grid-cols-4" aria-label="Resumo">
          {([["investimento", "Investimento"], ["leads", "Leads"], ["mql", "MQL"], ["vendas", "Vendas"]] as const).map(([k, nome]) => (
            <div key={k} className="rounded-2xl border border-line bg-surface p-4">
              <p className="text-xs text-muted">{nome}</p>
              <p className="mt-1 text-xl font-semibold sm:text-2xl">{formatar(k, a[k])}</p>
            </div>
          ))}
        </section>

        <section className="mt-8" aria-labelledby="indicadores">
          <h2 id="indicadores" className="text-lg font-semibold">Indicadores</h2>
          <div className="mt-3 divide-y divide-line overflow-hidden rounded-2xl border border-line bg-surface">
            {CHAVES.map((c) => {
              const v = a[c.id as ChaveMetrica];
              const med = d.mediana[c.id];
              const pos = d.posicao[c.id];
              const varia = variacao(c, v, d.anterior?.[c.id] ?? null);
              return (
                <div key={c.id} className="grid grid-cols-[1fr_auto] items-center gap-x-4 gap-y-1 px-4 py-3 sm:grid-cols-[1fr_0.8fr_1.5fr_1.2fr]">
                  <p className="text-sm font-medium">{c.nome}</p>
                  <p className="text-right text-lg font-semibold sm:text-left">{formatar(c.id, v)}</p>
                  <p className="text-xs text-muted">Mediana da rede: {med !== undefined ? formatar(c.id, med) : "–"}{pos ? ` · ${pos.lugar}º de ${pos.de}` : ""}</p>
                  <p className={`text-right text-xs sm:text-left ${varia?.bom === true ? "text-emerald-600 dark:text-emerald-400" : varia?.bom === false ? "text-red-600 dark:text-red-400" : "text-muted"}`}>{varia?.texto ?? ""}</p>
                </div>
              );
            })}
          </div>
        </section>

        {d.pontos.length > 0 && (
          <section className="mt-8 rounded-2xl border border-primary/30 bg-primary/[0.05] p-5" aria-labelledby="leitura">
            <h2 id="leitura" className="text-lg font-semibold">O que os números dizem</h2>
            <ul className="mt-3 space-y-2 text-sm leading-relaxed">
              {d.pontos.map((p) => (
                <li key={p} className="flex gap-2"><span aria-hidden="true" className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-primary" />{p}</li>
              ))}
            </ul>
          </section>
        )}

        <section className="mt-8" aria-labelledby="funil">
          <h2 id="funil" className="text-lg font-semibold">Do anúncio à venda</h2>
          <ol className="mt-3 grid grid-cols-3 gap-2 sm:grid-cols-6">
            {FUNIL.map((f) => (
              <li key={f.id} className="rounded-xl border border-line bg-surface px-3 py-2.5 text-center">
                <p className="text-[11px] text-muted">{f.nome}</p>
                <p className="mt-0.5 font-semibold">{formatar("leads", a[f.id] as number)}</p>
              </li>
            ))}
          </ol>
          <p className="mt-2 text-xs text-muted">MQL e SQL são contagens separadas, marcadas pela sua equipe.</p>
        </section>

        {d.porCanal.length > 1 && (
          <section className="mt-8" aria-labelledby="canais">
            <h2 id="canais" className="text-lg font-semibold">Por canal</h2>
            <div className="mt-3 overflow-x-auto rounded-2xl border border-line bg-surface">
              <table className="w-full min-w-[520px] text-sm">
                <thead className="text-left text-xs text-muted">
                  <tr>{["Canal", "Investimento", "Leads", "CPL", "MQL", "ROAS"].map((h) => <th key={h} className="px-4 py-2 font-medium">{h}</th>)}</tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {d.porCanal.map(({ canal, m }) => (
                    <tr key={canal}>
                      <td className="px-4 py-2 font-medium">{canal}</td>
                      <td className="px-4 py-2">{formatar("investimento", m.investimento)}</td>
                      <td className="px-4 py-2">{formatar("leads", m.leads)}</td>
                      <td className="px-4 py-2">{formatar("cpl", m.cpl)}</td>
                      <td className="px-4 py-2">{formatar("mql", m.mql)}</td>
                      <td className="px-4 py-2">{formatar("roas", m.roas)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        )}

        <footer className="mt-12 border-t border-line pt-5 text-xs leading-relaxed text-muted">
          Relatório gerado pela Aura com os resultados lançados pela franqueadora. CTR = cliques ÷ impressões · CPL = investimento ÷ leads ·
          ROAS = receita ÷ investimento · CAC = investimento ÷ vendas. Este link é só da sua unidade: não compartilhe fora da sua equipe.
        </footer>
      </div>
    </main>
  );
}
