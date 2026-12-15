"use client";

import { useEffect } from "react";

/**
 * Vida para todas as páginas do site, sem mexer em cada uma:
 * - seções e cartões surgem suavemente ao entrar na tela (classe .revelado);
 * - cartões (.card) ganham um brilho azul que segue o mouse (variáveis --mx/--my);
 * - seções fora da tela ganham data-fora e param de se mexer (app/globals.css), para o site ficar leve;
 * - números marcados com data-contar="123" contam do zero quando aparecem.
 * Respeita quem pediu menos movimento no sistema.
 */
export default function EfeitosSite() {
  useEffect(() => {
    const main = document.getElementById("conteudo");
    if (!main) return;
    const calmo = matchMedia("(prefers-reduced-motion: reduce)").matches;

    const alvos = Array.from(main.querySelectorAll<HTMLElement>("section > div, .card, [data-revelar]")).filter((el) => !el.closest(".kc-root") && !el.closest("[data-sem-revelar]"));
    const io = new IntersectionObserver(
      (es) => {
        for (const e of es) {
          if (!e.isIntersecting) continue;
          const el = e.target as HTMLElement;
          el.classList.add("revelado");
          io.unobserve(el);
          const n = el.querySelectorAll<HTMLElement>("[data-contar]");
          n.forEach((c) => contar(c, calmo));
        }
      },
      { rootMargin: "0px 0px -8% 0px", threshold: 0.08 },
    );
    if (!calmo) {
      const alturaTela = window.innerHeight;
      alvos.forEach((el, i) => {
        // O que já está na primeira tela não some e volta: só anima o que vem depois.
        if (el.getBoundingClientRect().top < alturaTela * 0.9) return;
        el.classList.add("revelar");
        if (el.classList.contains("card")) el.style.transitionDelay = `${(i % 4) * 70}ms`;
        io.observe(el);
      });
    }

    // Pausa o que está fora da tela. A folga faz a animação já estar andando quando a seção chega.
    const pausa = new IntersectionObserver((es) => es.forEach((e) => e.target.toggleAttribute("data-fora", !e.isIntersecting)), { rootMargin: "120px 0px" });
    main.querySelectorAll("section").forEach((el) => pausa.observe(el));

    const mover = (e: PointerEvent) => {
      const card = (e.target as HTMLElement | null)?.closest?.(".card") as HTMLElement | null;
      if (!card) return;
      const r = card.getBoundingClientRect();
      card.style.setProperty("--mx", `${e.clientX - r.left}px`);
      card.style.setProperty("--my", `${e.clientY - r.top}px`);
    };
    main.addEventListener("pointermove", mover, { passive: true });
    return () => {
      io.disconnect();
      pausa.disconnect();
      main.removeEventListener("pointermove", mover);
    };
  }, []);
  return null;
}

function contar(el: HTMLElement, calmo: boolean) {
  const fim = Number(el.dataset.contar);
  if (!Number.isFinite(fim) || calmo) return;
  const ini = performance.now();
  const fmt = (v: number) => Math.round(v).toLocaleString(document.documentElement.lang || "pt-BR");
  const passo = (agora: number) => {
    const k = Math.min(1, (agora - ini) / 1100);
    el.textContent = fmt(fim * (1 - Math.pow(1 - k, 3)));
    if (k < 1) requestAnimationFrame(passo);
  };
  requestAnimationFrame(passo);
}
