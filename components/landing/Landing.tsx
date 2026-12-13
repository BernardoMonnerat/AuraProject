import { COPY, type Lang } from "@/lib/landing-copy";
import { caminho } from "@/lib/rotas";
import Casca from "@/components/site/Casca";
import ParaQuem from "@/components/site/ParaQuem";
import GloboExemplos from "@/components/site/GloboExemplos";
import Hero from "./Hero";
import Modelos from "./Modelos";
import ComoFunciona from "./ComoFunciona";
import Diferenciais from "./Diferenciais";
import Comparar from "./Comparar";
import Planos from "./Planos";
import Faq from "./Faq";
import Galeria from "./Galeria";
import { Final } from "./Footer";
import JsonLd from "./JsonLd";

/**
 * Página inicial. Caminho de venda: promessa → como funciona → artes do designer (por dentro da Aura) → diferenciais → para quem é (leva às landing pages)
 * → exemplos no globo → prova da divergência → planos com compra no site → dúvidas.
 * Preços detalhados, calculadora e tabela ficam em /precos e /comparar.
 */
export default function Landing({ lang }: { lang: Lang }) {
  const t = COPY[lang];
  return (
    <Casca lang={lang} onde={{ pagina: "home" }}>
      <JsonLd lang={lang} />
      <Hero t={t.hero} lang={lang} planos="#planos" />
      <Modelos t={t.models} />
      <ComoFunciona t={t.what} />
      <Galeria lang={lang} />
      <Diferenciais t={t.diff} />
      <ParaQuem lang={lang} />
      <GloboExemplos lang={lang} />
      <Comparar t={t.compare} />
      <Planos t={t.pricing} tc={t.checkout} lang={lang} />
      <Faq t={t.faq} />
      <Final t={t.final} planos={caminho({ pagina: "precos" }, lang)} />
    </Casca>
  );
}
