import type { Metadata } from "next";
import { PaginaStudio } from "@/components/site/PaginaStudio";
import { STUDIO_TEXTO } from "@/lib/studio-texto";
import { base } from "@/lib/idiomas";
import { metadataPagina } from "@/lib/seo";
import { lerIdioma, type ParamsIdioma } from "../_idioma";

export async function generateMetadata({ params }: ParamsIdioma): Promise<Metadata> {
  const lang = await lerIdioma(params);
  return metadataPagina({ pagina: "studio" }, lang, STUDIO_TEXTO[base(lang)].site.meta);
}

export default async function Pagina({ params }: ParamsIdioma) {
  return <PaginaStudio lang={await lerIdioma(params)} />;
}
