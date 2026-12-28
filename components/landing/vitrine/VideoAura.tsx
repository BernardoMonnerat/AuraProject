import { tr } from "@/lib/i18n/frases";
import type { Lang } from "@/lib/idiomas";
import { destacar } from "@/components/ui/Destaque";
import VideoAuraPlayer from "./VideoAuraPlayer";

/**
 * "Veja a Aura em 30 segundos" (28/12): a coruja apresenta o chat, o Aura Code e o Studio, logo depois do topo.
 * Vídeo feito no Remotion (koda-videos/src/auracoruja), sem som; português para pt e inglês para os outros idiomas.
 */
const TEXTO = {
  pt: {
    titulo: "Veja a Aura em 30 segundos",
    sub: "Conversa com as melhores IAs, sites no Aura Code e imagens no Studio, tudo num lugar só.",
    rotulo: "Vídeo de apresentação da Aura, sem som",
    tocar: "Tocar o vídeo",
    pausar: "Pausar o vídeo",
  },
  en: {
    titulo: "See Aura in 30 seconds",
    sub: "Chat with the best AIs, websites in Aura Code and images in Studio, all in one place.",
    rotulo: "Aura introduction video, no sound",
    tocar: "Play the video",
    pausar: "Pause the video",
  },
} as const;

export default function VideoAura({ lang }: { lang: Lang }) {
  const t = lang === "pt" ? TEXTO.pt : (Object.fromEntries(Object.entries(TEXTO.en).map(([k, v]) => [k, tr(lang, v)])) as Record<keyof typeof TEXTO.en, string>);
  const v = lang === "pt" ? "pt" : "en";
  return (
    <section className="relative mx-auto max-w-5xl px-5 pb-14 pt-4 sm:pb-20 sm:pt-6" aria-labelledby="video-aura-titulo">
      <div className="mb-7 text-center">
        <h2 id="video-aura-titulo" className="text-3xl font-semibold tracking-tight sm:text-5xl">{destacar(t.titulo, lang === "ja" || lang === "zh" ? 1 : 2)}</h2>
        <p className="mx-auto mt-3 max-w-2xl text-[15px] text-muted sm:text-lg">{t.sub}</p>
      </div>
      <VideoAuraPlayer src={`/videos/aura-coruja-${v}.mp4`} poster={`/videos/poster-${v}.jpg`} rotulo={t.rotulo} tocar={t.tocar} pausar={t.pausar} />
    </section>
  );
}
