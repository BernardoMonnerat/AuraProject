import type { Metadata } from "next";
import { PaginaEmpresas } from "@/components/site/PaginaEmpresas";
import { EMPRESAS } from "@/lib/empresas-texto";
import { metadataPagina } from "@/lib/seo";
import { lerIdioma, type ParamsIdioma } from "../_idioma";

export async function generateMetadata({ params }: ParamsIdioma): Promise<Metadata> {
  const lang = await lerIdioma(params);
  return metadataPagina({ pagina: "empresas" }, lang, EMPRESAS[lang].meta);
}

export default async function Pagina({ params }: ParamsIdioma) {
  return <PaginaEmpresas lang={await lerIdioma(params)} />;
}
