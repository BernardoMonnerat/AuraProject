"use client";

import { useEffect, useState } from "react";
import { Loader2, Lock } from "lucide-react";
import { useIdioma } from "@/components/app/Idioma";
import { STUDIO_TEXTO } from "@/lib/studio-texto";

type Mes = { mes: string; receitaCentavos: number; custoCentavos: number; taxasCentavos: number; lucroCentavos: number; vendidos: number; usados: number; vencidos: number; videos: number; falhas: number };
type Dados = { dolar: number; meses: Mes[]; assinantes: { plano: string; mensal: number; anual: number; combo: number }[]; porModelo: { modelo: string; videos: number }[] };

const brl = (c: number) => (c / 100).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });

/** Painel do dono do Studio: quanto entrou, quanto a IA custou e o lucro, mês a mês. */
export default function PainelStudio() {
  const t = STUDIO_TEXTO[useIdioma()].app;
  const [dados, setDados] = useState<Dados | null>(null);
  const [negado, setNegado] = useState(false);
  useEffect(() => {
    fetch("/api/studio/painel", { cache: "no-store" })
      .then(async (r) => (r.ok ? setDados(await r.json()) : setNegado(true)))
      .catch(() => setNegado(true));
  }, []);

  if (negado)
    return (
      <div className="grid h-full place-items-center p-6 text-center text-sm text-muted">
        <div><Lock size={22} className="mx-auto" /><p className="mt-2">{t.painelSoDono}</p></div>
      </div>
    );
  if (!dados) return <div className="grid h-full place-items-center"><Loader2 className="animate-spin text-muted" /></div>;

  const celula = "px-3 py-2 text-right tabular-nums";
  return (
    <div className="h-full overflow-y-auto p-5 sm:p-8">
      <h1 className="text-xl font-semibold tracking-tight">Studio · painel de custos</h1>
      <p className="mt-1 text-sm text-muted">
        Custo da IA em reais = dólar ({dados.dolar.toLocaleString("pt-BR")}) × 1,14 (folga e IOF). Taxas = 10,99% do que entrou (Mercado Pago e impostos). Valores estimados.
      </p>

      <div className="mt-6 overflow-x-auto rounded-2xl border border-line">
        <table className="w-full text-sm">
          <thead className="bg-ink/[0.04] text-xs text-muted">
            <tr>
              <th className="px-3 py-2 text-left">Mês</th><th className={celula}>Entrou</th><th className={celula}>Custo IA</th><th className={celula}>Taxas</th><th className={celula}>Lucro</th>
              <th className={celula}>Créditos vendidos</th><th className={celula}>Usados</th><th className={celula}>Vencidos</th><th className={celula}>Clipes</th><th className={celula}>Falhas</th>
            </tr>
          </thead>
          <tbody>
            {dados.meses.map((m) => (
              <tr key={m.mes} className="border-t border-line">
                <td className="px-3 py-2">{m.mes.split("-").reverse().join("/")}</td>
                <td className={celula}>{brl(m.receitaCentavos)}</td><td className={celula}>{brl(m.custoCentavos)}</td><td className={celula}>{brl(m.taxasCentavos)}</td>
                <td className={`${celula} font-semibold ${m.lucroCentavos < 0 ? "text-red-500" : "text-emerald-600 dark:text-emerald-400"}`}>{brl(m.lucroCentavos)}</td>
                <td className={celula}>{m.vendidos}</td><td className={celula}>{m.usados}</td><td className={celula}>{m.vencidos}</td><td className={celula}>{m.videos}</td>
                <td className={celula}>{m.videos ? `${Math.round((m.falhas / m.videos) * 100)}%` : "-"}</td>
              </tr>
            ))}
            {!dados.meses.length && <tr><td colSpan={10} className="px-3 py-6 text-center text-muted">Nenhum movimento ainda.</td></tr>}
          </tbody>
        </table>
      </div>

      <div className="mt-6 grid gap-4 md:grid-cols-2">
        <div className="rounded-2xl border border-line p-4">
          <h2 className="font-medium">Assinantes ativos</h2>
          <table className="mt-2 w-full text-sm">
            <thead className="text-xs text-muted"><tr><th className="py-1 text-left">Plano</th><th className="py-1 text-right">Mensal</th><th className="py-1 text-right">Anual</th><th className="py-1 text-right">Combinado</th></tr></thead>
            <tbody>{dados.assinantes.map((a) => <tr key={a.plano} className="border-t border-line"><td className="py-1.5">{a.plano}</td><td className="py-1.5 text-right">{a.mensal}</td><td className="py-1.5 text-right">{a.anual}</td><td className="py-1.5 text-right">{a.combo}</td></tr>)}</tbody>
          </table>
        </div>
        <div className="rounded-2xl border border-line p-4">
          <h2 className="font-medium">Clipes prontos por IA (6 meses)</h2>
          <ul className="mt-2 space-y-1.5 text-sm">
            {dados.porModelo.map((m) => <li key={m.modelo} className="flex justify-between border-t border-line pt-1.5"><span>{m.modelo}</span><span className="tabular-nums">{m.videos}</span></li>)}
            {!dados.porModelo.length && <li className="text-muted">Nenhum clipe ainda.</li>}
          </ul>
        </div>
      </div>
    </div>
  );
}
