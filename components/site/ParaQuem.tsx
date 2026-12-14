import { destacar } from "@/components/ui/Destaque";
import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import type { Lang } from "@/lib/landing-copy";
import { PAGINAS_COPY } from "@/lib/paginas-copy";
import { SEGMENTO_COPY } from "@/lib/segmentos";
import { SEGMENTOS, caminho, type SegmentoId } from "@/lib/rotas";
import { ICONE_SEGMENTO } from "./icones";

/** Grade de perfis com link para a landing page de cada um. `sem` esconde o perfil da página atual. */
export default function ParaQuem({ lang, sem, compacto = false }: { lang: Lang; sem?: SegmentoId; compacto?: boolean }) {
  const t = PAGINAS_COPY[lang];
  const lista = SEGMENTOS.filter((s) => s !== sem);
  return (
    <section id="para-quem" className="scroll-mt-20 border-t border-line" aria-labelledby="para-quem-titulo">
      <div className="mx-auto max-w-content px-5 py-20 sm:py-24">
        <div className="max-w-2xl">
          <p className="text-sm font-medium text-sky">{compacto ? t.segmento.outros : t.paraQuem.kicker}</p>
          <h2 id="para-quem-titulo" className="mt-3 text-3xl font-semibold tracking-tight sm:text-4xl">
            {destacar(compacto ? t.segmento.outros : t.paraQuem.titulo)}
          </h2>
          {!compacto && <p className="mt-4 text-lg text-muted">{t.paraQuem.sub}</p>}
        </div>
        <ul className={`mt-10 grid gap-4 sm:grid-cols-2 ${lista.length === 5 ? "lg:grid-cols-5" : "lg:grid-cols-4"}`}>
          {lista.map((s) => {
            const seg = SEGMENTO_COPY[lang][s];
            const Icone = ICONE_SEGMENTO[s];
            return (
              <li key={s}>
                <Link
                  href={caminho({ segmento: s }, lang)}
                  className="card group flex h-full flex-col p-5 transition-all hover:-translate-y-0.5 hover:border-primary/40 hover:shadow-glow"
                >
                  <span className="grid h-10 w-10 place-items-center rounded-xl bg-primary/10 text-sky">
                    <Icone size={20} aria-hidden="true" />
                  </span>
                  <span className="mt-4 font-semibold">{seg.menu}</span>
                  <span className="mt-1 flex-1 text-sm text-muted">{seg.menuDesc}</span>
                  <span className="mt-4 inline-flex items-center gap-1 text-sm font-medium text-sky">
                    {t.paraQuem.ver}
                    <ArrowUpRight size={15} className="transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5" aria-hidden="true" />
                  </span>
                </Link>
              </li>
            );
          })}
        </ul>
      </div>
    </section>
  );
}
