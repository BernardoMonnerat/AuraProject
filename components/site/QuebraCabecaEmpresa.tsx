"use client";

import { useTr } from "@/components/site/Frases";
import { Clapperboard, Code2, ListChecks, Megaphone, Sparkles, TrendingUp, Users } from "lucide-react";
import LegoOnboarding, { type PecaLego, type TextosLego } from "@/components/ui/interactive-tech-stack-builder";

const DADOS = {
  pt: {
    kicker: "Monte a sua",
    titulo: ["A sua empresa é um quebra-cabeça.", "A Aura tem as peças."],
    sub: "Cada peça é uma parte da Aura que resolve um problema do dia a dia. Clique para encaixar e veja o que muda.",
    pecas: [
      { id: "ias", nome: "Todas as IAs", studs: 4, cor: "#056e9e", icon: Sparkles, resolve: "nada de cada pessoa pagar uma IA diferente em dólar. GPT, Claude, Gemini e outras numa assinatura em reais." },
      { id: "marketing", nome: "Marketing", studs: 2, cor: "#235fe1", icon: Megaphone, resolve: "posts, anúncios e e-mails escritos seguindo as regras da marca." },
      { id: "trafego", nome: "Tráfego", studs: 2, cor: "#5759d4", icon: TrendingUp, resolve: "a planilha dos anúncios vira um resumo do que mudar na verba." },
      { id: "tarefas", nome: "Tarefas", studs: 4, cor: "#026f89", icon: ListChecks, resolve: "a IA lê uma conversa ou reunião e transforma em tarefas com responsável." },
      { id: "code", nome: "Code", studs: 2, cor: "#1d4ed8", icon: Code2, resolve: "aquele site ou sisteminha que nunca sai do papel, montado a partir de um pedido." },
      { id: "studio", nome: "Studio", studs: 2, cor: "#7c3aed", icon: Clapperboard, resolve: "imagens e vídeos de divulgação sem contratar produção." },
      { id: "equipe", nome: "Equipe", studs: 2, cor: "#006ea8", icon: Users, resolve: "o gestor define as regras e acompanha o uso de cada pessoa." },
    ],
    textos: {
      base: "Sua empresa",
      vazio: "Escolha as peças",
      progresso: (n, t) => `${n} de ${t} peças`,
      encaixar: (n) => `Encaixar ${n} na sua empresa`,
      soltar: (n) => `Tirar ${n}`,
      tudo: "Encaixar tudo",
      recomecar: "Recomeçar",
      continuar: "Ver planos para empresas",
      resolvidos: "Problemas resolvidos",
      dica: "Clique numa peça para encaixar.",
    } as TextosLego,
  },
  en: {
    kicker: "Build yours",
    titulo: ["Your company is a puzzle.", "Aura has the pieces."],
    sub: "Each piece is a part of Aura that solves an everyday problem. Click to snap it in and see what changes.",
    pecas: [
      { id: "ias", nome: "All the AIs", studs: 4, cor: "#056e9e", icon: Sparkles, resolve: "no more each person paying for a different AI. GPT, Claude, Gemini and more in one subscription." },
      { id: "marketing", nome: "Marketing", studs: 2, cor: "#235fe1", icon: Megaphone, resolve: "posts, ads and emails written following your brand rules." },
      { id: "trafego", nome: "Ads", studs: 2, cor: "#5759d4", icon: TrendingUp, resolve: "your ads spreadsheet becomes a summary of what to change in the budget." },
      { id: "tarefas", nome: "Tasks", studs: 4, cor: "#026f89", icon: ListChecks, resolve: "AI reads a chat or meeting and turns it into tasks with an owner." },
      { id: "code", nome: "Code", studs: 2, cor: "#1d4ed8", icon: Code2, resolve: "that site or small system that never gets built, made from one request." },
      { id: "studio", nome: "Studio", studs: 2, cor: "#7c3aed", icon: Clapperboard, resolve: "promo images and videos without hiring production." },
      { id: "equipe", nome: "Team", studs: 2, cor: "#006ea8", icon: Users, resolve: "managers set the rules and follow each person's usage." },
    ],
    textos: {
      base: "Your company",
      vazio: "Pick the pieces",
      progresso: (n, t) => `${n} of ${t} pieces`,
      encaixar: (n) => `Snap ${n} onto your company`,
      soltar: (n) => `Remove ${n}`,
      tudo: "Snap everything",
      recomecar: "Start over",
      continuar: "See business plans",
      resolvidos: "Problems solved",
      dica: "Click a piece to snap it in.",
    } as TextosLego,
  },
} satisfies Record<string, { pecas: PecaLego[] } & Record<string, unknown>>;

/** Seção "quebra-cabeça" da página de Empresas: as partes da Aura como peças de montar. */
export default function QuebraCabecaEmpresa({ lang }: { lang: "pt" | "en" }) {
  const trd = useTr();
  const en = trd(DADOS.en);
  const d = lang === "pt"
    ? DADOS.pt
    : {
        ...en,
        textos: {
          ...en.textos,
          progresso: (n: number, t: number) => trd.f("{0} of {1} pieces", n, t),
          encaixar: (n: string) => trd.f("Snap {0} onto your company", n),
          soltar: (n: string) => trd.f("Remove {0}", n),
        },
      };
  return (
    <section className="relative overflow-hidden border-t border-line bg-[radial-gradient(60%_60%_at_70%_60%,rgba(37,99,235,0.18),transparent)]" aria-labelledby="quebra-cabeca">
      <div className="mx-auto max-w-content px-5 py-20 sm:py-24" data-sem-revelar>
        <LegoOnboarding
          pecas={d.pecas as PecaLego[]}
          textos={d.textos}
          ctaHref="#planos-empresas"
          cabecalho={
            <div className="text-center lg:text-left">
              <p className="text-sm font-medium text-sky">{d.kicker}</p>
              <h2 id="quebra-cabeca" className="mt-3 text-3xl font-semibold tracking-tight sm:text-4xl">
                {d.titulo[0]} <span className="text-gradient">{d.titulo[1]}</span>
              </h2>
              <p className="mt-4 text-muted">{d.sub}</p>
            </div>
          }
        />
      </div>
    </section>
  );
}
