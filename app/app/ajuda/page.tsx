import Atendimento from "@/components/app/Atendimento";
import { COPY } from "@/lib/landing-copy";
import { idiomaServidor } from "@/lib/app-idioma-servidor";

export const metadata = { title: "Central de atendimento" };

/**
 * Central de atendimento: perguntas prontas sobre a Aura (abertas a todos, sem IA), respostas automáticas
 * (IA econômica só para quem tem conta) e chamados para a equipe. Os textos vêm do próprio site: nunca divergem.
 */
export default async function AjudaPage() {
  const lang = await idiomaServidor();
  const t = COPY[lang];
  const porQue = {
    q: lang === "pt" ? "Por que usar a Aura?" : "Why use Aura?",
    a: [t.diff.body, ...t.diff.cards.map((c) => `**${c.title}:** ${c.body}`)].join("\n"),
  };
  return <Atendimento perguntas={[porQue, ...t.faq.items]} />;
}
