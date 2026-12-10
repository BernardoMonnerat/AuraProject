import type { ReactNode } from "react";
import { COPY, type Lang } from "@/lib/landing-copy";
import { PAGINAS_COPY } from "@/lib/paginas-copy";
import { SEGMENTO_COPY } from "@/lib/segmentos";
import { SEGMENTOS, caminho, outroIdioma, type Onde } from "@/lib/rotas";
import Nav from "@/components/landing/Nav";
import Footer from "@/components/landing/Footer";
import { ChatFlutuante } from "./ChatAura";
import GravarIdioma from "./GravarIdioma";

/** Menu + conteúdo + rodapé, iguais em todas as páginas públicas. `onde` = página atual (para idioma e destaque). */
export default function Casca({ lang, onde, children }: { lang: Lang; onde: Onde; children: ReactNode }) {
  const t = COPY[lang];
  const tp = PAGINAS_COPY[lang];
  const perfis = SEGMENTOS.map((s) => ({
    href: caminho({ segmento: s }, lang),
    label: SEGMENTO_COPY[lang][s].menu,
    desc: SEGMENTO_COPY[lang][s].menuDesc,
  }));
  const links = {
    como: caminho({ pagina: "como" }, lang),
    precos: caminho({ pagina: "precos" }, lang),
    comparar: caminho({ pagina: "comparar" }, lang),
    studio: caminho({ pagina: "studio" }, lang),
  };
  return (
    <>
      <a href="#conteudo" className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-lg focus:bg-primary focus:px-3 focus:py-2 focus:text-white">
        {lang === "pt" ? "Pular para o conteúdo" : "Skip to content"}
      </a>
      <Nav
        t={t.nav}
        tp={tp.nav}
        home={caminho({ pagina: "home" }, lang)}
        alt={caminho(onde, outroIdioma(lang))}
        atual={caminho(onde, lang)}
        links={links}
        perfis={perfis}
      />
      <main id="conteudo">{children}</main>
      {/* Na página inicial o chat já está no topo: o botão só aparece depois de rolar a primeira dobra */}
      <GravarIdioma lang={lang} />
      <ChatFlutuante lang={lang} depoisDe={"pagina" in onde && onde.pagina === "home" ? 700 : 0} />
      <Footer
        t={t.footer}
        updated={t.meta.updated}
        produto={[
          { href: links.como, label: tp.nav.produto },
          { href: links.precos, label: tp.nav.precos },
          { href: links.comparar, label: tp.nav.comparar },
        ]}
        perfis={perfis}
        tituloPerfis={tp.nav.paraQuem}
      />
    </>
  );
}
