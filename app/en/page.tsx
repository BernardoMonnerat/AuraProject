import Landing from "@/components/landing/Landing";
import { metadataDe } from "@/lib/seo";

export const metadata = metadataDe("en");

export default function PageEn() {
  return <Landing lang="en" />;
}
