"use client";

import { useTr } from "@/components/site/Frases";
/**
 * Painel de uso do assinante, no visual "glassy-dashboard" do 21st.dev (o mesmo do EvoLens), em azul.
 * Dados de EXEMPLO (avisado na tela): mostra o que o cliente acompanha, mensagens, cota das IAs top e quem respondeu.
 */
import { destacar } from "@/components/ui/Destaque";
import { useEffect, useState } from "react";
import { Coins, Gauge, MessageSquare } from "lucide-react";
import { BarraH, Metrica, Painel, Rosca } from "@/components/ui/painel-vidro";
import { estilosVidro } from "@/components/ui/estilos-vidro";
import type { PaginasCopy } from "@/lib/paginas-copy";

export default function PainelRaioX({ t, lang }: { t: PaginasCopy["como"]["painel"]; lang: "pt" | "en" }) {
  const [tema, setTema] = useState<"dark" | "light">("dark");
  useEffect(() => {
    const ler = () => setTema(document.documentElement.classList.contains("light") ? "light" : "dark");
    ler();
    const obs = new MutationObserver(ler);
    obs.observe(document.documentElement, { attributes: true, attributeFilter: ["class"] });
    return () => obs.disconnect();
  }, []);

  const pt = lang === "pt";
  const trd = useTr();
  const partes = [
    { label: "Grok", valor: 290, tom: "ink" as const },
    { label: "Claude", valor: 190, tom: "coral" as const },
    { label: "GPT", valor: 95, tom: "teal" as const },
    { label: "Gemini", valor: 65, tom: "ochre" as const },
  ];
  const tarefas = pt
    ? [["Perguntas rápidas", 210], ["Escrita", 190], ["Análise", 140], ["Código", 100]]
    : [[trd("Quick questions"), 210], [trd("Writing"), 190], [trd("Analysis"), 140], [trd("Code"), 100]];

  return (
    <section className="border-t border-line" aria-labelledby="painel-titulo">
      <style>{estilosVidro}</style>
      <div className="mx-auto max-w-content px-5 py-20 sm:py-24">
        <div className="max-w-2xl">
          <p className="text-sm font-medium text-sky">{t.kicker}</p>
          <h2 id="painel-titulo" className="mt-3 text-3xl font-semibold tracking-tight sm:text-4xl">{destacar(t.titulo)}</h2>
          <p className="mt-4 text-lg text-muted">{t.sub}</p>
        </div>
        <div className="gd-app gd-embutido mt-10" data-theme={tema}>
          <div className="grid gap-3">
            <div className="grid gap-3 sm:grid-cols-3">
              <Metrica titulo={t.mensagens} icone={<MessageSquare />} valor={640} detalhe={t.detalhe} />
              <Metrica titulo={t.cota} icone={<Gauge />} valor={78} formato="pct" detalhe={pt ? "renova dia 1º" : trd("renews on the 1st")} />
              <Metrica titulo={t.economia} icone={<Coins />} valor={237} detalhe={pt ? "reais no mês" : trd("saved this month, in your currency")} tom="teal" />
            </div>
            <div className="grid gap-3 lg:grid-cols-[1.1fr_0.9fr]">
              <Painel titulo={t.porIa} subtitulo={t.detalhe}>
                <Rosca partes={partes} total={640} rotuloTotal={t.total} />
              </Painel>
              <Painel titulo={t.tarefas} subtitulo={t.detalhe}>
                <div className="grid gap-3 pt-2">
                  {tarefas.map(([label, v]) => (
                    <BarraH key={label as string} label={label as string} valor={v as number} max={210} tom="ink" />
                  ))}
                </div>
              </Painel>
            </div>
          </div>
          <p className="mt-3 text-right text-xs text-white/80">{t.aviso}</p>
        </div>
      </div>
    </section>
  );
}
