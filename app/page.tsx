import Landing from "@/components/landing/Landing";
import { metadataDe } from "@/lib/seo";

export const metadata = metadataDe("pt");

export default function PaginaPt() {
  return <Landing lang="pt" />;
}
