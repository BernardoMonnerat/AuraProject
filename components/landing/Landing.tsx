import { COPY, type Lang } from "@/lib/landing-copy";
import { CAMINHO } from "@/lib/seo";
import Nav from "./Nav";
import Hero from "./Hero";
import Modelos from "./Modelos";
import ComoFunciona from "./ComoFunciona";
import Diferenciais from "./Diferenciais";
import Comparar from "./Comparar";
import Calculadora from "./Calculadora";
import Tabela from "./Tabela";
import Planos from "./Planos";
import Faq from "./Faq";
import Footer, { Final } from "./Footer";
import JsonLd from "./JsonLd";

/** A página inteira, no idioma pedido. "/" usa pt e "/en" usa en. */
export default function Landing({ lang }: { lang: Lang }) {
  const t = COPY[lang];
  return (
    <>
      <JsonLd lang={lang} />
      <a href="#conteudo" className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-lg focus:bg-primary focus:px-3 focus:py-2 focus:text-white">
        {lang === "pt" ? "Pular para o conteúdo" : "Skip to content"}
      </a>
      <Nav t={t.nav} home={CAMINHO[lang]} />
      <main id="conteudo">
        <Hero t={t.hero} />
        <Modelos t={t.models} />
        <ComoFunciona t={t.what} />
        <Diferenciais t={t.diff} />
        <Comparar t={t.compare} />
        <Calculadora t={t.calc} lang={lang} />
        <Tabela t={t.table} />
        <Planos t={t.pricing} tc={t.checkout} lang={lang} />
        <Faq t={t.faq} />
        <Final t={t.final} />
      </main>
      <Footer t={t.footer} updated={t.meta.updated} />
    </>
  );
}
