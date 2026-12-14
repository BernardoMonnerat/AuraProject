import { notFound } from "next/navigation";
import { CODIGOS_COM_PREFIXO, ehIdioma, type Lang } from "@/lib/idiomas";

/** Rotas com o idioma na frente ("/en", "/es", "/ja"…). Português fica na raiz e não passa por aqui. */
export type ParamsIdioma = { params: Promise<{ idioma: string }> };
export const paramsIdiomas = () => CODIGOS_COM_PREFIXO.map((idioma) => ({ idioma }));

export async function lerIdioma(params: Promise<{ idioma: string }>): Promise<Lang> {
  const { idioma } = await params;
  if (!ehIdioma(idioma) || idioma === "pt") notFound();
  return idioma;
}
