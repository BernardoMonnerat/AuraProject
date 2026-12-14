import { paramsIdiomas, lerIdioma, type ParamsIdioma } from "./_idioma";
import { idioma as infoIdioma } from "@/lib/idiomas";

export const dynamicParams = false;
export const generateStaticParams = paramsIdiomas;

/** O layout raiz declara pt-BR; aqui o documento passa a ter o idioma (e a direção, no árabe, hebraico…) da rota. */
export default async function LayoutIdioma({ children, params }: ParamsIdioma & { children: React.ReactNode }) {
  const i = infoIdioma(await lerIdioma(params));
  const js = `document.documentElement.lang=${JSON.stringify(i.tag)};document.documentElement.dir=${JSON.stringify(i.dir ?? "ltr")}`;
  return (
    <>
      <script dangerouslySetInnerHTML={{ __html: js }} />
      {children}
    </>
  );
}
