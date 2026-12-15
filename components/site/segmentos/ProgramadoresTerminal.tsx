"use client";

import { AnimatedSpan, Terminal, TypingAnimation } from "@/components/ui/magicui/terminal";

export type LinhasTerminal = {
  comando: string;
  lendo: string;
  escolhida: string;
  motivo: string;
  raiox: string;
  diff: { sinal: "+" | "-"; texto: string }[];
  fim: string;
};

/** Terminal (Magic UI) com um pedido de código passando pela Aura: escolha da IA, Raio-X e o resultado. */
export function ProgramadoresTerminal({ t }: { t: LinhasTerminal }) {
  return (
    <Terminal className="font-mono shadow-[0_30px_80px_-30px_rgba(74,222,128,0.35)]">
      <TypingAnimation className="text-[#e5ffe9]" duration={28}>{`$ ${t.comando}`}</TypingAnimation>
      <AnimatedSpan className="text-white/50">{t.lendo}</AnimatedSpan>
      <AnimatedSpan className="text-[#4ade80]">{`✔ ${t.escolhida}`}</AnimatedSpan>
      <AnimatedSpan className="text-white/60">{`  ${t.motivo}`}</AnimatedSpan>
      <AnimatedSpan className="text-[#2f9e73]">{`ℹ ${t.raiox}`}</AnimatedSpan>
      {t.diff.map((d, i) => (
        <AnimatedSpan key={i} className={d.sinal === "+" ? "text-[#4ade80]" : "text-[#f87171]"}>
          {`${d.sinal} ${d.texto}`}
        </AnimatedSpan>
      ))}
      <TypingAnimation className="text-[#e5ffe9]" duration={22}>{t.fim}</TypingAnimation>
    </Terminal>
  );
}
