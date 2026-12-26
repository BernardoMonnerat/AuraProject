"use client";

/**
 * Planos separados por produto (2.16.0, pedido do Gui em 25/12): Studio sozinho, Code sozinho e Empresas.
 * A aba "Aura" (chat com todas as IAs) continua em Planos.tsx. Só preços que já existem no código:
 * PLANOS_STUDIO e PACOTE_STUDIO (lib/studio.ts), PACOTES_CODE e PRECO_EMPRESA (lib/precos.ts).
 */
import { converter, dinheiro, moedaDe, mostrar } from "@/lib/moedas";
import { useState } from "react";
import { Check, Package, Star } from "lucide-react";
import Button from "@/components/ui/Button";
import CompraStudio, { type ProdutoStudio } from "@/components/studio/CompraStudio";
import { EMPRESA_MIN_ASSENTOS, PACOTES_CODE, PRECO_EMPRESA, reais, type Ciclo } from "@/lib/precos";
import { creditosDaImagem, modeloImagem, MESES_PAGOS_NO_ANUAL, PACOTE_STUDIO, PLANOS_STUDIO, videosPorCreditos } from "@/lib/studio";
import { base, type Lang } from "@/lib/idiomas";
import { caminho } from "@/lib/rotas";
import type { Copy } from "@/lib/landing-copy";

type P = Copy["pricing"]["produtos"];
const f = (s: string, v: Record<string, string | number>) => s.replace(/\{(\w+)\}/g, (_, k) => String(v[k] ?? ""));

function Itens({ itens }: { itens: string[] }) {
  return (
    <ul className="mt-5 flex flex-1 flex-col gap-2.5 text-sm">
      {itens.map((x) => (
        <li key={x} className="flex items-start gap-2">
          <Check className="mt-0.5 h-4 w-4 shrink-0 text-sky" aria-hidden="true" />
          <span>{x}</span>
        </li>
      ))}
    </ul>
  );
}

function Cartao({ destaque, selo, children }: { destaque?: boolean; selo?: string; children: React.ReactNode }) {
  return (
    <li className={`relative flex w-[84%] shrink-0 snap-center flex-col rounded-2xl p-6 text-left md:w-auto ${destaque ? "border-2 border-primary bg-surface shadow-glow max-md:order-first" : "card"}`}>
      {destaque && selo && (
        <div className="absolute right-0 top-0 flex items-center gap-1 rounded-bl-xl rounded-tr-xl bg-primary px-2.5 py-1 text-xs font-semibold text-white">
          <Star className="h-3.5 w-3.5 fill-current" aria-hidden="true" /> {selo}
        </div>
      )}
      {children}
    </li>
  );
}

const LISTA = "-mx-5 flex snap-x snap-mandatory items-stretch gap-4 overflow-x-auto px-5 pb-6 pt-3 [scrollbar-width:none] md:mx-0 md:grid md:overflow-visible md:p-0";

export function PlanosStudioSo({ t, ciclo, lang, popular, porMes }: { t: P["studio"]; ciclo: Ciclo; lang: Lang; popular: string; porMes: string }) {
  const [comprando, setComprando] = useState<ProdutoStudio | null>(null);
  const pro = modeloImagem("nano-banana-pro")!;
  const cabe = (n: number) => f(t.cabe, { img: Math.floor(n / creditosDaImagem(pro, 1)), vid: videosPorCreditos(n).find((v) => v.id === "hailuo")?.videos ?? 0 });
  return (
    <div>
      <Cabeca titulo={t.titulo} sub={t.sub} />
      <ul className={`${LISTA} md:grid-cols-4`}>
        {PLANOS_STUDIO.map((p) => {
          // Na moeda do idioma (lib/moedas.ts): o anual por mês é o total do ano ÷ 12, como cobrado.
          const mensalMin = converter(p.centavos, moedaDe(lang));
          const porMesMin = ciclo === "anual" ? Math.round((mensalMin * MESES_PAGOS_NO_ANUAL) / 12) : mensalMin;
          return (
            <Cartao key={p.id} destaque={p.destaque} selo={popular}>
              <h3 className="text-base font-semibold text-muted">{p.nome}</h3>
              <p className="mt-4 flex flex-wrap items-baseline gap-x-1.5">
                {ciclo === "anual" && <s className="mr-1 text-lg font-medium text-muted decoration-[#f87171] decoration-2">{mostrar(mensalMin, lang)}</s>}
                <span className="text-4xl font-semibold tracking-tight">{mostrar(porMesMin, lang)}</span>
                <span className="text-sm text-muted">{porMes}</span>
              </p>
              <p className="mt-1 h-5 text-xs text-muted">{ciclo === "anual" ? t.anualNota : ""}</p>
              <p className="mt-2 text-sm font-semibold text-primary">{f(t.creditos, { n: p.creditos })}</p>
              <Itens itens={[cabe(p.creditos), t.modelos, t.editor, p.marcas === 1 ? t.marcas1 : f(t.marcas, { n: p.marcas })]} />
              <hr className="my-6 border-line" />
              <Button variant={p.destaque ? "primary" : "secondary"} onClick={() => setComprando(p.id)} className="w-full">
                {f(t.assinar, { nome: p.nome })}
              </Button>
            </Cartao>
          );
        })}
        <li className="flex w-[84%] shrink-0 snap-center flex-col rounded-2xl border border-dashed border-line-strong bg-surface p-6 text-left md:w-auto">
          <h3 className="flex items-center gap-2 text-base font-semibold text-muted">
            <Package size={16} className="text-sky" aria-hidden="true" /> {t.pacote}
          </h3>
          <p className="mt-4">
            <span className="text-4xl font-semibold tracking-tight">{dinheiro(PACOTE_STUDIO.centavos, lang)}</span>
          </p>
          <p className="mt-1 h-5 text-xs text-muted">{t.unico}</p>
          <p className="mt-2 text-sm font-semibold text-primary">{f(t.pacoteSub, { n: PACOTE_STUDIO.creditos })}</p>
          <Itens itens={[cabe(PACOTE_STUDIO.creditos), t.modelos]} />
          <hr className="my-6 border-line" />
          <Button variant="secondary" onClick={() => setComprando("studio-pacote")} className="w-full">
            {t.comprar}
          </Button>
        </li>
      </ul>
      <Dica texto={t.dica} />
      {comprando && <CompraStudio produto={comprando} ciclo={ciclo} lang={base(lang)} voltar="/app/studio" onClose={() => setComprando(null)} />}
    </div>
  );
}

export function PlanosCodeSo({ t, lang, popular }: { t: P["code"]; lang: Lang; popular: string }) {
  return (
    <div>
      <Cabeca titulo={t.titulo} sub={t.sub} />
      <ul className={`${LISTA} md:grid-cols-4`}>
        <Cartao>
          <h3 className="text-base font-semibold text-muted">{t.gratis}</h3>
          <p className="mt-4">
            <span className="text-4xl font-semibold tracking-tight">{dinheiro(0, lang)}</span>
          </p>
          <Itens itens={t.gratisItens} />
          <hr className="my-6 border-line" />
          <Button variant="secondary" href="/app/code" className="w-full">
            {t.comecar}
          </Button>
        </Cartao>
        {PACOTES_CODE.map((p, i) => (
          <Cartao key={p.id} destaque={i === 1} selo={popular}>
            <h3 className="text-base font-semibold text-muted">{f(t.pacote, { n: p.creditos.toLocaleString(lang === "pt" ? "pt-BR" : "en-US") })}</h3>
            <p className="mt-4">
              <span className="text-4xl font-semibold tracking-tight">{dinheiro(p.centavos, lang)}</span>
            </p>
            <p className="mt-2 text-sm text-muted">{t.pacoteSub}</p>
            <div className="flex-1" />
            <hr className="my-6 border-line" />
            <Button variant={i === 1 ? "primary" : "secondary"} href="/app/code?creditos=abrir" className="w-full">
              {t.comprar}
            </Button>
          </Cartao>
        ))}
      </ul>
      <Dica texto={t.dica} />
    </div>
  );
}

export function PlanosEmpresasSo({ t, ciclo, lang, porMes }: { t: P["empresas"]; ciclo: Ciclo; lang: Lang; porMes: string }) {
  const preco = ciclo === "anual" ? PRECO_EMPRESA.anualPorMes : PRECO_EMPRESA.mensal;
  return (
    <div>
      <Cabeca titulo={t.titulo} sub={t.sub} />
      <div className="mx-auto max-w-lg rounded-2xl border-2 border-primary bg-surface p-7 text-left shadow-glow">
        <p className="flex flex-wrap items-baseline gap-x-1.5">
          {ciclo === "anual" && <s className="mr-1 text-lg font-medium text-muted decoration-[#f87171] decoration-2">{dinheiro(PRECO_EMPRESA.mensal, lang)}</s>}
          <span className="text-5xl font-semibold tracking-tight">{dinheiro(preco, lang)}</span>
          <span className="text-sm text-muted">{porMes}</span>
        </p>
        <p className="mt-1 text-sm text-muted">{f(t.porPessoa, { min: EMPRESA_MIN_ASSENTOS })}</p>
        <Itens itens={t.itens} />
        <hr className="my-6 border-line" />
        <Button href={caminho({ pagina: "empresas" }, lang)} className="w-full">
          {t.cta}
        </Button>
      </div>
    </div>
  );
}

function Cabeca({ titulo, sub }: { titulo: string; sub: string }) {
  return (
    <div className="mx-auto mb-10 max-w-2xl text-center">
      <h3 className="text-2xl font-semibold tracking-tight sm:text-3xl">{titulo}</h3>
      <p className="mt-3 text-muted">{sub}</p>
    </div>
  );
}

function Dica({ texto }: { texto: string }) {
  return <p className="mx-auto mt-6 max-w-2xl text-center text-sm text-muted">{texto}</p>;
}
