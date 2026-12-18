"use client";

import { useMovimentoReduzido } from "@/lib/use-movimento-reduzido";
import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { CalendarDays, CheckCheck, ChevronLeft, FileText, Forward, Mic, Phone, Play, Plus, Camera, Video } from "lucide-react";
import type { Lang } from "@/lib/landing-copy";
import { useTr } from "@/components/site/Frases";

/**
 * "Aura no WhatsApp": lista de pedidos à esquerda e um celular à direita mostrando a conversa do pedido escolhido.
 * Tudo aqui existe no atendimento do WhatsApp (app/api/whatsapp): áudio vira texto, documentos e fotos são lidos,
 * pedidos de agenda viram tarefa + arquivo de calendário. As conversas são exemplos ilustrativos.
 */
type Msg =
  | { de: "eu"; tipo: "texto"; texto: string; encaminhada?: string }
  | { de: "eu"; tipo: "audio"; duracao: string; encaminhada?: boolean }
  | { de: "eu"; tipo: "doc"; nome: string; info: string; legenda?: string }
  | { de: "eu"; tipo: "foto"; legenda: string }
  | { de: "aura"; tipo: "texto"; linhas: string[]; ia: string }
  | { de: "aura"; tipo: "agenda"; titulo: string; dia: string; hora: string; detalhe: string; aviso: string; arquivo: string; ia: string };

type Item = { pergunta: string; pedido: string; conversa: Msg[] };

type Textos = { rotulo: string; titulo: [string, string]; sub: string; selo: string; online: string; mensagem: string; encaminhada: string; itens: Item[] };

const TXT: Record<"pt" | "en", Textos> = {
  pt: {
    rotulo: "Aura no WhatsApp",
    titulo: ["Seja por texto ou por áudio,", "você pede. A Aura faz."],
    sub: "Tudo direto no seu WhatsApp, com a mesma conta e o mesmo plano do app.",
    selo: "Exemplo ilustrativo",
    online: "online",
    mensagem: "Mensagem",
    encaminhada: "Encaminhada",
    itens: [
      {
        pergunta: "Precisa de um site?",
        pedido: "“Aura, faz um site pra minha barbearia.”",
        conversa: [
          { de: "eu", tipo: "audio", duracao: "0:18" },
          {
            de: "aura",
            tipo: "texto",
            ia: "Aura Code",
            linhas: ["✅ *Seu site ficou pronto!*", "👀 Veja: …/s/barbearia-do-ze", "", "Tem os preços, o botão de marcar horário e o seu WhatsApp.", "", "Quer mudar algo? Mande outro áudio, por exemplo: “troca a cor para azul”.", "Gostou? Responda *publicar* que eu coloco no ar."],
          },
        ],
      },
      {
        pergunta: "Recebeu um áudio enorme?",
        pedido: "“Aura, resuma esse áudio para mim.”",
        conversa: [
          { de: "eu", tipo: "audio", duracao: "4:37", encaminhada: true },
          {
            de: "aura",
            tipo: "texto",
            ia: "Gemini",
            linhas: ["*Resumo do áudio:*", "• O fornecedor atrasou a entrega para quinta", "• Pede a confirmação do endereço novo", "• Quer saber se pode faturar em duas vezes", "", "*Para você fazer:* responder sobre o endereço e o parcelamento."],
          },
        ],
      },
      {
        pergunta: "Tem um contrato importante?",
        pedido: "“Aura, revise e veja se posso assinar.”",
        conversa: [
          { de: "eu", tipo: "doc", nome: "contrato-servicos.pdf", info: "12 páginas · PDF", legenda: "Aura, revise e veja se posso assinar." },
          {
            de: "aura",
            tipo: "texto",
            ia: "Claude",
            linhas: ["*Pontos de atenção:*", "✓ Multa de 30% na rescisão", "✓ Renovação automática por 12 meses", "✓ Reajuste anual sem índice definido", "", "*Veredito:* negocie esses pontos antes de assinar. Para uma decisão importante, confirme com um advogado."],
          },
        ],
      },
      {
        pergunta: "Surgiu algum compromisso?",
        pedido: "“Aura, coloque este compromisso na minha agenda.”",
        conversa: [
          { de: "eu", tipo: "texto", encaminhada: "Reunião sexta às 14h no escritório da Paulista", texto: "Aura, coloque este compromisso na minha agenda." },
          { de: "aura", tipo: "agenda", ia: "Gemini", titulo: "Reunião", dia: "SEX", hora: "14h", detalhe: "Sexta · 14h · Escritório da Paulista", aviso: "Aviso 30 min antes", arquivo: "reuniao.ics" },
        ],
      },
      {
        pergunta: "Tirou foto de um recibo?",
        pedido: "“Aura, qual o total e a data desta nota?”",
        conversa: [
          { de: "eu", tipo: "foto", legenda: "Aura, qual o total e a data desta nota?" },
          { de: "aura", tipo: "texto", ia: "Gemini", linhas: ["*Total:* R$ 182,40", "*Data:* 12/12", "*Loja:* Papelaria Central", "*Itens:* cadernos, canetas e mochila"] },
        ],
      },
      {
        pergunta: "Precisa de um texto pronto?",
        pedido: "“Aura, escreva a legenda do post de sexta.”",
        conversa: [
          { de: "eu", tipo: "audio", duracao: "0:18" },
          {
            de: "aura",
            tipo: "texto",
            ia: "Claude",
            linhas: ["Ouvi seu áudio. Aqui está a legenda:", "", "Sexta chegou e a vitrine também 🛍️ Peças novas, do jeitinho que vocês pediram. Passa aqui e escolhe a sua!", "", "Quer uma versão mais curta?"],
          },
        ],
      },
    ],
  },
  en: {
    rotulo: "Aura on WhatsApp",
    titulo: ["By text or by voice,", "you ask. Aura does it."],
    sub: "Right inside your WhatsApp, with the same account and plan as the app.",
    selo: "Illustrative example",
    online: "online",
    mensagem: "Message",
    encaminhada: "Forwarded",
    itens: [
      {
        pergunta: "Need a website?",
        pedido: "“Aura, make a website for my barbershop.”",
        conversa: [
          { de: "eu", tipo: "audio", duracao: "0:18" },
          {
            de: "aura",
            tipo: "texto",
            ia: "Aura Code",
            linhas: ["✅ *Your website is ready!*", "👀 View: …/s/joes-barbershop", "", "It has prices, a booking button and your WhatsApp.", "", "Want a change? Send another voice note, e.g. “make it blue”.", "Like it? Reply *publish* and I'll put it online."],
          },
        ],
      },
      {
        pergunta: "Got a very long voice note?",
        pedido: "“Aura, summarize this audio for me.”",
        conversa: [
          { de: "eu", tipo: "audio", duracao: "4:37", encaminhada: true },
          {
            de: "aura",
            tipo: "texto",
            ia: "Gemini",
            linhas: ["*Audio summary:*", "• The supplier delayed delivery to Thursday", "• They need the new address confirmed", "• They ask if you can pay in two installments", "", "*To do:* reply about the address and the installments."],
          },
        ],
      },
      {
        pergunta: "Have an important contract?",
        pedido: "“Aura, review it and tell me if I can sign.”",
        conversa: [
          { de: "eu", tipo: "doc", nome: "services-contract.pdf", info: "12 pages · PDF", legenda: "Aura, review it and tell me if I can sign." },
          {
            de: "aura",
            tipo: "texto",
            ia: "Claude",
            linhas: ["*Points of attention:*", "✓ 30% termination fee", "✓ Automatic 12-month renewal", "✓ Yearly price increase with no index", "", "*Verdict:* negotiate these points before signing. For an important decision, check with a lawyer."],
          },
        ],
      },
      {
        pergunta: "Got a new appointment?",
        pedido: "“Aura, add this to my calendar.”",
        conversa: [
          { de: "eu", tipo: "texto", encaminhada: "Meeting Friday at 2pm at the Paulista office", texto: "Aura, add this to my calendar." },
          { de: "aura", tipo: "agenda", ia: "Gemini", titulo: "Meeting", dia: "FRI", hora: "2pm", detalhe: "Friday · 2pm · Paulista office", aviso: "Reminder 30 min before", arquivo: "meeting.ics" },
        ],
      },
      {
        pergunta: "Took a photo of a receipt?",
        pedido: "“Aura, what's the total and the date?”",
        conversa: [
          { de: "eu", tipo: "foto", legenda: "Aura, what's the total and the date?" },
          { de: "aura", tipo: "texto", ia: "Gemini", linhas: ["*Total:* R$ 182.40", "*Date:* Dec 12", "*Store:* Papelaria Central", "*Items:* notebooks, pens and a backpack"] },
        ],
      },
      {
        pergunta: "Need a caption ready to post?",
        pedido: "“Aura, write the caption for Friday's post.”",
        conversa: [
          { de: "eu", tipo: "audio", duracao: "0:18" },
          {
            de: "aura",
            tipo: "texto",
            ia: "Claude",
            linhas: ["I heard your voice note. Here's the caption:", "", "Friday is here and so is the new collection 🛍️ Just the way you asked for it. Come pick yours!", "", "Want a shorter version?"],
          },
        ],
      },
    ],
  },
};

const TEMPO = 6500;

/** *negrito* como no WhatsApp. */
function Negrito({ texto }: { texto: string }) {
  const partes = texto.split(/(\*[^*]+\*)/g);
  return (
    <>
      {partes.map((p, i) => (p.startsWith("*") && p.endsWith("*") && p.length > 2 ? <strong key={i} className="font-semibold">{p.slice(1, -1)}</strong> : <span key={i}>{p}</span>))}
    </>
  );
}

const ONDA = [4, 9, 14, 7, 11, 16, 6, 12, 15, 8, 5, 13, 10, 16, 7, 11, 5, 9, 14, 6, 12, 8, 4, 10];

function Bolha({ m, t }: { m: Msg; t: Textos }) {
  const hora = <span className="ml-2 inline-flex translate-y-1 items-center gap-0.5 whitespace-nowrap text-[9px] text-white/75">09:41{m.de === "eu" && <CheckCheck className="size-3 text-sky-300" aria-hidden />}</span>;
  if (m.de === "aura") {
    return (
      <div className="max-w-[86%] self-start rounded-lg rounded-tl-none bg-[#202c33] px-2.5 py-1.5 text-[11.5px] leading-[1.45] text-white/90 shadow-sm">
        {m.tipo === "texto" ? (
          m.linhas.map((l, i) => (l ? <p key={i}><Negrito texto={l} /></p> : <div key={i} className="h-1.5" />))
        ) : (
          <>
            <div className="mb-1.5 flex items-center gap-2 rounded-md bg-black/25 p-2">
              <FileText className="size-6 shrink-0 text-sky-300" aria-hidden />
              <div className="min-w-0">
                <p className="truncate text-[11px] font-medium">{m.arquivo}</p>
                <p className="text-[9px] text-white/75">iCalendar</p>
              </div>
            </div>
            <p>
              <Negrito texto="Feito! ✅" />
            </p>
            <div className="mt-1.5 flex items-center gap-2 rounded-md border border-white/10 bg-black/20 p-2">
              <div className="grid size-9 shrink-0 place-items-center rounded-md bg-white text-center leading-none">
                <span className="text-[7px] font-bold text-red-500">{m.dia}</span>
                <span className="text-[11px] font-bold text-neutral-900">{m.hora}</span>
              </div>
              <div className="min-w-0">
                <p className="text-[11px] font-semibold">{m.titulo}</p>
                <p className="text-[9.5px] text-white/75">{m.detalhe}</p>
              </div>
            </div>
            <p className="mt-1 flex items-center gap-1 text-[9.5px] text-emerald-300">
              <CalendarDays className="size-3" aria-hidden /> {m.aviso}
            </p>
          </>
        )}
        <p className="mt-0.5 flex items-center justify-end gap-1 text-[9px] italic text-white/75">
          — {m.ia}
          {hora}
        </p>
      </div>
    );
  }
  return (
    <div className="max-w-[86%] self-end rounded-lg rounded-tr-none bg-[#005c4b] px-2.5 py-1.5 text-[11.5px] leading-[1.45] text-white shadow-sm">
      {"encaminhada" in m && m.encaminhada ? (
        <p className="mb-0.5 flex items-center gap-1 text-[9.5px] italic text-white/75">
          <Forward className="size-3" aria-hidden /> {t.encaminhada}
        </p>
      ) : null}
      {m.tipo === "texto" && (
        <>
          {m.encaminhada && <p className="mb-1 border-l-2 border-emerald-300/70 pl-2 text-white/85">{m.encaminhada}</p>}
          <p>
            {m.texto}
            {hora}
          </p>
        </>
      )}
      {m.tipo === "audio" && (
        <div className="flex items-center gap-2 py-0.5">
          <Play className="size-4 shrink-0 fill-white/80 text-white/80" aria-hidden />
          <div className="flex h-5 items-center gap-[2px]" aria-hidden>
            {ONDA.map((h, i) => (
              <span key={i} className="w-[2px] rounded-full bg-white/60" style={{ height: h }} />
            ))}
          </div>
          <span className="text-[9.5px] text-white/75">{m.duracao}</span>
          {hora}
        </div>
      )}
      {m.tipo === "doc" && (
        <>
          <div className="flex items-center gap-2 rounded-md bg-black/20 p-2">
            <div className="grid h-8 w-7 shrink-0 place-items-center rounded-sm bg-red-500 text-[7px] font-bold">PDF</div>
            <div className="min-w-0">
              <p className="truncate text-[11px] font-medium">{m.nome}</p>
              <p className="text-[9px] text-white/75">{m.info}</p>
            </div>
          </div>
          {m.legenda && (
            <p className="mt-1">
              {m.legenda}
              {hora}
            </p>
          )}
        </>
      )}
      {m.tipo === "foto" && (
        <>
          {/* Recibo desenhado (não é foto de verdade): papel com linhas e total. */}
          <div className="mx-auto mb-1 w-[150px] -rotate-2 rounded-sm bg-[#f4f1ea] p-2.5 text-[8px] leading-tight text-neutral-700 shadow" aria-hidden>
            <p className="text-center font-bold tracking-wide">PAPELARIA CENTRAL</p>
            <p className="mb-1 text-center text-[7px]">12/12 · 15:22</p>
            {[["Cadernos (3)", "54,00"], ["Canetas", "28,40"], ["Mochila", "100,00"]].map(([a, b]) => (
              <p key={a} className="flex justify-between border-b border-dashed border-neutral-300 py-0.5">
                <span>{a}</span>
                <span>{b}</span>
              </p>
            ))}
            <p className="mt-1 flex justify-between font-bold">
              <span>TOTAL</span>
              <span>182,40</span>
            </p>
          </div>
          <p>
            {m.legenda}
            {hora}
          </p>
        </>
      )}
    </div>
  );
}

export default function AuraWhatsapp({ lang }: { lang: Lang }) {
  const trd = useTr();
  const t = lang === "pt" ? TXT.pt : trd(TXT.en);
  const [ativo, setAtivo] = useState(0);
  const [pausado, setPausado] = useState(false);
  const [visivel, setVisivel] = useState(false);
  const reduzir = useMovimentoReduzido();
  const ref = useRef<HTMLElement>(null);

  // Só gira sozinho quando a seção está na tela (e para quando a pessoa passa o mouse ou escolhe um item).
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const ob = new IntersectionObserver(([e]) => setVisivel(e.isIntersecting), { threshold: 0.3 });
    ob.observe(el);
    return () => ob.disconnect();
  }, []);
  useEffect(() => {
    if (pausado || !visivel || reduzir) return;
    const id = setTimeout(() => setAtivo((a) => (a + 1) % t.itens.length), TEMPO);
    return () => clearTimeout(id);
  }, [ativo, pausado, visivel, reduzir, t.itens.length]);

  const item = t.itens[ativo];

  return (
    <section ref={ref} id="whatsapp-site" aria-labelledby="whatsapp-titulo" className="relative scroll-mt-20 overflow-hidden py-24 sm:py-28">
      <div aria-hidden className="pointer-events-none absolute right-[8%] top-1/2 size-[520px] -translate-y-1/2 rounded-full bg-[radial-gradient(circle,rgba(227,169,63,0.16),transparent_65%)] blur-2xl" />
      <div className="relative mx-auto max-w-6xl px-5">
        <div className="mx-auto max-w-2xl text-center">
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-sky">{t.rotulo}</p>
          <h2 id="whatsapp-titulo" className="mt-4 text-3xl font-semibold tracking-tight sm:text-5xl">
            {t.titulo[0]}
            <br />
            {(() => {
              // Primeira parte normal, o resto em degradê ("você pede. A Aura faz."). Sem pontuação no meio, tudo em degradê.
              const m = t.titulo[1].match(/^(.+?(?:[.,،]\s|[，、]))(.+)$/);
              return m ? <>{m[1]} <span className="text-gradient">{m[2]}</span></> : <span className="text-gradient">{t.titulo[1]}</span>;
            })()}
          </h2>
          <p className="mt-4 text-muted sm:text-lg">{t.sub}</p>
        </div>

        <div className="mt-14 grid items-center gap-12 lg:grid-cols-[1.1fr_1fr]" data-sem-revelar>
          <ol className="border-t border-line" onMouseEnter={() => setPausado(true)} onMouseLeave={() => setPausado(false)}>
            {t.itens.map((it, i) => {
              const sel = i === ativo;
              return (
                <li key={it.pergunta} className="relative border-b border-line">
                  <button
                    type="button"
                    onClick={() => setAtivo(i)}
                    aria-pressed={sel}
                    className="flex w-full items-start gap-4 py-3 text-left sm:gap-5 sm:py-5 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky/60"
                  >
                    <span className={`mt-1.5 font-mono text-xs ${sel ? "text-sky" : "text-muted"}`}>{String(i + 1).padStart(2, "0")}</span>
                    <span>
                      <span className={`block text-base transition-colors sm:text-xl ${sel ? "font-medium text-text" : "text-muted"}`}>{it.pergunta}</span>
                      <span className={`mt-1 hidden text-sm transition-colors sm:block ${sel ? "text-text/80" : "text-muted"}`}>{it.pedido}</span>
                    </span>
                  </button>
                  {sel && (
                    <span aria-hidden className="absolute -bottom-px left-0 h-0.5 w-full overflow-hidden">
                      <span
                        key={`${ativo}-${pausado}-${visivel}`}
                        className="block h-full bg-gradient-to-r from-[#ffe9b8] via-[#f4c56a] to-[#ff9a8f]"
                        style={{ animation: pausado || !visivel || reduzir ? "none" : `whats-progresso ${TEMPO}ms linear forwards`, width: pausado || !visivel || reduzir ? "100%" : undefined }}
                      />
                    </span>
                  )}
                </li>
              );
            })}
          </ol>

          {/* Celular */}
          <div className="relative mx-auto w-full max-w-[300px]">
            <span className="absolute -top-3 right-2 z-10 rounded-full border border-white/15 bg-black/60 px-2.5 py-1 text-[10px] text-white/80 backdrop-blur">{t.selo}</span>
            <div className="rounded-[2.6rem] border border-white/15 bg-gradient-to-b from-[#1b2433] to-[#0d131d] p-2.5 shadow-[0_30px_80px_-20px_rgba(227,169,63,0.35)]">
              <div className="relative flex h-[540px] flex-col overflow-hidden rounded-[2.1rem] bg-[#0b141a]">
                <div className="flex items-center justify-between px-6 pb-1 pt-3 text-[10px] font-semibold text-white">
                  <span>9:41</span>
                  <span aria-hidden className="h-5 w-20 rounded-full bg-black" />
                  <span className="flex items-center gap-1" aria-hidden>
                    <span className="h-2 w-3 rounded-[2px] border border-white/80" />
                  </span>
                </div>
                <div className="flex items-center gap-2 border-b border-white/5 bg-[#202c33] px-3 py-2 text-white">
                  <ChevronLeft className="size-4 text-white/80" aria-hidden />
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src="/marca/aura-a-64.png" alt="" className="size-7 rounded-full bg-[#0b1a33] p-1" />
                  <div className="min-w-0 flex-1 leading-tight">
                    <p className="text-[12px] font-semibold">Aura</p>
                    <p className="text-[9.5px] text-white/75">{t.online}</p>
                  </div>
                  <Video className="size-4 text-white/80" aria-hidden />
                  <Phone className="size-3.5 text-white/80" aria-hidden />
                </div>
                <div
                  className="flex flex-1 flex-col justify-end gap-2 overflow-hidden px-3 py-3"
                  style={{ backgroundImage: "radial-gradient(rgba(255,255,255,0.035) 1px, transparent 1px)", backgroundSize: "14px 14px" }}
                  aria-live="polite"
                >
                  <AnimatePresence mode="wait">
                    <motion.div key={ativo} className="flex flex-col gap-2" exit={reduzir ? undefined : { opacity: 0, y: -8, transition: { duration: 0.2 } }}>
                      {item.conversa.map((m, i) => (
                        <motion.div
                          key={i}
                          className="flex flex-col"
                          initial={reduzir ? false : { opacity: 0, y: 14, scale: 0.97 }}
                          animate={{ opacity: 1, y: 0, scale: 1 }}
                          transition={{ delay: reduzir ? 0 : 0.15 + i * 0.9, duration: 0.35, ease: [0.2, 0.8, 0.2, 1] }}
                        >
                          <Bolha m={m} t={t} />
                        </motion.div>
                      ))}
                    </motion.div>
                  </AnimatePresence>
                </div>
                <div className="flex items-center gap-2 bg-[#0b141a] px-2.5 pb-4 pt-2">
                  <Plus className="size-4 text-white/75" aria-hidden />
                  <div className="flex flex-1 items-center justify-between rounded-full bg-[#202c33] px-3 py-1.5 text-[11px] text-white/75">
                    {t.mensagem}
                    <Camera className="size-3.5" aria-hidden />
                  </div>
                  <span className="grid size-8 place-items-center rounded-full bg-[#00a884]" aria-hidden>
                    <Mic className="size-4 text-white" />
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

