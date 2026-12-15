import { Check } from "lucide-react";
import Button from "@/components/ui/Button";
import { destacar } from "@/components/ui/Destaque";
import { comissaoDe } from "@/lib/afiliados";
import { textoAfiliados } from "@/lib/afiliados-texto";
import { PRECOS } from "@/lib/precos";
import { caminho } from "@/lib/rotas";
import type { Lang } from "@/lib/idiomas";
import Casca from "./Casca";
import JsonLdPagina from "./JsonLdPagina";
import { Cabecalho, migalhas } from "./Paginas";
import SimuladorAfiliado from "./SimuladorAfiliado";

const ENTRAR = "/login?next=/app/afiliados";

/** Programa de afiliados no site: quanto rende, como funciona e as regras completas. */
export function PaginaAfiliados({ lang }: { lang: Lang }) {
  const t = textoAfiliados(lang);
  const aqui = caminho({ pagina: "afiliados" }, lang);
  const passos = [[t.p1, t.d1], [t.p2, t.d2], [t.p3, t.d3]];
  return (
    <Casca lang={lang} onde={{ pagina: "afiliados" }}>
      <JsonLdPagina lang={lang} caminho={aqui} nome={t.metaT} descricao={t.metaD} migalhas={migalhas(lang, t.nome, aqui)} />
      <Cabecalho
        lang={lang}
        nome={t.nome}
        kicker={t.nome}
        titulo={t.titulo}
        sub={t.sub}
        visual={
          <div>
            <SimuladorAfiliado porPessoa={comissaoDe(PRECOS.pro.mensal, 1)} lang={lang} rotulo={t.calcL} resultado={t.calcR} nota={t.calcN} />
            <Button href={ENTRAR} size="lg" className="mt-4 w-full">{t.cta}</Button>
          </div>
        }
      />

      <section className="border-t border-line" aria-labelledby="como-afiliado">
        <div className="mx-auto max-w-content px-5 py-16 sm:py-24">
          <h2 id="como-afiliado" className="text-3xl font-semibold tracking-tight sm:text-4xl">{destacar(t.comoT)}</h2>
          <ol className="mt-10 grid gap-8 md:grid-cols-3 md:gap-10">
            {passos.map(([titulo, texto], i) => (
              <li key={titulo} className="border-t-2 border-primary/50 pt-5">
                <span className="text-sm tabular-nums text-sky" aria-hidden="true">{i + 1}</span>
                <h3 className="mt-2 text-xl font-semibold tracking-tight">{titulo}</h3>
                <p className="mt-2 leading-relaxed text-muted">{texto}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      <section id="regras" className="scroll-mt-20 border-t border-line" aria-labelledby="regras-afiliado">
        <div className="mx-auto grid max-w-content gap-10 px-5 py-16 sm:py-24 lg:grid-cols-[0.8fr_1.2fr]">
          <div>
            <h2 id="regras-afiliado" className="text-3xl font-semibold tracking-tight sm:text-4xl">{destacar(t.regrasT)}</h2>
            <Button href={ENTRAR} className="mt-6">{t.cta}</Button>
          </div>
          <ul className="divide-y divide-line rounded-2xl border border-line">
            {[t.r1, t.r2, t.r3, t.r4, t.r5, t.r6].map((r) => (
              <li key={r} className="flex gap-3 px-5 py-4 leading-relaxed">
                <Check size={18} className="mt-1 shrink-0 text-sky" aria-hidden="true" />
                <span>{r}</span>
              </li>
            ))}
          </ul>
        </div>
      </section>
    </Casca>
  );
}
