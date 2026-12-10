import { imagemOg, OG_SIZE } from "@/lib/og";
import { COPY } from "@/lib/landing-copy";

export const alt = COPY.en.meta.ogAlt;
export const size = OG_SIZE;
export const contentType = "image/png";

export default function Image() {
  return imagemOg("en");
}
