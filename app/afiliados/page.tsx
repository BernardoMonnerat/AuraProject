import { PaginaAfiliados } from "@/components/site/PaginaAfiliados";
import { textoAfiliados } from "@/lib/afiliados-texto";
import { metadataPagina } from "@/lib/seo";

const t = textoAfiliados("pt");
export const metadata = metadataPagina({ pagina: "afiliados" }, "pt", { title: t.metaT, description: t.metaD });

export default function Pagina() {
  return <PaginaAfiliados lang="pt" />;
}
