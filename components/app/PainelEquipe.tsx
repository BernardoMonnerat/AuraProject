"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { Check, Copy, Loader2, Trash2, UserPlus, Users } from "lucide-react";
import { useT } from "./Idioma";
import { cn } from "@/lib/utils";

type Membro = { id: string; email: string; papel: "gestor" | "membro"; status: "convidado" | "ativo"; mensagensMes: number; usoPct: number; link: string | null; vencido?: boolean };
type Resposta =
  | { papel: "gestor"; equipe: { nome: string; assentos: number; usados: number }; membros: Membro[] }
  | { papel: "membro"; equipe: { nome: string } }
  | { papel: "nenhum"; plano: string }
  | { erro: string };

/** Painel do Business: lugares, convites por link e uso de cada pessoa no mês. */
export default function PainelEquipe() {
  const t = useT().novo.equipe;
  const [d, setD] = useState<Resposta | null>(null);
  const [email, setEmail] = useState("");
  const [enviando, setEnviando] = useState(false);
  const [aviso, setAviso] = useState<string | null>(null);
  const [link, setLink] = useState<string | null>(null);
  const [copiado, setCopiado] = useState<string | null>(null);
  const [nome, setNome] = useState("");

  const ler = useCallback(() => {
    fetch("/api/equipe", { cache: "no-store" })
      .then((r) => r.json())
      .then((j: Resposta) => {
        setD(j);
        if ("papel" in j && j.papel === "gestor") setNome(j.equipe.nome);
      })
      .catch(() => setD({ erro: "servico" }));
  }, []);
  useEffect(ler, [ler]);

  const acao = async (corpo: Record<string, string>) => {
    const r = await fetch("/api/equipe", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(corpo) });
    return { ok: r.ok, j: await r.json().catch(() => ({})) };
  };

  async function convidar(e: React.FormEvent) {
    e.preventDefault();
    setEnviando(true);
    setAviso(null);
    setLink(null);
    const { ok, j } = await acao({ acao: "convidar", email });
    setEnviando(false);
    if (ok) {
      setLink(j.link);
      setEmail("");
      ler();
    } else setAviso(j.erro === "lugares" ? t.semLugar : j.erro === "plano" ? t.businessVencido : j.erro === "ja_convidado" ? t.jaConvidado : j.erro === "email" ? t.emailInvalido : t.indisponivel);
  }
  const copiar = (l: string) => navigator.clipboard.writeText(l).then(() => {
    setCopiado(l);
    setTimeout(() => setCopiado(null), 1500);
  });

  return (
    <div className="h-full overflow-y-auto">
      <div className="mx-auto max-w-3xl px-5 py-10">
        <h1 className="flex items-center gap-2.5 text-2xl font-semibold tracking-tightest">
          <Users size={22} className="text-primary" /> {t.titulo}
        </h1>
        <p className="mt-2 text-muted">{t.sub}</p>

        {!d ? (
          <Loader2 className="mt-10 animate-spin text-muted" />
        ) : "erro" in d ? (
          <p className="mt-8 rounded-2xl border border-line p-4 text-sm text-muted">{t.indisponivel}</p>
        ) : d.papel === "membro" ? (
          <p className="mt-8 rounded-2xl border border-primary/30 bg-aura-soft p-4 text-sm">{t.membroTexto(d.equipe.nome)}</p>
        ) : d.papel === "nenhum" ? (
          <div className="mt-8 rounded-2xl border border-line p-5">
            <p className="text-sm text-muted">{t.semEquipe}</p>
            <Link href="/app/upgrade" className="mt-4 inline-flex h-10 items-center rounded-xl bg-aura-gradient px-4 text-sm font-medium text-white">
              {t.verBusiness}
            </Link>
          </div>
        ) : (
          <>
            <div className="mt-8 flex flex-wrap items-end gap-3 rounded-3xl border border-line bg-surface/40 p-5">
              <label className="min-w-[200px] flex-1">
                <span className="text-xs text-muted">{t.nome}</span>
                <input value={nome} onChange={(e) => setNome(e.target.value)} maxLength={80} className="mt-1 h-10 w-full rounded-xl border border-line bg-bg px-3 text-sm focus:border-primary/60 focus:outline-none" />
              </label>
              <button onClick={() => acao({ acao: "nome", nome }).then(ler)} className="h-10 rounded-xl border border-ink/15 px-4 text-sm hover:bg-ink/[0.06]">
                {t.salvar}
              </button>
              <p className="w-full text-sm text-muted">{t.lugares(d.equipe.usados, d.equipe.assentos)}</p>
            </div>

            <form onSubmit={convidar} className="mt-4 rounded-3xl border border-line bg-surface/40 p-5">
              <div className="flex flex-col gap-2 sm:flex-row">
                <label className="sr-only" htmlFor="email-convite">{t.emailConvite}</label>
                <input
                  id="email-convite"
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder={t.emailConvite}
                  className="h-10 flex-1 rounded-xl border border-line bg-bg px-3 text-sm focus:border-primary/60 focus:outline-none"
                />
                <button disabled={enviando || d.equipe.usados >= d.equipe.assentos} className="inline-flex h-10 items-center justify-center gap-2 rounded-xl bg-aura-gradient px-4 text-sm font-medium text-white disabled:opacity-40">
                  {enviando ? <Loader2 size={15} className="animate-spin" /> : <UserPlus size={15} />} {t.convidar}
                </button>
              </div>
              {d.equipe.usados >= d.equipe.assentos && <p className="mt-2 text-sm text-amber-300">{t.semLugar}</p>}
              {aviso && <p className="mt-2 text-sm text-red-300">{aviso}</p>}
              {link && (
                <div className="mt-3 rounded-xl border border-primary/30 bg-aura-soft p-3">
                  <p className="text-sm">{t.linkPronto}</p>
                  <div className="mt-2 flex gap-2">
                    <input readOnly value={link} onFocus={(e) => e.target.select()} className="h-9 min-w-0 flex-1 rounded-lg border border-line bg-bg px-2.5 text-xs" />
                    <button type="button" onClick={() => copiar(link)} className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-ink/15 px-3 text-xs hover:bg-ink/[0.06]">
                      {copiado === link ? <Check size={13} /> : <Copy size={13} />} {copiado === link ? t.copiado : t.copiar}
                    </button>
                  </div>
                </div>
              )}
            </form>

            <ul className="mt-4 divide-y divide-line overflow-hidden rounded-3xl border border-line">
              {d.membros.map((m) => (
                <li key={m.id} className="flex flex-col gap-2 p-4 sm:flex-row sm:items-center">
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium">{m.email}</p>
                    <p className="mt-0.5 text-xs text-muted">
                      {m.papel === "gestor" ? t.gestor : t.membro} ·{" "}
                      <span className={m.status === "convidado" ? "text-amber-300" : "text-primary"}>{m.status === "convidado" ? (m.vencido ? t.conviteVencido : t.convidado) : t.ativo}</span>
                      {m.status === "ativo" && ` · ${t.mensagensMes(m.mensagensMes)}`}
                    </p>
                  </div>
                  {m.status === "ativo" && (
                    <div className="w-full sm:w-40" title={t.usoMes(m.usoPct)}>
                      <div className="h-1.5 overflow-hidden rounded-full bg-ink/[0.07]">
                        <div className={cn("h-full rounded-full", m.usoPct >= 80 ? "bg-amber-400" : "bg-aura-gradient")} style={{ width: `${m.usoPct}%` }} />
                      </div>
                      <p className="mt-1 text-[11px] text-muted">{t.usoMes(m.usoPct)}</p>
                    </div>
                  )}
                  <div className="flex gap-1.5">
                    {m.link && (
                      <button onClick={() => copiar(m.link!)} className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-ink/15 px-2.5 text-xs hover:bg-ink/[0.06]">
                        {copiado === m.link ? <Check size={12} /> : <Copy size={12} />} {copiado === m.link ? t.copiado : t.copiar}
                      </button>
                    )}
                    {m.papel !== "gestor" && (
                      <button
                        onClick={() => window.confirm(t.confirmarRemover) && acao({ acao: "remover", id: m.id }).then(ler)}
                        aria-label={`${t.remover} ${m.email}`}
                        className="inline-flex h-8 items-center gap-1.5 rounded-lg px-2.5 text-xs text-red-300 hover:bg-red-400/10"
                      >
                        <Trash2 size={13} /> {t.remover}
                      </button>
                    )}
                  </div>
                </li>
              ))}
            </ul>
          </>
        )}
      </div>
    </div>
  );
}
