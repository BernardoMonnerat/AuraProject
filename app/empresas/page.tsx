import { PaginaEmpresas } from "@/components/site/PaginaEmpresas";
import { EMPRESAS } from "@/lib/empresas-texto";
import { metadataPagina } from "@/lib/seo";

export const metadata = metadataPagina({ pagina: "empresas" }, "pt", EMPRESAS.pt.meta);

export default function Pagina() {
  return <PaginaEmpresas lang="pt" />;
}
