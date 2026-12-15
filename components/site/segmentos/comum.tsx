import { tr } from "@/lib/i18n/frases";
import Link from "next/link";
import Image from "next/image";
import { Check } from "lucide-react";
import Button from "@/components/ui/Button";
import { COPY, type Lang } from "@/lib/landing-copy";
import { PAGINAS_COPY } from "@/lib/paginas-copy";
import { SEGMENTO_COPY } from "@/lib/segmentos";
import { VITRINE } from "@/lib/vitrine-copy";
import { caminho, type SegmentoId } from "@/lib/rotas";

/** O que cada página de segmento com desenho próprio recebe. */
export type PropsSegmento = { lang: Lang; segmento: SegmentoId };

export const textos = (lang: Lang, segmento: SegmentoId) => ({
  s: SEGMENTO_COPY[lang][segmento],
  tp: PAGINAS_COPY[lang],
  t: COPY[lang],
  home: caminho({ pagina: "home" }, lang),
});

/** Início / Nome do segmento. */
export function Trilha({ lang, segmento, className = "" }: PropsSegmento & { className?: string }) {
  const { s, tp, home } = textos(lang, segmento);
  return (
    <nav aria-label={lang === "pt" ? "Trilha" : tr(lang, "Breadcrumb")} className={`text-sm text-muted ${className}`}>
      <Link href={home} className="hover:text-text">{tp.migalha.inicio}</Link>
      <span aria-hidden="true"> / </span>
      <span aria-current="page">{s.menu}</span>
    </nav>
  );
}

/** Botões, garantias e a âncora de preço real (assinaturas separadas), iguais em todas as páginas de segmento. */
export function Acoes({ lang, segmento, cor = "text-sky" }: PropsSegmento & { cor?: string }) {
  const { s, tp, t } = textos(lang, segmento);
  return (
    <>
      <div className="mt-8 flex flex-col gap-3 sm:flex-row">
        <Button size="lg" href="/app">{tp.segmento.cta}</Button>
        <Button size="lg" variant="secondary" href="#planos">{tp.segmento.assinar[s.hero.plano]}</Button>
      </div>
      <ul className="mt-6 flex flex-wrap gap-x-5 gap-y-2 text-sm text-muted">
        {t.hero.trust.map((item) => (
          <li key={item} className="inline-flex items-center gap-1.5">
            <Check size={14} className={cor} aria-hidden="true" />
            {item}
          </li>
        ))}
      </ul>
      <p className="mt-5 text-sm text-muted">
        <s className="decoration-[#f87171] decoration-2">{VITRINE[lang].barra.ancora}</s>{" "}
        <span className="font-semibold text-text">{tp.segmento.precoNota}</span>
      </p>
    </>
  );
}

/** Foto gerada no Canva para a página, sempre com o selo de imagem ilustrativa. */
export function FotoIlustrativa({ src, alt, lang, className = "", prioridade = false }: { src: string; alt: string; lang: Lang; className?: string; prioridade?: boolean }) {
  return (
    <figure className={`relative m-0 overflow-hidden ${className}`}>
      <Image src={src} alt={alt} fill sizes="(min-width: 1024px) 560px, 100vw" className="object-cover" priority={prioridade} />
      <figcaption className="absolute right-3 top-3 rounded-full border border-white/15 bg-black/55 px-2.5 py-1 text-[10px] text-white/85 backdrop-blur">
        {lang === "pt" ? "Imagem ilustrativa" : tr(lang, "Illustrative image")}
      </figcaption>
    </figure>
  );
}
