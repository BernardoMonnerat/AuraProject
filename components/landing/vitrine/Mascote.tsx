import { tr } from "@/lib/i18n/frases";
import Image from "next/image";
import { Code2, Columns3, FileText, Clapperboard, ListChecks, Sparkles, Wand2 } from "lucide-react";
import type { Lang } from "@/lib/landing-copy";

/**
 * Seção do mascote (coruja maga da Aura, gerada no Canva): "Você pede. A Aura escolhe, faz e entrega."
 * Os balões e os cartões descrevem só o que o app faz hoje (escolha da IA, Comparar, Tarefas, Code, anexos, Studio).
 */
const TXT = {
  pt: {
    rotulo: "Coruja da Aura",
    titulo: ["Você pede. A Aura", "escolhe, faz e entrega."],
    sub: "Escreva o que precisa, do seu jeito. A Aura entende o pedido, escolhe a melhor IA para cada parte e entrega o resultado mostrando por que escolheu.",
    selo: "Imagem ilustrativa",
    alt: "Mascote da Aura: uma coruja maga azul trabalhando num notebook",
    baloes: [
      { icone: Sparkles, texto: "Escolhi o Claude para revisar o seu contrato" },
      { icone: ListChecks, texto: "Transformei a reunião em 6 tarefas com responsável" },
      { icone: Columns3, texto: "Comparei 3 IAs e juntei o melhor de cada uma" },
      { icone: Code2, texto: "Seu site está pronto, com prévia ao vivo" },
    ],
    cartoes: [
      { icone: FileText, titulo: "Lê PDFs e planilhas", texto: "Anexe contratos, relatórios e planilhas e pergunte o que quiser." },
      { icone: Clapperboard, titulo: "Cria imagens e vídeos", texto: "No Studio, do roteiro à cena pronta para postar." },
      { icone: Code2, titulo: "Monta sites com prévia", texto: "No Aura Code, você vê o site nascendo enquanto pede." },
      { icone: Wand2, titulo: "E muito mais", texto: "Marketing, tarefas da equipe, voz e conectores." },
    ],
  },
  en: {
    rotulo: "Aura's owl",
    titulo: ["You ask. Aura", "picks, builds and delivers."],
    sub: "Write what you need, your way. Aura understands the request, picks the best AI for each part and delivers the result showing why it chose it.",
    selo: "Illustrative image",
    alt: "Aura mascot: a blue owl wizard working on a laptop",
    baloes: [
      { icone: Sparkles, texto: "I picked Claude to review your contract" },
      { icone: ListChecks, texto: "I turned the meeting into 6 tasks with owners" },
      { icone: Columns3, texto: "I compared 3 AIs and merged the best of each" },
      { icone: Code2, texto: "Your site is ready, with a live preview" },
    ],
    cartoes: [
      { icone: FileText, titulo: "Reads PDFs and sheets", texto: "Attach contracts, reports and spreadsheets and ask anything." },
      { icone: Clapperboard, titulo: "Makes images and videos", texto: "In Studio, from script to a scene ready to post." },
      { icone: Code2, titulo: "Builds sites with preview", texto: "In Aura Code, watch the site grow as you ask." },
      { icone: Wand2, titulo: "And much more", texto: "Marketing, team tasks, voice and connectors." },
    ],
  },
};

// Posição de cada balão em volta da imagem (computador). No celular eles ficam empilhados embaixo.
const POS = ["lg:left-[-58%] lg:top-[12%]", "lg:right-[-62%] lg:top-[38%]", "lg:left-[-54%] lg:top-[68%]", "lg:right-[-50%] lg:top-[84%]"];

export default function Mascote({ lang }: { lang: Lang }) {
  const t = lang === "pt" ? TXT.pt : tr(lang, TXT.en);
  return (
    <section className="relative overflow-hidden px-5 py-20 sm:py-28" aria-labelledby="mascote-titulo">
      <div className="mx-auto max-w-3xl text-center">
        <p className="text-xs font-medium uppercase tracking-[0.2em] text-sky">{t.rotulo}</p>
        <h2 id="mascote-titulo" className="mt-3 text-3xl font-semibold tracking-tight sm:text-5xl">
          {t.titulo[0]}
          <br />
          <span className="text-gradient">{t.titulo[1]}</span>
        </h2>
        <p className="mx-auto mt-5 max-w-xl text-muted sm:text-lg">{t.sub}</p>
      </div>

      <div className="relative mx-auto mt-14 w-full max-w-[340px]">
        <div className="pointer-events-none absolute -inset-16 rounded-full bg-[radial-gradient(closest-side,rgba(56,189,248,0.28),transparent)] blur-2xl" aria-hidden="true" />
        <figure className="relative m-0 overflow-hidden rounded-3xl border border-white/10 shadow-[0_40px_90px_-30px_rgba(37,99,235,0.7)]">
          <Image src="/marca/mascote-coruja.jpg" alt={t.alt} width={900} height={1200} sizes="340px" className="h-auto w-full" />
          <figcaption className="absolute right-2 top-2 rounded-full bg-black/50 px-2 py-0.5 text-[10px] text-white/80 backdrop-blur">{t.selo}</figcaption>
        </figure>

        <ul className="relative mt-6 grid gap-2 lg:absolute lg:inset-0 lg:mt-0 lg:block">
          {t.baloes.map((b, i) => {
            const Icone = b.icone;
            return (
              <li
                key={b.texto}
                className={`mascote-balao flex items-center gap-2.5 rounded-xl border border-white/10 bg-[#0b1838]/85 px-3.5 py-2.5 text-sm text-white shadow-elev backdrop-blur-md lg:absolute lg:w-72 ${POS[i]}`}
                style={{ animationDelay: `${i * 0.9}s` }}
              >
                <span className="grid h-7 w-7 shrink-0 place-items-center rounded-lg bg-gradient-to-br from-[#5eead4]/25 to-[#3b82f6]/25 text-[#7dd3fc]">
                  <Icone size={15} aria-hidden="true" />
                </span>
                {b.texto}
              </li>
            );
          })}
        </ul>
      </div>

      <ul className="mx-auto mt-16 grid max-w-content grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
        {t.cartoes.map((c) => {
          const Icone = c.icone;
          return (
            <li key={c.titulo} className="card p-4 sm:p-5">
              <Icone size={20} className="text-sky" aria-hidden="true" />
              <p className="mt-3 text-[15px] font-semibold leading-snug sm:mt-4 sm:text-base">{c.titulo}</p>
              <p className="mt-1.5 text-[13px] leading-snug text-muted sm:text-sm sm:leading-relaxed">{c.texto}</p>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
