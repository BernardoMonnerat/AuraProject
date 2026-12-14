import type { Metadata } from "next";
import { PaginaPrecos } from "@/components/site/Paginas";
import { PAGINAS_COPY } from "@/lib/paginas-copy";
import { metadataPagina } from "@/lib/seo";
import { lerIdioma, type ParamsIdioma } from "../_idioma";

export async function generateMetadata({ params }: ParamsIdioma): Promise<Metadata> {
  const lang = await lerIdioma(params);
  return metadataPagina({ pagina: "precos" }, lang, PAGINAS_COPY[lang].precos.meta);
}

export default async function Pagina({ params }: ParamsIdioma) {
  return <PaginaPrecos lang={await lerIdioma(params)} />;
}
