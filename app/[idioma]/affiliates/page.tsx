import type { Metadata } from "next";
import { PaginaAfiliados } from "@/components/site/PaginaAfiliados";
import { textoAfiliados } from "@/lib/afiliados-texto";
import { metadataPagina } from "@/lib/seo";
import { lerIdioma, type ParamsIdioma } from "../_idioma";

export async function generateMetadata({ params }: ParamsIdioma): Promise<Metadata> {
  const lang = await lerIdioma(params);
  const t = textoAfiliados(lang);
  return metadataPagina({ pagina: "afiliados" }, lang, { title: t.metaT, description: t.metaD });
}

export default async function Pagina({ params }: ParamsIdioma) {
  return <PaginaAfiliados lang={await lerIdioma(params)} />;
}
