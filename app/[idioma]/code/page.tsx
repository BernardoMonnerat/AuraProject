import type { Metadata } from "next";
import { PaginaCode } from "@/components/site/PaginaCode";
import { CODE_SITE } from "@/lib/code-site-texto";
import { base } from "@/lib/idiomas";
import { metadataPagina } from "@/lib/seo";
import { lerIdioma, type ParamsIdioma } from "../_idioma";

export async function generateMetadata({ params }: ParamsIdioma): Promise<Metadata> {
  const lang = await lerIdioma(params);
  return metadataPagina({ pagina: "code" }, lang, CODE_SITE[base(lang)].meta);
}

export default async function Pagina({ params }: ParamsIdioma) {
  return <PaginaCode lang={await lerIdioma(params)} />;
}
