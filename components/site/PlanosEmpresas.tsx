"use client";

import { dinheiro } from "@/lib/moedas";
import { destacar } from "@/components/ui/Destaque";
import { useState } from "react";
import { Building2, Check, Users, UsersRound } from "lucide-react";
import Button from "@/components/ui/Button";
import dynamic from "next/dynamic";
import type { Copy, Lang } from "@/lib/landing-copy";
import type { EmpresasTexto } from "@/lib/empresas-texto";
import { natalAtivo } from "@/lib/natal";
import { natalPlanos } from "@/lib/natal-planos";
import { EMPRESA_MIN_ASSENTOS, MAX_ASSENTOS, PRECOS, precoNormal, precoPorPessoa, reais, type Ciclo } from "@/lib/precos";

/**
 * Três planos para empresas. Equipe e Empresa são o Business com a quantidade de pessoas já marcada no checkout
 * (2 e 10); o preço por pessoa cai sozinho a partir de 10 (lib/precos.ts). Corporativo: e-mail de contato, se houver.
 */
/** A janela de pagamento só baixa quando a pessoa clica em assinar. */
const Checkout = dynamic(() => import("@/components/landing/Checkout"), { ssr: false });

export default function PlanosEmpresas({ t, tc, tp, calc, lang, contato }: { t: EmpresasTexto; tc: Copy["checkout"]; tp: Copy["pricing"]; calc: Copy["calc"]; lang: Lang; contato: string | null }) {
  const [ciclo, setCiclo] = useState<Ciclo>("anual");
  const [aberto, setAberto] = useState<number | null>(null);
  const cobrado = ciclo === "anual" ? t.cobradoAnual : t.cobradoMensal;
  const natal = natalAtivo() ? natalPlanos(lang) : null;
  const cartoes = [
    { id: "equipe", p: t.planos.equipe, selo: null as string | null, icone: Users, assentos: 2, preco: precoPorPessoa("business", ciclo, 2), antes: natal ? precoNormal("business", "mensal", 2) : ciclo === "anual" ? PRECOS.business.mensal : null, destaque: false },
    { id: "empresa", p: t.planos.empresa, selo: t.planos.empresa.selo as string | null, icone: UsersRound, assentos: EMPRESA_MIN_ASSENTOS, preco: precoPorPessoa("business", ciclo, EMPRESA_MIN_ASSENTOS), antes: natal ? precoNormal("business", "mensal", EMPRESA_MIN_ASSENTOS) : PRECOS.business[ciclo === "anual" ? "anualPorMes" : "mensal"], destaque: true },
  ];
  const corp = t.planos.corporativo;
  return (
    <section id="planos-empresas" className="scroll-mt-20 border-t border-line" aria-labelledby="planos-empresas-titulo">
      <div className="mx-auto max-w-content px-5 py-20 sm:py-24">
        <div className="text-center">
          <h2 id="planos-empresas-titulo" className="text-3xl font-semibold tracking-tight sm:text-4xl">{destacar(t.planosTitulo)}</h2>
          <p className="mx-auto mt-3 max-w-2xl text-muted">{t.planosSub}</p>
          <div role="radiogroup" className="mt-6 inline-flex rounded-full border border-line bg-surface p-1">
            {(["mensal", "anual"] as Ciclo[]).map((c) => (
              <button key={c} type="button" role="radio" aria-checked={ciclo === c} onClick={() => setCiclo(c)} className={`rounded-full px-4 py-1.5 text-sm transition-colors ${ciclo === c ? "bg-primary text-white" : "text-muted hover:text-text"}`}>
                {c === "mensal" ? t.mensal : t.anual}
              </button>
            ))}
          </div>
        </div>
        <div className="mt-10 grid gap-5 lg:grid-cols-3">
          {cartoes.map(({ id, p, selo, icone: Icone, assentos, preco, antes, destaque }) => (
            <div key={id} className={`relative flex flex-col rounded-3xl border p-6 ${destaque ? "border-primary bg-surface shadow-elev" : "border-line bg-surface/60"}`}>
              {selo && <span className="absolute -top-3 right-6 rounded-full bg-primary px-3 py-1 text-xs font-medium text-white">{selo}</span>}
              <p className="flex items-center gap-2 font-semibold"><Icone size={18} className="text-primary" aria-hidden="true" /> {p.nome}</p>
              <p className="mt-1 text-sm text-muted">{p.desc}</p>
              <div className="mt-5 flex flex-wrap items-baseline gap-x-1.5">
                {antes && antes > preco && <s className="text-lg text-muted decoration-[#f87171] decoration-2">{dinheiro(antes, lang)}</s>}
                <span className="text-4xl font-semibold tracking-tight">{dinheiro(preco, lang)}</span>
                <span className="text-sm text-muted">{t.porPessoa}</span>
              </div>
              <p className="mt-1 text-xs text-muted">{cobrado}</p>
              <ul className="mt-5 flex-1 space-y-2.5 text-sm">
                {p.itens.map((i) => (
                  <li key={i} className="flex gap-2"><Check size={16} className="mt-0.5 shrink-0 text-sky" aria-hidden="true" /> {i}</li>
                ))}
              </ul>
              <Button variant={destaque ? "primary" : "secondary"} onClick={() => setAberto(assentos)} className="mt-6 w-full">{p.cta}</Button>
            </div>
          ))}
          <div className="flex flex-col rounded-3xl border border-line bg-surface/60 p-6">
            <p className="flex items-center gap-2 font-semibold"><Building2 size={18} className="text-primary" aria-hidden="true" /> {corp.nome}</p>
            <p className="mt-1 text-sm text-muted">{corp.desc}</p>
            <p className="mt-5 text-4xl font-semibold tracking-tight">{corp.preco}</p>
            <p className="mt-1 text-xs text-muted">&nbsp;</p>
            <ul className="mt-5 flex-1 space-y-2.5 text-sm">
              {corp.itens.map((i) => (
                <li key={i} className="flex gap-2"><Check size={16} className="mt-0.5 shrink-0 text-sky" aria-hidden="true" /> {i}</li>
              ))}
            </ul>
            {contato ? (
              <Button variant="secondary" href={`mailto:${contato}?subject=${encodeURIComponent(`Aura ${corp.nome}`)}`} className="mt-6 w-full">{corp.cta}</Button>
            ) : (
              <Button variant="secondary" onClick={() => setAberto(MAX_ASSENTOS)} className="mt-6 w-full">{corp.ctaSemContato}</Button>
            )}
          </div>
        </div>
        <p className="mx-auto mt-6 max-w-2xl text-center text-sm text-muted">{t.economia}</p>
        {natal && <p className="mx-auto mt-2 max-w-2xl text-center text-xs text-muted">{natal.ate} {natal.renova}</p>}
      </div>
      {aberto !== null && <Checkout plano="business" cicloInicial={ciclo} t={tc} tp={tp} calc={calc} lang={lang} assentosIniciais={aberto} onClose={() => setAberto(null)} />}
    </section>
  );
}
