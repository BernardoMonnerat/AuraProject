import { PaginaComparar } from "@/components/site/Paginas";
import { PAGINAS_COPY } from "@/lib/paginas-copy";
import { metadataPagina } from "@/lib/seo";

const tp = PAGINAS_COPY.en;
export const metadata = metadataPagina({ pagina: "comparar" }, "en", tp.comparar.meta);

export default function Pagina() {
  return <PaginaComparar lang="en" />;
}
