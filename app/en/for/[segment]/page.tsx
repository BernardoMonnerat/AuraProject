import { notFound } from "next/navigation";
import type { Metadata } from "next";
import LandingSegmento from "@/components/site/LandingSegmento";
import { SEGMENTO_COPY } from "@/lib/segmentos";
import { SEGMENTOS, SLUG_SEGMENTO, segmentoPorSlug } from "@/lib/rotas";
import { metadataPagina } from "@/lib/seo";

type Props = { params: Promise<{ segment: string }> };

export const dynamicParams = false;
export function generateStaticParams() {
  return SEGMENTOS.map((s) => ({ segment: SLUG_SEGMENTO[s].en }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const id = segmentoPorSlug((await params).segment, "en");
  return id ? metadataPagina({ segmento: id }, "en", SEGMENTO_COPY.en[id].meta) : {};
}

export default async function Pagina({ params }: Props) {
  const id = segmentoPorSlug((await params).segment, "en");
  if (!id) notFound();
  return <LandingSegmento lang="en" segmento={id} />;
}
