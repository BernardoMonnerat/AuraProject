import { imagemOg, OG_SIZE } from "@/lib/og";
import { COPY } from "@/lib/landing-copy";

export const alt = COPY.pt.meta.ogAlt;
export const size = OG_SIZE;
export const contentType = "image/png";

export default function Imagem() {
  return imagemOg("pt");
}
