import Link from "next/link";
import { PAGINAS_COPY } from "@/lib/paginas-copy";
import { ChatTopo } from "@/components/site/ChatAura";
import type { Lang } from "@/lib/landing-copy";
import { VITRINE } from "@/lib/vitrine-copy";
import BarraPreco from "./BarraPreco";
import TopoLeque from "./TopoLeque";
import { natalTexto } from "@/lib/natal-texto";
import { Globe, ImageIcon, MessageCircle, MessagesSquare } from "lucide-react";

const ICONES = { chat: MessagesSquare, imagem: ImageIcon, site: Globe, whats: MessageCircle } as const;

function Louros({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex items-center gap-2">
      <span className="text-3xl font-extralight text-muted/50" aria-hidden="true">(</span>
      <div className="min-w-[84px] text-center">{children}</div>
      <span className="text-3xl font-extralight text-muted/50" aria-hidden="true">)</span>
    </div>
  );
}

/**
 * Primeira dobra em vitrine: leque de IAs, três selos verdadeiros, promessa centralizada, botão grande
 * e o chat da Aura funcionando dentro de uma "janela" de app.
 */
export default function Topo({ lang, planos }: { lang: Lang; planos: string }) {
  const t = { ...VITRINE[lang].topo, titulo: natalTexto(lang).titulo };
  return (
    <section className="natal-ramos relative overflow-hidden" aria-labelledby="titulo-principal">
      <div className="pointer-events-none absolute inset-x-0 top-0 h-[900px] bg-[radial-gradient(60%_55%_at_50%_0%,rgba(192,31,53,0.28),transparent_70%),radial-gradient(35%_40%_at_85%_30%,rgba(28,122,86,0.14),transparent_70%)]" aria-hidden="true" />
      <div className="grid-bg pointer-events-none absolute inset-0 opacity-60" aria-hidden="true" />

      <div className="relative mx-auto max-w-content px-5 text-center">
        {/* As IAs como bolas de Natal, penduradas no fio de luzes */}
        <TopoLeque />

        {/* Selos (só fatos) */}
        <div className="fade-up topo-atraso-1 mt-10 hidden flex-wrap sm:flex items-center justify-center gap-x-6 gap-y-3 sm:gap-x-10">
          {t.selos.map((s) => (
            <Louros key={s.pequeno}>
              <p className="text-lg font-semibold leading-none text-text">{s.grande}</p>
              <p className="mt-1 text-xs text-muted">{s.pequeno}</p>
            </Louros>
          ))}
        </div>

        <h1 id="titulo-principal" className="mx-auto mt-8 max-w-5xl text-[2.4rem] font-semibold leading-[1.05] tracking-tightest sm:text-6xl lg:text-[4.2rem]">
          {/* Palavra por palavra, saindo do desfoque; depois a segunda linha chega com uma luz passando. */}
          {t.titulo[0].split(" ").map((palavra, k, todas) => (
            <span key={k} className="topo-palavra inline-block" style={{ animationDelay: `${1.05 + k * 0.09}s` }}>
              {palavra}
              {k < todas.length - 1 ? "\u00a0" : ""}
            </span>
          ))}
          <br />
          <span className="topo-linha2 relative inline-block" style={{ animationDelay: `${1.15 + t.titulo[0].split(" ").length * 0.09}s` }}>
            <span className="text-gradient">{t.titulo[1]}</span>
            <span aria-hidden className="text-gradient topo-varredura pointer-events-none absolute inset-0" style={{ animationDelay: `${1.6 + t.titulo[0].split(" ").length * 0.09}s` }}>
              {t.titulo[1]}
            </span>
          </span>
        </h1>
        <p className="fade-up topo-atraso-2 mx-auto mt-5 max-w-2xl text-[16px] leading-relaxed text-muted sm:mt-6 sm:text-lg">
          {/* No celular, uma frase curta (pedido do Gui em 25/12: muito texto no início). */}
          <span className="sm:hidden">{t.subCurto}</span>
          <span className="hidden sm:inline">{t.sub}</span>
        </p>
        {/* Preço numa linha própria, em destaque, com o "separado" riscado ao lado (antes ficava no meio do parágrafo). */}
        <p className="fade-up topo-atraso-2 mt-4 flex flex-wrap items-baseline justify-center gap-x-3 gap-y-1 text-sm">
          <s className="whitespace-nowrap text-muted decoration-[#f87171] decoration-2">{t.ancora}</s>
          <span className="whitespace-nowrap rounded-full border border-primary/20 bg-primary/[0.06] px-3 py-1 font-medium text-text">
            {t.precoAntes} <span className="text-base font-semibold">{t.preco}</span>
          </span>
        </p>

        <div className="fade-up topo-atraso-3 mt-9 flex flex-col items-center gap-4">
          <Link
            href="/app"
            className="natal-neve-botao relative inline-flex h-14 w-full max-w-md items-center justify-center rounded-full bg-gradient-to-r from-[#8f1226] via-[#b81c33] to-[#cf3b45] px-8 text-base font-semibold tracking-tight text-white shadow-[0_0_50px_-8px_rgba(192,31,53,0.9)] transition-[filter,transform] hover:-translate-y-0.5 hover:brightness-110"
          >
            {t.cta}
          </Link>
          <p className="text-sm text-muted">{t.abaixo}</p>
        </div>

        {/* O que dá para fazer: quatro atalhos, para quem chega entender em 3 segundos que não é só um chat. */}
        <ul className="fade-up topo-atraso-3 mx-auto mt-10 grid max-w-4xl grid-cols-2 gap-2.5 text-left sm:gap-3 lg:grid-cols-4">
          {t.chips.map((c) => {
            const Icone = ICONES[c.icone as keyof typeof ICONES] ?? MessagesSquare;
            return (
              <li key={c.titulo}>
                <a href={c.href} className="group flex h-full items-start gap-2.5 rounded-2xl border border-ink/10 bg-elevated/60 p-3 backdrop-blur transition-colors hover:border-primary/50 sm:p-4">
                  <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-primary/15 text-sky transition-colors group-hover:bg-primary/25">
                    <Icone size={18} aria-hidden="true" />
                  </span>
                  <span className="min-w-0">
                    <span className="block text-[14px] font-semibold leading-tight text-text sm:text-[15px]">{c.titulo}</span>
                    <span className="mt-0.5 block text-[12px] leading-snug text-muted sm:text-[13px]">{c.texto}</span>
                  </span>
                </a>
              </li>
            );
          })}
        </ul>
      </div>

      {/* O app numa janela */}
      <div id="topo-fim" className="relative mx-auto mt-14 hidden max-w-[1000px] px-5 pb-20 sm:mt-16 md:block lg:pb-28">
        <div className="pointer-events-none absolute inset-x-10 -top-10 bottom-10 rounded-[3rem] bg-[radial-gradient(closest-side,rgba(192,31,53,0.45),transparent)] blur-3xl" aria-hidden="true" />
        <div className="relative overflow-hidden rounded-[1.75rem] border border-ink/15 bg-elevated/80 p-2 shadow-elev backdrop-blur-xl sm:p-3">
          <div className="flex items-center gap-2 px-3 pb-2.5 pt-1" aria-hidden="true">
            <span className="h-2.5 w-2.5 rounded-full bg-ink/15" />
            <span className="h-2.5 w-2.5 rounded-full bg-ink/15" />
            <span className="h-2.5 w-2.5 rounded-full bg-ink/15" />
            <span className="ml-3 text-xs text-muted">{t.janela}</span>
          </div>
          <ChatTopo lang={lang} t={PAGINAS_COPY[lang].chat} />
        </div>
      </div>

      <BarraPreco t={VITRINE[lang].barra} planos={planos} />
    </section>
  );
}
