import { imagemOg, OG_SIZE } from "@/lib/og";
import { paramsIdiomas, lerIdioma, type ParamsIdioma } from "./_idioma";

export const alt = "Aura";
export const size = OG_SIZE;
export const contentType = "image/png";
export const generateStaticParams = paramsIdiomas;

export default async function Image({ params }: ParamsIdioma) {
  return imagemOg(await lerIdioma(params));
}
