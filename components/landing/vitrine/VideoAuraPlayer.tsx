"use client";

import { useEffect, useRef, useState } from "react";
import { Pause, Play } from "lucide-react";

/**
 * Vídeo curto da Aura (28/12): mudo, só baixa e toca quando aparece na tela e pausa quando sai.
 * Com "menos movimento" ligado no aparelho, não toca sozinho: fica a capa e o botão de tocar.
 */
export default function VideoAuraPlayer({ src, poster, rotulo, tocar, pausar }: { src: string; poster: string; rotulo: string; tocar: string; pausar: string }) {
  const ref = useRef<HTMLVideoElement>(null);
  const [tocando, setTocando] = useState(false);

  useEffect(() => {
    const v = ref.current;
    if (!v) return;
    const calmo = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (calmo) return;
    const obs = new IntersectionObserver(
      ([e]) => {
        if (e.isIntersecting) v.play().catch(() => {});
        else v.pause();
      },
      { threshold: 0.45 },
    );
    obs.observe(v);
    return () => obs.disconnect();
  }, []);

  return (
    <div className="group relative overflow-hidden rounded-[28px] border border-primary/20 bg-[#050d24] shadow-elev">
      <video
        ref={ref}
        src={src}
        poster={poster}
        muted
        playsInline
        loop
        preload="none"
        aria-label={rotulo}
        onPlay={() => setTocando(true)}
        onPause={() => setTocando(false)}
        className="block aspect-video w-full"
      />
      <button
        type="button"
        onClick={() => {
          const v = ref.current;
          if (!v) return;
          if (v.paused) v.play().catch(() => {});
          else v.pause();
        }}
        aria-label={tocando ? pausar : tocar}
        className="absolute bottom-3 right-3 grid h-10 w-10 place-items-center rounded-full bg-black/45 text-white opacity-80 backdrop-blur transition hover:opacity-100 focus-visible:opacity-100"
      >
        {tocando ? <Pause size={16} /> : <Play size={16} />}
      </button>
    </div>
  );
}
