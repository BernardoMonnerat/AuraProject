import { PaginaCode } from "@/components/site/PaginaCode";
import { CODE_SITE } from "@/lib/code-site-texto";
import { metadataPagina } from "@/lib/seo";

export const metadata = metadataPagina({ pagina: "code" }, "pt", CODE_SITE.pt.meta);

export default function Pagina() {
  return <PaginaCode lang="pt" />;
}
