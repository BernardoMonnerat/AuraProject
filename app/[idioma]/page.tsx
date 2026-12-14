import type { Metadata } from "next";
import Landing from "@/components/landing/Landing";
import { metadataDe } from "@/lib/seo";
import { lerIdioma, type ParamsIdioma } from "./_idioma";

export async function generateMetadata({ params }: ParamsIdioma): Promise<Metadata> {
  return metadataDe(await lerIdioma(params));
}

export default async function PaginaIdioma({ params }: ParamsIdioma) {
  return <Landing lang={await lerIdioma(params)} />;
}
