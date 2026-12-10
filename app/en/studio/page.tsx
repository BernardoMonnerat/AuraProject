import { PaginaStudio } from "@/components/site/PaginaStudio";
import { STUDIO_TEXTO } from "@/lib/studio-texto";
import { metadataPagina } from "@/lib/seo";

export const metadata = metadataPagina({ pagina: "studio" }, "en", STUDIO_TEXTO.en.site.meta);

export default function Pagina() {
  return <PaginaStudio lang="en" />;
}
