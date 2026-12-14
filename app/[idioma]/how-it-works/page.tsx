import type { Metadata } from "next";
import { PaginaComo } from "@/components/site/Paginas";
import { PAGINAS_COPY } from "@/lib/paginas-copy";
import { metadataPagina } from "@/lib/seo";
import { lerIdioma, type ParamsIdioma } from "../_idioma";

export async function generateMetadata({ params }: ParamsIdioma): Promise<Metadata> {
  const lang = await lerIdioma(params);
  return metadataPagina({ pagina: "como" }, lang, PAGINAS_COPY[lang].como.meta);
}

export default async function Pagina({ params }: ParamsIdioma) {
  return <PaginaComo lang={await lerIdioma(params)} />;
}
