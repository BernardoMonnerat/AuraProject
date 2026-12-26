"use client";

import { dinheiro } from "@/lib/moedas";
import { useTr } from "@/components/site/Frases";
import { destacar } from "@/components/ui/Destaque";
import { useState } from "react";
import { Check, Package, Star } from "lucide-react";
import Button from "@/components/ui/Button";
import { CREDITOS_PLANO, PRECOS, reais } from "@/lib/precos";
import { BASE, natalAtivo } from "@/lib/natal";
import { creditosDaImagem, modeloImagem, PACOTE_STUDIO, videosPorCreditos } from "@/lib/studio";
import type { LangBase as Lang } from "@/lib/idiomas";
import CompraStudio, { type ProdutoStudio } from "./CompraStudio";

const TEXTO = {
  pt: {
    kicker: "Créditos inclusos",
    titulo: "O Studio já vem no seu plano",
    sub: "Todo plano pago traz créditos do Studio todo mês, para vídeos e imagens. Precisa de mais? Compre um pacote avulso.",
    porMes: "/mês",
    porPessoa: "/pessoa/mês",
    creditos: (n: number) => `${n} créditos do Studio por mês`,
    creditosPessoa: (n: number) => `${n} créditos do Studio por pessoa, por mês`,
    cabe: "Dá, por exemplo, para:",
    imagens: (n: number, m: string) => `${n} imagens no ${m}`,
    videos: (n: number, m: string, d: number) => `${n} vídeo${n === 1 ? "" : "s"} de ${d} s no ${m}`,
    mais: "Chat com todas as IAs e Aura Code no mesmo plano",
    assinar: "Ver planos",
    destaque: "Mais escolhido",
    pacote: "Pacote avulso",
    pacoteSub: (n: number) => `${n} créditos que não vencem. Para qualquer conta.`,
    comprar: "Comprar pacote",
    unico: "pagamento único",
  },
  en: {
    kicker: "Credits included",
    titulo: "Studio comes with your plan",
    sub: "Every paid plan includes Studio credits each month, for videos and images. Need more? Buy a one-off pack.",
    porMes: "/mo",
    porPessoa: "/person/mo",
    creditos: (n: number) => `${n} Studio credits a month`,
    creditosPessoa: (n: number) => `${n} Studio credits per person, a month`,
    cabe: "Enough for, for example:",
    imagens: (n: number, m: string) => `${n} images with ${m}`,
    videos: (n: number, m: string, d: number) => `${n} ${d}-second video${n === 1 ? "" : "s"} with ${m}`,
    mais: "Chat with every AI and Aura Code in the same plan",
    assinar: "See plans",
    destaque: "Most popular",
    pacote: "One-off pack",
    pacoteSub: (n: number) => `${n} credits that never expire. For any account.`,
    comprar: "Buy pack",
    unico: "one-time payment",
  },
};

/** O que cabe nos créditos: imagens no Nano Banana Pro e vídeos no Hailuo e no Seedance 2.0. */
function exemplos(creditos: number, t: (typeof TEXTO)["pt"]) {
  const pro = modeloImagem("nano-banana-pro")!;
  const v = videosPorCreditos(creditos).filter((x) => x.id === "hailuo" || x.id === "seedance-fast");
  return [t.imagens(Math.floor(creditos / creditosDaImagem(pro, 1)), pro.nome), ...v.map((x) => t.videos(x.videos, x.nome, x.duracao))];
}

/**
 * Créditos do Studio (1.11.0): vêm nos planos Pro e Business (CREDITOS_PLANO em lib/precos.ts) e há um pacote avulso.
 * Os planos só do Studio saíram de venda (VENDE_PLANOS_STUDIO). `compacto` = versão para dentro do app.
 * O nome do arquivo ficou o mesmo para não mudar quem já usa o componente.
 */
export default function PlanosStudio({ lang, compacto = false, inicial }: { lang: Lang; compacto?: boolean; atual?: string | null; inicial?: ProdutoStudio | null }) {
  const trd = useTr();
  const t = lang === "pt"
    ? TEXTO.pt
    : {
        ...trd(TEXTO.en),
        creditos: (n: number) => trd.f("{0} Studio credits a month", n),
        creditosPessoa: (n: number) => trd.f("{0} Studio credits per person, a month", n),
        imagens: (n: number, m: string) => trd.f("{0} images with {1}", n, m),
        videos: (n: number, m: string, d: number) => trd.f(n === 1 ? "{0} {2}-second video with {1}" : "{0} {2}-second videos with {1}", n, m, d),
        pacoteSub: (n: number) => trd.f("{0} credits that never expire. For any account.", n),
      };
  const [comprando, setComprando] = useState<ProdutoStudio | null>(inicial === "studio-pacote" ? inicial : null);
  const planos = compacto ? "/app/upgrade" : lang === "en" ? `/${trd.lang === "pt" ? "en" : trd.lang}/pricing#planos` : "/precos#planos";
  const cards = [
    { id: "pro", nome: "Pro", preco: PRECOS.pro.mensal, sufixo: t.porMes, creditos: t.creditos(CREDITOS_PLANO.pro), n: CREDITOS_PLANO.pro, destaque: true },
    { id: "business", nome: "Business", preco: PRECOS.business.mensal, sufixo: t.porPessoa, creditos: t.creditosPessoa(CREDITOS_PLANO.business), n: CREDITOS_PLANO.business, destaque: false },
  ];

  return (
    <div>
      {!compacto && (
        <div className="mx-auto max-w-2xl text-center">
          <p className="text-sm font-medium text-sky">{t.kicker}</p>
          <h2 className="mt-3 text-3xl font-semibold tracking-tightest sm:text-4xl">{destacar(t.titulo)}</h2>
          <p className="mt-4 leading-relaxed text-muted">{t.sub}</p>
        </div>
      )}

      <div className={`grid gap-4 ${compacto ? "mt-3 lg:grid-cols-3" : "mt-10 md:grid-cols-3"}`}>
        {cards.map((p) => (
          <div key={p.id} className={`relative flex flex-col rounded-3xl border p-6 ${p.destaque ? "border-primary/60 bg-primary/[0.04] shadow-[0_20px_60px_-30px_rgba(192,31,53,.6)]" : "border-line bg-surface"}`}>
            {p.destaque && (
              <span className="absolute -top-3 right-5 inline-flex items-center gap-1 rounded-full bg-aura-gradient px-2.5 py-1 text-[11px] font-medium text-white">
                <Star size={11} /> {t.destaque}
              </span>
            )}
            <h3 className="font-semibold">Aura {p.nome}</h3>
            <p className="mt-3">
              {natalAtivo() && <s className="mr-2 text-lg text-muted decoration-[#f87171] decoration-2">{dinheiro(BASE[p.id as "pro" | "business"].mensal, lang)}</s>}
              <span className="text-4xl font-semibold tracking-tightest">{dinheiro(p.preco, lang)}</span>
              <span className="text-sm text-muted">{p.sufixo}</span>
            </p>
            <p className="mt-1 text-sm font-medium text-primary">{p.creditos}</p>
            <p className="mt-4 text-xs text-muted">{t.cabe}</p>
            <ul className="mt-2 space-y-1.5 text-sm">
              {exemplos(p.n, t).map((x) => (
                <li key={x} className="flex items-center gap-2">
                  <Check size={14} className="shrink-0 text-primary" /> {x}
                </li>
              ))}
              <li className="flex items-center gap-2 text-muted">
                <Check size={14} className="shrink-0 text-primary" /> {t.mais}
              </li>
            </ul>
            <div className="mt-auto pt-6">
              <Button href={planos} variant={p.destaque ? "primary" : "secondary"} className="w-full">
                {t.assinar}
              </Button>
            </div>
          </div>
        ))}
        <div className="flex flex-col rounded-3xl border border-dashed border-line-strong bg-surface p-6">
          <h3 className="flex items-center gap-2 font-semibold">
            <Package size={16} className="text-sky" /> {t.pacote}
          </h3>
          <p className="mt-3">
            {natalAtivo() && <s className="mr-2 text-lg text-muted decoration-[#f87171] decoration-2">{dinheiro(BASE.pacoteStudio, lang)}</s>}
            <span className="text-4xl font-semibold tracking-tightest">{dinheiro(PACOTE_STUDIO.centavos, lang)}</span>
          </p>
          <p className="text-xs text-muted">{t.unico}</p>
          <p className="mt-1 text-sm font-medium text-primary">{t.pacoteSub(PACOTE_STUDIO.creditos)}</p>
          <ul className="mt-4 space-y-1.5 text-sm">
            {exemplos(PACOTE_STUDIO.creditos, t).map((x) => (
              <li key={x} className="flex items-center gap-2">
                <Check size={14} className="shrink-0 text-primary" /> {x}
              </li>
            ))}
          </ul>
          <div className="mt-auto pt-6">
            <Button onClick={() => setComprando("studio-pacote")} variant="secondary" className="w-full">
              {t.comprar}
            </Button>
          </div>
        </div>
      </div>
      {comprando && <CompraStudio produto={comprando} lang={lang} onClose={() => setComprando(null)} />}
    </div>
  );
}
