import { destacar } from "@/components/ui/Destaque";
import { Check, Minus, X } from "lucide-react";
import type { Copy } from "@/lib/landing-copy";

/** Tabela comparativa em HTML de verdade (buscadores e IAs leem tabelas muito bem). */
export default function Tabela({ t }: { t: Copy["table"] }) {
  const icone = (v: string) =>
    v === "sim" ? <Check size={16} className="text-sky" aria-hidden="true" /> : v === "nao" ? <X size={16} className="text-muted/60" aria-hidden="true" /> : <Minus size={16} className="text-muted" aria-hidden="true" />;

  return (
    <section className="mx-auto max-w-content px-5 py-20 sm:py-24" aria-labelledby="tabela-titulo">
      <h2 id="tabela-titulo" className="text-center text-3xl font-semibold tracking-tight sm:text-4xl">
        {destacar(t.title)}
      </h2>
      <div className="mt-10 overflow-x-auto rounded-2xl border border-line">
        <table className="w-full min-w-[560px] text-sm">
          <thead>
            <tr className="border-b border-line bg-surface/60">
              {t.cols.map((c, i) => (
                <th key={i} scope="col" className={`px-4 py-3.5 text-left font-medium ${i === 1 ? "text-sky" : "text-muted"}`}>
                  {c}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {t.rows.map((r) => (
              <tr key={r.label} className="border-b border-line last:border-0">
                <th scope="row" className="px-4 py-3.5 text-left font-normal text-text">
                  {r.label}
                </th>
                {r.v.map((v, i) => (
                  <td key={i} className={`px-4 py-3.5 ${i === 0 ? "bg-primary/[0.06]" : ""}`}>
                    <span className="inline-flex items-center gap-2 text-muted">
                      {icone(v)}
                      <span className={i === 0 ? "font-medium text-text" : ""}>{t.labels[v]}</span>
                    </span>
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}
