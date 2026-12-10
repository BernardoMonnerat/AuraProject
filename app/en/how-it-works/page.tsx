import { PaginaComo } from "@/components/site/Paginas";
import { PAGINAS_COPY } from "@/lib/paginas-copy";
import { metadataPagina } from "@/lib/seo";

const tp = PAGINAS_COPY.en;
export const metadata = metadataPagina({ pagina: "como" }, "en", tp.como.meta);

export default function Pagina() {
  return <PaginaComo lang="en" />;
}
