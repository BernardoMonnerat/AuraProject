"use client";

import { useEffect, useRef, useState } from "react";
import dynamic from "next/dynamic";

/** O globo só é baixado e montado quando está chegando na tela. */
const SnowGlobe = dynamic(() => import("@/components/ui/snow-globe"), { ssr: false });

/**
 * Globo de neve 3D da Aura. Arrastar gira, tocar ou apertar Espaço chacoalha. Ele se mexe sozinho uma vez quando aparece,
 * para mostrar que é de verdade; `aoChacoalhar` só é chamado quando foi a pessoa que chacoalhou.
 */
export default function GloboNeve({ faixa, rotulo, aoChacoalhar, className }: { faixa: string; rotulo: string; aoChacoalhar: () => void; className?: string }) {
  const caixa = useRef<HTMLDivElement>(null);
  const [perto, setPerto] = useState(false);
  const [mostra, setMostra] = useState(0);
  const sozinho = useRef(false);

  useEffect(() => {
    const el = caixa.current;
    if (!el) return;
    const chegando = new IntersectionObserver((e) => {
      if (!e.some((x) => x.isIntersecting)) return;
      setPerto(true);
      chegando.disconnect();
    }, { rootMargin: "350px" });
    let espera = 0;
    const visivel = new IntersectionObserver((e) => {
      if (!e.some((x) => x.isIntersecting)) return;
      visivel.disconnect();
      espera = window.setTimeout(() => {
        sozinho.current = true;
        setMostra(1);
      }, 1100);
    }, { threshold: 0.6 });
    chegando.observe(el);
    visivel.observe(el);
    return () => {
      chegando.disconnect();
      visivel.disconnect();
      window.clearTimeout(espera);
    };
  }, []);

  return (
    <div ref={caixa} className={className} style={{ background: "#174a3b" }}>
      {perto && (
        <SnowGlobe
          label={faixa}
          ariaLabel={rotulo}
          trigger={mostra}
          maxDpr={1.25}
          sway={false}
          deviceMotion
          background="#174a3b"
          floor="#1d5544"
          cabinColor="#b01a30"
          doorColor="#f2c76a"
          pineColor="#2a7a5a"
          bandColor="#3a0710"
          accent="#f2c76a"
          veinColor="#c9a86a"
          style={{ minHeight: 0 }}
          onShake={() => {
            if (sozinho.current) sozinho.current = false;
            else aoChacoalhar();
          }}
        />
      )}
    </div>
  );
}
