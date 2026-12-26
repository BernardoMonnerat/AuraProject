import { tr } from "@/lib/i18n/frases";
import { Check, Megaphone, PenLine, Repeat2, Shuffle, Sparkles, Wallet } from "lucide-react";
import { WordRotate } from "@/components/ui/magicui/word-rotate";
import { Marquee } from "@/components/ui/magicui/marquee";
import { MagicCard } from "@/components/ui/magicui/magic-card";
import { destacar } from "@/components/ui/Destaque";
import { Acoes, FotoIlustrativa, Trilha, textos, type PropsSegmento } from "./comum";

/**
 * Marketing e agências: tema estúdio de criação (roxo escuro, rosa, coral e azul elétrico).
 * Componentes só desta página (Magic UI / 21st.dev): WordRotate (o que a Aura escreve), Marquee (parede de ideias de
 * IAs diferentes) e MagicCard (cartões das dores com luz que segue o mouse).
 */
const TXT = {
  pt: {
    para: "Para",
    palavras: ["legendas", "roteiros de Reels", "anúncios", "e-mails", "campanhas"],
    pedido: "3 legendas para o lançamento de um café especial, tom descontraído",
    versoes: [
      { ia: "Claude", texto: "Novo grão na área ☕ Encorpado, com notas de caramelo e aquele jeitinho de domingo. Vem provar antes que acabe!" },
      { ia: "GPT", texto: "Seu café da manhã acabou de subir de nível. Lançamento especial, só esta semana na loja." },
      { ia: "Gemini", texto: "Do pé de café até a sua xícara: conheça o nosso novo especial. Dica: combina com pão de queijo." },
    ],
    escolhida: "Escolhida",
    pedidoRotulo: "O pedido",
    parede: "Uma parede de ideias, de IAs diferentes",
    ideias: [
      ["Claude", "Gancho: “Você está tomando café errado.”"],
      ["GPT", "CTA: “Responde com um ☕ que eu te mando o cupom.”"],
      ["Gemini", "Melhor horário: terça e quinta, 18h"],
      ["Grok", "Trend: antes e depois da primeira xícara"],
      ["Mistral", "Assunto do e-mail: “Chegou cheiro de café novo”"],
      ["Llama", "Hashtags de nicho para cafeterias de bairro"],
      ["Claude", "Roteiro: 3 cenas, 15 segundos, texto na tela"],
      ["GPT", "Anúncio: 3 títulos com até 40 caracteres"],
    ],
    fotoAlt: "Mesa de criação com celular, cartela de cores, post-its e canetas coloridas",
    pipeline: ["Briefing", "IA escolhida", "Entrega"],
  },
  en: {
    para: "For",
    palavras: ["captions", "Reels scripts", "ads", "emails", "campaigns"],
    pedido: "3 captions for a specialty coffee launch, casual tone",
    versoes: [
      { ia: "Claude", texto: "New beans in town ☕ Full-bodied, caramel notes and that Sunday feeling. Come try it before it's gone!" },
      { ia: "GPT", texto: "Your breakfast just leveled up. Special launch, this week only at the store." },
      { ia: "Gemini", texto: "From the coffee tree to your cup: meet our new specialty roast. Tip: pairs well with cheese bread." },
    ],
    escolhida: "Picked",
    pedidoRotulo: "The request",
    parede: "A wall of ideas, from different AIs",
    ideias: [
      ["Claude", "Hook: “You've been drinking coffee wrong.”"],
      ["GPT", "CTA: “Reply with a ☕ and I'll send you the coupon.”"],
      ["Gemini", "Best time to post: Tue and Thu, 6pm"],
      ["Grok", "Trend: before and after the first cup"],
      ["Mistral", "Email subject: “Smells like new coffee”"],
      ["Llama", "Niche hashtags for neighborhood coffee shops"],
      ["Claude", "Script: 3 scenes, 15 seconds, on-screen text"],
      ["GPT", "Ad: 3 headlines up to 40 characters"],
    ],
    fotoAlt: "Creative desk with a phone, color swatches, sticky notes and colorful markers",
    pipeline: ["Brief", "AI chosen", "Delivery"],
  },
};

const CORES_IA: Record<string, string> = {
  Claude: "#ff8a5c",
  GPT: "#8fd6ae",
  Gemini: "#f8d081",
  Grok: "#e5e7eb",
  Mistral: "#ffb347",
  Llama: "#f6d18a",
};

export default function Marketing({ lang, segmento }: PropsSegmento) {
  const { s } = textos(lang, segmento);
  const t = lang === "pt" ? TXT.pt : tr(lang, TXT.en);
  const iconesDor = [Repeat2, Shuffle, Wallet];
  const metade = Math.ceil(t.ideias.length / 2);

  return (
    <>
      {/* Promessa: três versões do mesmo post */}
      <section className="relative overflow-hidden bg-[#17080b]" aria-labelledby="titulo-segmento">
        <div aria-hidden className="pointer-events-none absolute -left-40 top-10 size-[520px] rounded-full bg-[#ff4fa3]/20 blur-[120px]" />
        <div aria-hidden className="pointer-events-none absolute -right-20 bottom-0 size-[460px] rounded-full bg-[#ed6176]/25 blur-[120px]" />
        <div className="relative mx-auto grid max-w-content items-center gap-14 px-5 pb-20 pt-10 sm:pt-16 lg:grid-cols-[1fr_1fr] lg:pb-28">
          <div className="max-w-xl">
            <Trilha lang={lang} segmento={segmento} />
            <span className="mt-5 inline-flex items-center gap-2 rounded-full bg-gradient-to-r from-[#ff4fa3]/20 to-[#ff8a5c]/20 px-3 py-1 text-xs font-medium text-[#ffc2dc] ring-1 ring-[#ff4fa3]/40">
              <Megaphone size={13} aria-hidden /> {s.hero.badge}
            </span>
            <h1 id="titulo-segmento" className="mt-5 text-[2.7rem] font-semibold leading-[1.02] tracking-tightest sm:text-7xl">
              {s.hero.titulo[0]}
              <br />
              <span className="text-gradient">{s.hero.titulo[1]}</span>
            </h1>
            <div className="mt-4 flex items-baseline gap-2 text-xl text-muted sm:text-2xl">
              <span>{t.para}</span>
              <WordRotate words={t.palavras} duration={2200} className="font-semibold text-[#ff8ac0]" />
            </div>
            <p className="mt-5 text-[17px] leading-relaxed text-muted sm:text-lg">{s.hero.sub}</p>
            <Acoes lang={lang} segmento={segmento} cor="text-[#ff8ac0]" />
          </div>

          {/* Três versões em leque */}
          <div className="relative">
            <p className="mx-auto mb-6 max-w-sm rounded-2xl border border-white/10 bg-white/5 px-4 py-3 text-center text-sm text-white/80 backdrop-blur">
              <span className="block text-[10px] font-semibold uppercase tracking-[0.18em] text-[#ff8ac0]">{t.pedidoRotulo}</span>“{t.pedido}”
            </p>
            <div className="group relative mx-auto h-[330px] max-w-md sm:h-[300px]">
              {t.versoes.map((v, i) => {
                const pos = [
                  "left-0 top-6 -rotate-6 group-hover:-translate-x-6 group-hover:-rotate-[10deg]",
                  "left-1/2 top-0 z-10 -translate-x-1/2 group-hover:-translate-y-3",
                  "right-0 top-8 rotate-6 group-hover:translate-x-6 group-hover:rotate-[10deg]",
                ][i];
                const melhor = i === 1;
                return (
                  <article
                    key={v.ia}
                    className={`absolute w-[62%] rounded-2xl border bg-[#290e12] p-4 shadow-2xl transition-transform duration-500 sm:w-[56%] ${pos} ${melhor ? "border-[#ff4fa3]/70 shadow-[0_20px_60px_-15px_rgba(255,79,163,0.55)]" : "border-white/10"}`}
                  >
                    <header className="flex items-center justify-between text-[11px]">
                      <span className="flex items-center gap-1.5 font-semibold" style={{ color: CORES_IA[v.ia] }}>
                        <span className="size-2 rounded-full" style={{ background: CORES_IA[v.ia] }} /> {v.ia}
                      </span>
                      {melhor && (
                        <span className="inline-flex items-center gap-1 rounded-full bg-[#ff4fa3] px-2 py-0.5 font-semibold text-[#1d0b1c]">
                          <Check size={11} aria-hidden /> {t.escolhida}
                        </span>
                      )}
                    </header>
                    <div aria-hidden className="mt-3 aspect-[4/3] rounded-xl bg-[linear-gradient(135deg,#5c1f2a,#ff4fa3_55%,#ffb347)] opacity-80" />
                    <p className="mt-3 text-[12.5px] leading-relaxed text-white/85">{v.texto}</p>
                  </article>
                );
              })}
            </div>
          </div>
        </div>
      </section>

      {/* Parede de ideias */}
      <section className="border-y border-white/5 bg-[#140609] py-10" aria-label={t.parede}>
        <p className="mb-5 text-center text-xs font-semibold uppercase tracking-[0.2em] text-[#ff8ac0]">{t.parede}</p>
        <div className="relative">
          <Marquee pauseOnHover className="[--duration:45s]">
            {t.ideias.slice(0, metade).map(([ia, ideia], i) => (
              <Ideia key={i} ia={ia} ideia={ideia} />
            ))}
          </Marquee>
          <Marquee reverse pauseOnHover className="[--duration:50s]">
            {t.ideias.slice(metade).map(([ia, ideia], i) => (
              <Ideia key={i} ia={ia} ideia={ideia} />
            ))}
          </Marquee>
          <div aria-hidden className="pointer-events-none absolute inset-y-0 left-0 w-24 bg-gradient-to-r from-[#140609]" />
          <div aria-hidden className="pointer-events-none absolute inset-y-0 right-0 w-24 bg-gradient-to-l from-[#140609]" />
        </div>
      </section>

      {/* Dor: cartões com luz que segue o mouse */}
      <section className="max-md:hidden bg-[#17080b]" aria-labelledby="dores-titulo">
        <div className="mx-auto max-w-content px-5 py-20 sm:py-24">
          <h2 id="dores-titulo" className="max-w-2xl text-3xl font-semibold tracking-tight sm:text-4xl">{destacar(s.dores.titulo)}</h2>
          <ul className="mt-10 grid gap-4 md:grid-cols-3">
            {s.dores.itens.map((d, i) => {
              const Icone = iconesDor[i] ?? Sparkles;
              return (
                <li key={d.titulo} className="rounded-3xl">
                  <MagicCard
                    className="h-full rounded-3xl [--color-background:#230c10] [--color-border:rgba(255,255,255,0.08)]"
                    gradientFrom="#ff4fa3"
                    gradientTo="#ed6176"
                    gradientColor="rgba(255,79,163,0.14)"
                    gradientSize={260}
                  >
                    <div className="relative z-40 p-7">
                      <span className="grid size-10 place-items-center rounded-xl bg-gradient-to-br from-[#ff4fa3] to-[#ff8a5c] text-white"><Icone size={18} aria-hidden /></span>
                      <h3 className="mt-5 text-lg font-semibold">{d.titulo}</h3>
                      <p className="mt-2 leading-relaxed text-muted">{d.texto}</p>
                    </div>
                  </MagicCard>
                </li>
              );
            })}
          </ul>
        </div>
      </section>

      {/* Do briefing ao post: foto + esteira de produção */}
      <section className="border-t border-white/5 bg-[#140609]" aria-labelledby="casos-titulo">
        <div className="mx-auto grid max-w-content gap-12 px-5 py-20 sm:py-24 lg:grid-cols-[0.9fr_1.1fr]">
          <div>
            <h2 id="casos-titulo" className="text-3xl font-semibold tracking-tight sm:text-4xl">{destacar(s.casos.titulo)}</h2>
            <p className="mt-4 text-lg text-muted">{s.casos.sub}</p>
            <FotoIlustrativa src="/segmentos/marketing.jpg" alt={t.fotoAlt} lang={lang} className="mt-8 aspect-[4/3] rotate-[-1.5deg] rounded-3xl border-4 border-white/90 shadow-2xl" />
          </div>
          <ol className="grid content-center gap-5">
            {s.casos.itens.map((c, i) => (
              <li key={c.pedido} className="rounded-3xl border border-white/10 bg-white/[0.03] p-5">
                <div className="grid gap-3 sm:grid-cols-3">
                  {[
                    { rotulo: t.pipeline[0], conteudo: `“${c.pedido}”`, icone: PenLine },
                    { rotulo: t.pipeline[1], conteudo: `${c.ia} · ${c.motivo}`, icone: Sparkles },
                    { rotulo: t.pipeline[2], conteudo: c.resultado, icone: Megaphone },
                  ].map((etapa, k) => (
                    <div key={k} className={`relative rounded-2xl p-3 text-sm ${k === 1 ? "bg-gradient-to-br from-[#ff4fa3]/20 to-[#ed6176]/20" : "bg-black/20"}`}>
                      <p className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-[0.15em] text-[#ff8ac0]">
                        <etapa.icone size={12} aria-hidden /> {etapa.rotulo}
                      </p>
                      <p className={`mt-1.5 leading-snug ${k === 1 ? "font-semibold" : "text-white/85"}`}>{etapa.conteudo}</p>
                    </div>
                  ))}
                </div>
                <span className="sr-only">{i + 1}</span>
              </li>
            ))}
          </ol>
        </div>
      </section>

      {/* Provas em formato de adesivo */}
      <section className="max-md:hidden border-t border-white/5 bg-[#17080b]" aria-label={lang === "pt" ? "Em números" : tr(lang, "In numbers")}>
        <dl className="mx-auto flex max-w-content flex-wrap items-center justify-center gap-6 px-5 py-16">
          {s.provas.map((p, i) => (
            <div
              key={p.rotulo}
              className={`w-64 rounded-[2rem] p-6 text-center shadow-xl ${["-rotate-3 bg-[#ff4fa3]", "rotate-2 bg-[#ed6176]", "-rotate-1 bg-[#ff8a5c]"][i % 3]}`}
            >
              <dt className="sr-only">{p.rotulo}</dt>
              <dd className="text-5xl font-bold tracking-tight text-[#1d0b1c]">{p.valor}</dd>
              <dd className="mt-2 text-sm font-semibold text-[#1d0b1c]">{p.rotulo}</dd>
            </div>
          ))}
        </dl>
      </section>
    </>
  );
}

function Ideia({ ia, ideia }: { ia: string; ideia: string }) {
  return (
    <figure className="mx-1 flex w-80 items-start gap-3 rounded-2xl border border-white/10 bg-white/[0.04] p-4">
      <span className="mt-1 size-2.5 shrink-0 rounded-full" style={{ background: CORES_IA[ia] ?? "#fff" }} aria-hidden />
      <figcaption className="text-sm">
        <span className="block text-[11px] font-semibold" style={{ color: CORES_IA[ia] ?? "#fff" }}>{ia}</span>
        <span className="text-white/85">{ideia}</span>
      </figcaption>
    </figure>
  );
}
