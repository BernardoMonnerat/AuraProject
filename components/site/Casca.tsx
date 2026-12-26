import EfeitosSite from "./EfeitosSite";
import type { ReactNode } from "react";
import { COPY, type Lang } from "@/lib/landing-copy";
import { PAGINAS_COPY } from "@/lib/paginas-copy";
import { SEGMENTO_COPY } from "@/lib/segmentos";
import { SEGMENTOS, caminho, emTodos, type Onde } from "@/lib/rotas";
import { IDIOMAS, base } from "@/lib/idiomas";
import { idiomaPronto } from "@/lib/i18n";
import Nav from "@/components/landing/Nav";
import Footer from "@/components/landing/Footer";
import { ChatFlutuante } from "./ChatAura";
import GravarIdioma from "./GravarIdioma";
import GuardarRef from "./GuardarRef";
import { textoAfiliados } from "@/lib/afiliados-texto";

/** Menu + conteúdo + rodapé, iguais em todas as páginas públicas. `onde` = página atual (para idioma e destaque). */
export default function Casca({ lang, onde, children }: { lang: Lang; onde: Onde; children: ReactNode }) {
  const t = COPY[lang];
  const tp = PAGINAS_COPY[lang];
  const perfis = SEGMENTOS.map((s) => ({
    href: caminho({ segmento: s }, lang),
    label: SEGMENTO_COPY[lang][s].menu,
    desc: SEGMENTO_COPY[lang][s].menuDesc,
  }));
  const enderecos = emTodos(onde);
  const links = {
    como: caminho({ pagina: "como" }, lang),
    precos: caminho({ pagina: "precos" }, lang),
    comparar: caminho({ pagina: "comparar" }, lang),
    studio: caminho({ pagina: "studio" }, lang),
    code: caminho({ pagina: "code" }, lang),
    empresas: caminho({ pagina: "empresas" }, lang),
  };
  return (
    <>
      <a href="#conteudo" className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-lg focus:bg-primary focus:px-3 focus:py-2 focus:text-white">
        {tp.pular}
      </a>
      <Nav
        t={t.nav}
        tp={tp.nav}
        home={caminho({ pagina: "home" }, lang)}
        lang={lang}
        idiomas={IDIOMAS.map((i) => ({ codigo: i.codigo, nome: i.nome, tag: i.tag, href: enderecos[i.codigo], paises: i.paises, pronto: idiomaPronto(i.codigo) }))}
        atual={caminho(onde, lang)}
        links={links}
        perfis={perfis}
      />
      <main id="conteudo" className="site-ceu">{children}</main>
      <EfeitosSite />
      <GuardarRef />
      {/* Na página inicial o chat já está no topo: o botão só aparece depois de rolar a primeira dobra */}
      <GravarIdioma lang={base(lang)} />
      <ChatFlutuante lang={lang} t={tp.chat} depoisDe={"pagina" in onde && onde.pagina === "home" ? 700 : 0} />
      <Footer
        t={t.footer}
        updated={t.meta.updated}
        produto={[
          { href: links.como, label: tp.nav.produto },
          { href: links.precos, label: tp.nav.precos },
          { href: links.studio, label: tp.nav.studio },
          { href: links.code, label: tp.nav.code },
          { href: links.empresas, label: tp.nav.empresas },
          { href: links.comparar, label: tp.nav.comparar },
          { href: caminho({ pagina: "afiliados" }, lang), label: textoAfiliados(lang).nome },
        ]}
        perfis={perfis}
        tituloPerfis={tp.nav.paraQuem}
      />
    </>
  );
}
