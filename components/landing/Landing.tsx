import { COPY, type Lang } from "@/lib/landing-copy";
import { VITRINE } from "@/lib/vitrine-copy";
import { GALERIA } from "@/lib/galeria-copy";
import { caminho } from "@/lib/rotas";
import Casca from "@/components/site/Casca";
import ParaQuem from "@/components/site/ParaQuem";
import ComoFunciona from "./ComoFunciona";
import Diferenciais from "./Diferenciais";
import Comparar from "./Comparar";
import Planos from "./Planos";
import Faq from "./Faq";
import Galeria from "./Galeria";
import { Final } from "./Footer";
import JsonLd from "./JsonLd";
import Topo from "./vitrine/Topo";
import Economize from "./vitrine/Economize";
import ModelosCarrossel from "./vitrine/ModelosCarrossel";
import { StudioChamada, Garantia, PorQueAura, Seguranca } from "./vitrine/Blocos";

/**
 * Página inicial em vitrine (1.8.0, inspirada no roteiro de venda de sites de IA por assinatura):
 * promessa com as IAs em leque e o chat numa janela → economize → modelos em carrossel → como funciona
 * → por dentro (artes do designer) → diferenciais → Studio → para quem é → comparar → planos → garantia
 * → por que a Aura → segurança → dúvidas → chamada final.
 * Hero.tsx, Modelos.tsx (faixa que corre) e GloboExemplos continuam no projeto, fora da página inicial.
 */
export default function Landing({ lang }: { lang: Lang }) {
  const t = COPY[lang];
  return (
    <Casca lang={lang} onde={{ pagina: "home" }}>
      <JsonLd lang={lang} />
      <Topo lang={lang} planos="#planos" />
      <Economize lang={lang} />
      <ModelosCarrossel t={VITRINE[lang].modelos} />
      <ComoFunciona t={t.what} />
      <Galeria t={GALERIA[lang]} />
      <Diferenciais t={t.diff} />
      <StudioChamada lang={lang} />
      <ParaQuem lang={lang} />
      <Comparar t={t.compare} />
      <Planos t={t.pricing} tc={t.checkout} lang={lang} />
      <Garantia lang={lang} />
      <PorQueAura lang={lang} />
      <Seguranca lang={lang} />
      <Faq t={t.faq} />
      <Final t={t.final} planos={caminho({ pagina: "precos" }, lang)} />
    </Casca>
  );
}
