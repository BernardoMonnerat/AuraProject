import Mascote from "./vitrine/Mascote";
import AuraWhatsapp from "./vitrine/AuraWhatsapp";
import { COPY, type Lang } from "@/lib/landing-copy";
import Conexoes from "./vitrine/Conexoes";
import { VITRINE } from "@/lib/vitrine-copy";
import { GALERIA } from "@/lib/galeria-copy";
import { DEMO, FOTOS_EXEMPLO } from "@/lib/demo-copy";
import { existsSync } from "node:fs";
import { join } from "node:path";
import { caminho } from "@/lib/rotas";
import Casca from "@/components/site/Casca";
import ParaQuem from "@/components/site/ParaQuem";
import Diferenciais from "./Diferenciais";
import Comparar from "./Comparar";
import Planos from "./Planos";
import Faq from "./Faq";
import Galeria from "./Galeria";
import { Final } from "./Footer";
import JsonLd from "./JsonLd";
import Presentes from "@/components/natal/Presentes";
import { natalTexto } from "@/lib/natal-texto";
import TopoSites from "./sites/TopoSites";
import NegociosSites from "./sites/NegociosSites";
import { PassosSites } from "./sites/BlocosSites";
import Topo from "./vitrine/Topo";
import { SITES } from "@/lib/sites-copy";
import MoedasIA from "./vitrine/MoedasIA";
import AuraEmUso from "./vitrine/AuraEmUso";
import Imagens from "./vitrine/Imagens";
import { StudioChamada, Garantia, Seguranca } from "./vitrine/Blocos";
import DicaCoruja from "./vitrine/DicaCoruja";
import VideoAura from "./vitrine/VideoAura";

/**
 * Página inicial em vitrine (1.8.0, inspirada no roteiro de venda de sites de IA por assinatura):
 * promessa com as IAs em leque e o chat numa janela → a Aura em uso (janela que se usa sozinha) → economize → modelos em carrossel → imagens (Nano Banana) → como funciona
 * → por dentro (artes do designer) → diferenciais → Studio → para quem é → comparar → planos → garantia
 * → por que a Aura → segurança → dúvidas → chamada final.
 * Hero.tsx, Modelos.tsx (faixa que corre) e GloboExemplos continuam no projeto, fora da página inicial.
 */
/** Fotos de exemplo do Nano Banana: só entram se já foram geradas (scripts/gerar-exemplos-imagem.mjs). */
function fotosExemplo(): string[] | null {
  return FOTOS_EXEMPLO.every((f) => existsSync(join(process.cwd(), "public", f))) ? FOTOS_EXEMPLO : null;
}

export default function Landing({ lang }: { lang: Lang }) {
  const t = COPY[lang];
  const fotos = fotosExemplo();
  const s = SITES[lang];
  return (
    <Casca lang={lang} onde={{ pagina: "home" }}>
      <JsonLd lang={lang} />
      {/* 25/12 (pedido do Gui): o topo volta a ser "todas as IAs numa só", com atalhos para o que a Aura faz.
          Os sites viram a segunda grande seção. No celular, o que repete fica só no computador. */}
      <Topo lang={lang} planos="#planos" />
      <VideoAura lang={lang} />
      {/* Celular (26/12): versão mais direta. Ficam o que a Aura faz, o preço, a garantia e as dúvidas;
          vitrine das IAs, diferenciais, perfis e segurança aparecem só em telas maiores. */}
      <div className="hidden md:block"><MoedasIA t={VITRINE[lang].modelos} planos="#planos" /></div>
      <AuraEmUso t={DEMO[lang]} fotos={fotos} lang={lang} />
      <Presentes t={natalTexto(lang).presentes} globo={natalTexto(lang).globo} />
      <Imagens t={DEMO[lang].imagens} fotos={fotos} href={caminho({ pagina: "studio" }, lang)} />
      <TopoSites t={s.topo} criar="/app/code" whatsapp="#whatsapp-site" secao />
      <div className="hidden md:block"><NegociosSites t={s.negocios} /></div>
      <div className="hidden md:block"><PassosSites t={s.passos} /></div>
      {/* 28/12 (versão final): os planos sobem para logo depois do que a Aura faz (antes ficavam a 75% da página),
          com a coruja guiando a visita. Saíram da inicial o que repetia: Economize (= "quanto custaria separado"
          dentro dos planos), Preço de sites (= planos) e Por que a Aura (= Diferenciais). */}
      <DicaCoruja lang={lang} dica="planos" />
      <Planos t={t.pricing} tc={t.checkout} calc={t.calc} lang={lang} />
      <Garantia lang={lang} />
      <AuraWhatsapp lang={lang} />
      <div className="hidden md:block"><Conexoes t={DEMO[lang].conexoes} href="#planos" /></div>
      <div className="hidden md:block"><Mascote lang={lang} /></div>
      <div className="hidden md:block"><Galeria t={GALERIA[lang]} /></div>
      <div className="hidden md:block"><Diferenciais t={t.diff} /></div>
      <div className="hidden md:block"><StudioChamada lang={lang} /></div>
      <div className="hidden md:block"><ParaQuem lang={lang} /></div>
      <div className="hidden md:block"><Comparar t={t.compare} /></div>
      <div className="hidden md:block"><Seguranca lang={lang} /></div>
      <DicaCoruja lang={lang} dica="duvidas" />
      <Faq t={t.faq} lang={lang} />
      <Final gorro={natalTexto(lang).gorro} t={t.final} planos={caminho({ pagina: "precos" }, lang)} />
    </Casca>
  );
}
