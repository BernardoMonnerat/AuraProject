import { notFound } from "next/navigation";
import type { Metadata } from "next";
import LandingSegmento from "@/components/site/LandingSegmento";
import { SEGMENTO_COPY } from "@/lib/segmentos";
import { CODIGOS_COM_PREFIXO } from "@/lib/idiomas";
import { SEGMENTOS, slugSegmento, segmentoPorSlug } from "@/lib/rotas";
import { metadataPagina } from "@/lib/seo";
import { lerIdioma } from "../../_idioma";

type Props = { params: Promise<{ idioma: string; segment: string }> };

export const dynamicParams = false;
export function generateStaticParams() {
  return CODIGOS_COM_PREFIXO.flatMap((idioma) => SEGMENTOS.map((s) => ({ idioma, segment: slugSegmento(s, idioma) })));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const p = await params;
  const lang = await lerIdioma(Promise.resolve(p));
  const id = segmentoPorSlug(p.segment, lang);
  return id ? metadataPagina({ segmento: id }, lang, SEGMENTO_COPY[lang][id].meta) : {};
}

export default async function Pagina({ params }: Props) {
  const p = await params;
  const lang = await lerIdioma(Promise.resolve(p));
  const id = segmentoPorSlug(p.segment, lang);
  if (!id) notFound();
  return <LandingSegmento lang={lang} segmento={id} />;
}
