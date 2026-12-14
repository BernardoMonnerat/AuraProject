import type { Metadata } from "next";
import { PaginaComparar } from "@/components/site/Paginas";
import { PAGINAS_COPY } from "@/lib/paginas-copy";
import { metadataPagina } from "@/lib/seo";
import { lerIdioma, type ParamsIdioma } from "../_idioma";

export async function generateMetadata({ params }: ParamsIdioma): Promise<Metadata> {
  const lang = await lerIdioma(params);
  return metadataPagina({ pagina: "comparar" }, lang, PAGINAS_COPY[lang].comparar.meta);
}

export default async function Pagina({ params }: ParamsIdioma) {
  return <PaginaComparar lang={await lerIdioma(params)} />;
}
