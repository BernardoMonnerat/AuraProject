import { PaginaPrecos } from "@/components/site/Paginas";
import { PAGINAS_COPY } from "@/lib/paginas-copy";
import { metadataPagina } from "@/lib/seo";

const tp = PAGINAS_COPY.pt;
export const metadata = metadataPagina({ pagina: "precos" }, "pt", tp.precos.meta);

export default function Pagina() {
  return <PaginaPrecos lang="pt" />;
}
