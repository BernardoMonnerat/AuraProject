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
import { MaisSites, PassosSites, PrecoSites } from "./sites/BlocosSites";
import BarraPreco from "./vitrine/BarraPreco";
import { SITES } from "@/lib/sites-copy";
import Economize from "./vitrine/Economize";
import MoedasIA from "./vitrine/MoedasIA";
import AuraEmUso from "./vitrine/AuraEmUso";
import Imagens from "./vitrine/Imagens";
import { StudioChamada, Garantia, PorQueAura, Seguranca } from "./vitrine/Blocos";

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
      {/* 2.11.0: o foco é o site do pequeno negócio (Aura Code + site pelo WhatsApp); o resto da Aura vem depois, como "e tem mais". */}
      <TopoSites t={s.topo} criar="/app/code" whatsapp="#whatsapp-site" />
      <BarraPreco t={VITRINE[lang].barra} planos="#planos" />
      <NegociosSites t={s.negocios} />
      <PassosSites t={s.passos} />
      <AuraWhatsapp lang={lang} />
      <PrecoSites t={s.preco} criar="/app/code" />
      <MaisSites t={s.mais} />
      <AuraEmUso t={DEMO[lang]} fotos={fotos} lang={lang} />
      <Presentes t={natalTexto(lang).presentes} globo={natalTexto(lang).globo} />
      <Mascote lang={lang} />
      <div className="hidden md:block"><Economize lang={lang} /></div>
      <MoedasIA t={VITRINE[lang].modelos} planos="#planos" />
      <Imagens t={DEMO[lang].imagens} fotos={fotos} href={caminho({ pagina: "studio" }, lang)} />
      <Conexoes t={DEMO[lang].conexoes} href="#planos" />
      {/* No celular algumas seções repetem o que já foi dito: ficam só no computador, para a página não ficar longa demais. */}
      <div className="hidden md:block"><Galeria t={GALERIA[lang]} /></div>
      <Diferenciais t={t.diff} />
      <div className="hidden md:block"><StudioChamada lang={lang} /></div>
      <ParaQuem lang={lang} />
      <Comparar t={t.compare} />
      <Planos t={t.pricing} tc={t.checkout} calc={t.calc} lang={lang} />
      <Garantia lang={lang} />
      <div className="hidden md:block"><PorQueAura lang={lang} /></div>
      <Seguranca lang={lang} />
      <Faq t={t.faq} />
      <Final gorro={natalTexto(lang).gorro} t={t.final} planos={caminho({ pagina: "precos" }, lang)} />
    </Casca>
  );
}
