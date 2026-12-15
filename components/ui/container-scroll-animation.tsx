"use client";

import { useMovimentoReduzido } from "@/lib/use-movimento-reduzido";
import React, { useRef } from "react";
import { motion, useScroll, useTransform, type MotionValue } from "motion/react";

/**
 * Moldura que "levanta" ao rolar a página: começa inclinada para trás e fica de frente conforme a pessoa rola.
 * Base: container-scroll-animation do Aceternity (21st.dev), com a biblioteca "motion" que o projeto já usa
 * (mesma API do framer-motion). Diferenças: a altura vem do conteúdo (a janela do app já tem a sua), a moldura
 * usa as cores do site e, com "reduzir movimento" ligado, nada gira.
 */
export const ContainerScroll = ({ titleComponent, children }: { titleComponent: string | React.ReactNode; children: React.ReactNode }) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const { scrollYProgress } = useScroll({ target: containerRef, offset: ["start end", "center center"] });
  const [isMobile, setIsMobile] = React.useState(false);
  const parado = useMovimentoReduzido();

  React.useEffect(() => {
    const checkMobile = () => setIsMobile(window.innerWidth <= 768);
    checkMobile();
    window.addEventListener("resize", checkMobile);
    return () => window.removeEventListener("resize", checkMobile);
  }, []);

  const rotate = useTransform(scrollYProgress, [0, 1], parado ? [0, 0] : [24, 0]);
  const scale = useTransform(scrollYProgress, [0, 1], parado ? [1, 1] : isMobile ? [0.85, 1] : [1.05, 1]);
  const translate = useTransform(scrollYProgress, [0, 1], parado ? [0, 0] : [0, -60]);

  return (
    <div className="relative flex items-center justify-center px-0 py-4 md:px-6" ref={containerRef}>
      <div className="relative w-full" style={{ perspective: "1000px" }}>
        <Header translate={translate} titleComponent={titleComponent} />
        <Card rotate={rotate} translate={translate} scale={scale}>
          {children}
        </Card>
      </div>
    </div>
  );
};

export const Header = ({ translate, titleComponent }: { translate: MotionValue<number>; titleComponent: React.ReactNode }) => (
  <motion.div style={{ translateY: translate }} className="mx-auto max-w-5xl text-center">
    {titleComponent}
  </motion.div>
);

export const Card = ({ rotate, scale, children }: { rotate: MotionValue<number>; scale: MotionValue<number>; translate: MotionValue<number>; children: React.ReactNode }) => (
  <motion.div
    style={{
      rotateX: rotate,
      scale,
      transformOrigin: "50% 0%",
      boxShadow: "0 0 #0000004d, 0 9px 20px #0000004a, 0 37px 37px #00000042, 0 84px 50px #00000026, 0 149px 60px #0000000a, 0 233px 65px #00000003",
    }}
    className="mx-auto mt-8 w-full max-w-6xl rounded-[30px] border-4 border-[#2b3a5c] bg-[#0b1226] p-1.5 md:p-3"
  >
    <div className="h-full w-full overflow-hidden rounded-[22px]">{children}</div>
  </motion.div>
);
