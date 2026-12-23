"use client";

import { Fragment, useCallback, useEffect, useRef, useState } from "react";
import { ChevronDown, Headset, Loader2, Send, Ticket } from "lucide-react";
import Button from "@/components/ui/Button";
import { useIdioma } from "./Idioma";

type Msg = { role: "user" | "assistant"; content: string; chamado?: string | null };
type Chamado = { id: string; assunto: string; mensagem: string; status: "aberto" | "respondido" | "fechado"; resposta: string | null; respondido_em: string | null; criado_em: string };
const ASSUNTOS = ["cancelamento", "reembolso", "pagamento", "problema", "duvida", "outro"] as const;

const TXT = {
  pt: {
    titulo: "Central de atendimento",
    sub: "Só para problemas e dúvidas sobre a Aura. As respostas são automáticas e, quando precisar da equipe, você abre um chamado aqui mesmo.",
    atalhos: ["Quero cancelar a assinatura", "Paguei e o plano não liberou", "Meu limite de perguntas acabou", "Não recebi o código para entrar", "Como ligo o WhatsApp?", "Como apago ou exporto meus dados?"],
    placeholder: "Descreva o problema ou a dúvida sobre a Aura",
    enviar: "Enviar",
    abrir: "Abrir chamado",
    abrirCom: (a: string) => `Abrir chamado: ${a}`,
    assunto: "Assunto",
    assuntos: { cancelamento: "Cancelamento", reembolso: "Reembolso", pagamento: "Pagamento", problema: "Problema", duvida: "Dúvida", outro: "Outro" } as Record<string, string>,
    mensagem: "Conte o que aconteceu (nunca mande senha, código ou número de cartão)",
    mandar: "Enviar chamado",
    cancelar: "Cancelar",
    aberto: "Chamado aberto. A equipe responde em Meus chamados.",
    meus: "Meus chamados",
    nenhum: "Você ainda não abriu nenhum chamado.",
    status: { aberto: "Aguardando a equipe", respondido: "Respondido", fechado: "Fechado" } as Record<string, string>,
    resposta: "Resposta da equipe",
    login: "Para respostas com IA sobre a sua conta e para abrir chamados, entre na sua conta (é grátis).",
    entrar: "Entrar",
    criar: "Criar conta grátis",
    duvidas: "Dúvidas sobre a Aura",
    duvidasSub: "Respostas rápidas para quem quer saber o que a Aura faz e por que usar.",
    erros: { limite: "Muitas mensagens seguidas. Espere alguns minutos.", limite_dia: "Você chegou ao limite de respostas automáticas de hoje. Se precisar, abra um chamado.", mensagem: "Escreva um pouco mais sobre o problema.", geral: "Não deu certo agora. Tente de novo em instantes." } as Record<string, string>,
    nota: "Respostas automáticas usam IAs econômicas e só tratam da Aura. Para outros assuntos, use o chat.",
  },
  en: {
    titulo: "Help center",
    sub: "Only for problems and questions about Aura. Answers are automatic and, when you need the team, you can open a ticket right here.",
    atalhos: ["I want to cancel my subscription", "I paid and my plan didn't change", "My question limit ran out", "I didn't get the sign-in code", "How do I link WhatsApp?", "How do I delete or export my data?"],
    placeholder: "Describe the problem or question about Aura",
    enviar: "Send",
    abrir: "Open a ticket",
    abrirCom: (a: string) => `Open a ticket: ${a}`,
    assunto: "Subject",
    assuntos: { cancelamento: "Cancellation", reembolso: "Refund", pagamento: "Payment", problema: "Problem", duvida: "Question", outro: "Other" } as Record<string, string>,
    mensagem: "Tell us what happened (never send passwords, codes or card numbers)",
    mandar: "Send ticket",
    cancelar: "Cancel",
    aberto: "Ticket opened. The team replies under My tickets.",
    meus: "My tickets",
    nenhum: "You haven't opened any tickets yet.",
    status: { aberto: "Waiting for the team", respondido: "Answered", fechado: "Closed" } as Record<string, string>,
    resposta: "Team reply",
    login: "For AI answers about your account and to open tickets, sign in (it's free).",
    entrar: "Sign in",
    criar: "Create free account",
    duvidas: "Questions about Aura",
    duvidasSub: "Quick answers for anyone who wants to know what Aura does and why to use it.",
    erros: { limite: "Too many messages in a row. Wait a few minutes.", limite_dia: "You reached today's limit of automatic answers. If you need to, open a ticket.", mensagem: "Write a bit more about the problem.", geral: "That didn't work right now. Try again in a moment." } as Record<string, string>,
    nota: "Automatic answers use low-cost AIs and only cover Aura. For anything else, use the chat.",
  },
};

/** **negrito** simples, sem HTML vindo da resposta. */
function Texto({ t }: { t: string }) {
  return (
    <>
      {t.split("\n").map((linha, i) => (
        <Fragment key={i}>
          {i > 0 && <br />}
          {linha.split(/(\*\*[^*]+\*\*)/g).map((p, j) => (p.startsWith("**") && p.endsWith("**") ? <strong key={j}>{p.slice(2, -2)}</strong> : <Fragment key={j}>{p}</Fragment>))}
        </Fragment>
      ))}
    </>
  );
}

export default function Atendimento({ perguntas = [] }: { perguntas?: { q: string; a: string }[] }) {
  const idioma = useIdioma();
  const t = idioma === "pt" ? TXT.pt : TXT.en;
  const [msgs, setMsgs] = useState<Msg[]>([]);
  const [texto, setTexto] = useState("");
  const [ocupado, setOcupado] = useState(false);
  const [aviso, setAviso] = useState<string | null>(null);
  const [logado, setLogado] = useState(true);
  const [chamados, setChamados] = useState<Chamado[] | null>(null);
  const [form, setForm] = useState<{ assunto: string; mensagem: string } | null>(null);
  const fim = useRef<HTMLDivElement>(null);

  const carregar = useCallback(async () => {
    const r = await fetch("/api/atendimento/chamado", { cache: "no-store" }).catch(() => null);
    if (r?.status === 401) return setLogado(false);
    if (r?.ok) setChamados(((await r.json()) as { chamados: Chamado[] }).chamados);
  }, []);
  useEffect(() => {
    void carregar();
  }, [carregar]);
  // Chaves: o scrollIntoView novo do Chrome devolve uma promessa, e o React trataria isso como limpeza do efeito.
  useEffect(() => {
    fim.current?.scrollIntoView({ block: "nearest" });
  }, [msgs]);

  async function perguntar(pergunta: string) {
    const p = pergunta.trim();
    if (!p || ocupado) return;
    setAviso(null);
    setTexto("");
    const historico: Msg[] = [...msgs, { role: "user", content: p }];
    setMsgs([...historico, { role: "assistant", content: "" }]);
    setOcupado(true);
    try {
      const r = await fetch("/api/atendimento", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ lang: idioma, mensagens: historico.map(({ role, content }) => ({ role, content })) }),
      });
      if (r.status === 401) {
        setLogado(false);
        throw new Error("login");
      }
      if (!r.ok || !r.body) {
        const e = ((await r.json().catch(() => ({}))) as { erro?: string }).erro ?? "geral";
        throw new Error(e);
      }
      const leitor = r.body.getReader();
      const dec = new TextDecoder();
      let resto = "";
      let resposta = "";
      for (;;) {
        const { done, value } = await leitor.read();
        if (done) break;
        resto += dec.decode(value, { stream: true });
        const linhas = resto.split("\n");
        resto = linhas.pop() ?? "";
        for (const l of linhas) {
          if (!l.trim()) continue;
          const ev = JSON.parse(l) as { tipo: string; t?: string; chamado?: string | null };
          if (ev.tipo === "texto") resposta += ev.t ?? "";
          const chamado = ev.tipo === "fim" ? ev.chamado : undefined;
          setMsgs((m) => [...m.slice(0, -1), { role: "assistant", content: resposta, ...(chamado !== undefined ? { chamado } : {}) }]);
        }
      }
    } catch (err) {
      const c = (err as Error).message;
      setMsgs((m) => m.slice(0, -2));
      setTexto(p);
      if (c !== "login") setAviso(t.erros[c] ?? t.erros.geral);
    } finally {
      setOcupado(false);
    }
  }

  async function abrirChamado() {
    if (!form) return;
    if (form.mensagem.trim().length < 5) return setAviso(t.erros.mensagem);
    setOcupado(true);
    setAviso(null);
    try {
      const r = await fetch("/api/atendimento/chamado", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...form, conversa: msgs.map(({ role, content }) => ({ role, content })) }),
      });
      const d = (await r.json().catch(() => ({}))) as { chamado?: Chamado; erro?: string };
      if (!r.ok || !d.chamado) throw new Error(d.erro ?? "geral");
      setChamados((c) => [d.chamado!, ...(c ?? [])]);
      setForm(null);
      setAviso(t.aberto);
    } catch (err) {
      setAviso(t.erros[(err as Error).message] ?? t.erros.geral);
    } finally {
      setOcupado(false);
    }
  }

  const resumo = () => msgs.filter((m) => m.role === "user").map((m) => m.content).join("\n").slice(0, 2000);

  return (
    <div className="mx-auto max-w-3xl px-5 py-8 sm:py-10">
      <h1 className="flex items-center gap-2 text-2xl font-semibold"><Headset size={22} /> {t.titulo}</h1>
      <p className="mt-2 text-sm text-muted">{t.sub}</p>

      {perguntas.length > 0 && (
        <section className="mt-6">
          <h2 className="text-base font-semibold">{t.duvidas}</h2>
          <p className="mt-1 text-sm text-muted">{t.duvidasSub}</p>
          <div className="mt-3 divide-y divide-line rounded-2xl border border-line">
            {perguntas.map((p) => (
              <details key={p.q} className="group px-4 py-3">
                <summary className="flex cursor-pointer list-none items-center justify-between gap-3 text-sm font-medium">
                  {p.q}
                  <ChevronDown size={16} className="shrink-0 text-muted transition-transform group-open:rotate-180" />
                </summary>
                <p className="mt-2 text-sm leading-relaxed text-muted">
                  <Texto t={p.a} />
                </p>
              </details>
            ))}
          </div>
        </section>
      )}

      {!logado && (
        <div className="mt-6 rounded-2xl border border-line bg-aura-soft p-4">
          <p className="text-sm">{t.login}</p>
          <div className="mt-3 flex gap-2">
            <Button size="sm" href="/login?next=/app/ajuda">{t.criar}</Button>
            <Button size="sm" variant="ghost" href="/login?next=/app/ajuda">{t.entrar}</Button>
          </div>
        </div>
      )}

      <section className="mt-6 rounded-2xl border border-line p-4" aria-live="polite">
        {msgs.length === 0 ? (
          <div className="flex flex-wrap gap-2">
            {t.atalhos.map((a) => (
              <button key={a} type="button" onClick={() => void perguntar(a)} className="rounded-full border border-line px-3 py-1.5 text-[13px] text-muted transition-colors hover:border-line-strong hover:text-text">
                {a}
              </button>
            ))}
          </div>
        ) : (
          <ul className="space-y-3">
            {msgs.map((m, i) => (
              <li key={i} className={m.role === "user" ? "ml-auto max-w-[85%] rounded-2xl bg-ink/[0.06] px-3.5 py-2.5 text-sm" : "max-w-[92%] text-sm leading-relaxed"}>
                {m.content ? <Texto t={m.content} /> : <Loader2 size={15} className="animate-spin text-muted" aria-label="…" />}
                {m.role === "assistant" && m.chamado && logado && !form && (
                  <div className="mt-2">
                    <Button size="sm" variant="secondary" onClick={() => setForm({ assunto: m.chamado!, mensagem: resumo() })}>
                      <Ticket size={14} /> {t.abrirCom(t.assuntos[m.chamado] ?? m.chamado)}
                    </Button>
                  </div>
                )}
              </li>
            ))}
          </ul>
        )}

        <div ref={fim} />
        <form
          className="mt-4 flex gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            void perguntar(texto);
          }}
        >
          <input
            value={texto}
            onChange={(e) => setTexto(e.target.value)}
            maxLength={1000}
            placeholder={t.placeholder}
            aria-label={t.placeholder}
            className="h-11 min-w-0 flex-1 rounded-xl border border-line bg-transparent px-3.5 text-sm placeholder:text-muted focus:border-ink/25 focus:outline-none"
          />
          <Button type="submit" disabled={ocupado || !texto.trim()} aria-label={t.enviar}>
            {ocupado ? <Loader2 size={16} className="animate-spin" /> : <Send size={16} />}
          </Button>
        </form>
        <p className="mt-2 text-xs text-muted">{t.nota}</p>
      </section>

      {aviso && <p className="mt-3 text-sm text-muted" role="status">{aviso}</p>}

      {logado && (
      <section className="mt-6">
        {form ? (
          <div className="rounded-2xl border border-line p-4">
            <label className="block text-sm font-medium">
              {t.assunto}
              <select value={form.assunto} onChange={(e) => setForm({ ...form, assunto: e.target.value })} className="mt-1.5 block h-10 w-full rounded-xl border border-line bg-bg px-3 text-sm">
                {ASSUNTOS.map((a) => (
                  <option key={a} value={a}>{t.assuntos[a]}</option>
                ))}
              </select>
            </label>
            <label className="mt-3 block text-sm font-medium">
              {t.mensagem}
              <textarea value={form.mensagem} onChange={(e) => setForm({ ...form, mensagem: e.target.value })} maxLength={2000} rows={5} className="mt-1.5 block w-full rounded-xl border border-line bg-transparent p-3 text-sm focus:border-ink/25 focus:outline-none" />
            </label>
            <div className="mt-3 flex gap-2">
              <Button onClick={() => void abrirChamado()} disabled={ocupado}>{t.mandar}</Button>
              <Button variant="ghost" onClick={() => setForm(null)}>{t.cancelar}</Button>
            </div>
          </div>
        ) : (
          <Button variant="secondary" onClick={() => setForm({ assunto: "problema", mensagem: resumo() })}>
            <Ticket size={15} /> {t.abrir}
          </Button>
        )}
      </section>
      )}

      {logado && (
      <section className="mt-8">
        <h2 className="text-base font-semibold">{t.meus}</h2>
        {chamados === null ? (
          <Loader2 size={16} className="mt-3 animate-spin text-muted" />
        ) : chamados.length === 0 ? (
          <p className="mt-2 text-sm text-muted">{t.nenhum}</p>
        ) : (
          <ul className="mt-3 space-y-3">
            {chamados.map((c) => (
              <li key={c.id} className="rounded-2xl border border-line p-4 text-sm">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-medium">{t.assuntos[c.assunto] ?? c.assunto}</span>
                  <span className="text-xs text-muted">
                    {new Date(c.criado_em).toLocaleDateString(idioma === "pt" ? "pt-BR" : "en-US")} · {t.status[c.status]}
                  </span>
                </div>
                <p className="mt-2 whitespace-pre-line text-muted">{c.mensagem}</p>
                {c.resposta && (
                  <div className="mt-3 rounded-xl bg-primary/10 p-3">
                    <p className="text-xs font-medium">{t.resposta}</p>
                    <p className="mt-1 whitespace-pre-line">{c.resposta}</p>
                  </div>
                )}
              </li>
            ))}
          </ul>
        )}
      </section>
      )}
    </div>
  );
}
