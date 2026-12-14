import { notFound } from "next/navigation";
import type { Metadata } from "next";
import LandingSegmento from "@/components/site/LandingSegmento";
import { SEGMENTO_COPY } from "@/lib/segmentos";
import { SEGMENTOS, slugSegmento, segmentoPorSlug } from "@/lib/rotas";
import { metadataPagina } from "@/lib/seo";

type Props = { params: Promise<{ segmento: string }> };

export const dynamicParams = false;
export function generateStaticParams() {
  return SEGMENTOS.map((s) => ({ segmento: slugSegmento(s, "pt") }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const id = segmentoPorSlug((await params).segmento, "pt");
  return id ? metadataPagina({ segmento: id }, "pt", SEGMENTO_COPY.pt[id].meta) : {};
}

export default async function Pagina({ params }: Props) {
  const id = segmentoPorSlug((await params).segmento, "pt");
  if (!id) notFound();
  return <LandingSegmento lang="pt" segmento={id} />;
}
