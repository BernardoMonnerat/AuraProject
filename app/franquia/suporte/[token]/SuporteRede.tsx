"use client";

import { useState } from "react";
import { CheckCircle2, Loader2, Send } from "lucide-react";
import Markdown from "@/components/ui/Markdown";

type Item = { pergunta: string; resposta: string | null; chamado: boolean };
const ERROS: Record<string, string> = {
  devagar: "Muitas perguntas seguidas. Espere alguns minutos.",
  limite: "O suporte automático chegou ao limite de hoje. Tente amanhã ou fale direto com a franqueadora.",
  link: "Este link de suporte foi desligado pela franqueadora.",
  unidade: "Escolha a sua unidade na lista. Se ela não aparece, peça à franqueadora para cadastrá-la.",
};

export default function SuporteRede({ token, unidades }: { token: string; unidades: string[] }) {
  const [unidade, setUnidade] = useState("");
  const [pergunta, setPergunta] = useState("");
  const [enviando, setEnviando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const [itens, setItens] = useState<Item[]>([]);
  const campo = "mt-1 w-full rounded-xl border border-line bg-surface px-3 text-sm text-text outline-none focus:border-primary";

  async function enviar(e: React.FormEvent) {
    e.preventDefault();
    if (enviando) return;
    setEnviando(true);
    setErro(null);
    try {
      const r = await fetch("/api/suporte-rede", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ token, unidade, pergunta }) });
      const j = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(ERROS[j.erro] ?? "Não deu para enviar agora. Tente de novo em instantes.");
      setItens((l) => [{ pergunta, resposta: j.resposta ?? null, chamado: !!j.chamado }, ...l]);
      setPergunta("");
    } catch (err) {
      setErro((err as Error).message);
    } finally {
      setEnviando(false);
    }
  }

  return (
    <div className="mt-8">
      <form onSubmit={enviar} className="rounded-3xl border border-line bg-surface/60 p-5">
        <label className="block text-sm font-medium">
          Sua unidade
          {unidades.length ? (
            <select value={unidade} onChange={(e) => setUnidade(e.target.value)} required className={`${campo} h-11`}>
              <option value="">Escolha a unidade</option>
              {unidades.map((u) => <option key={u}>{u}</option>)}
            </select>
          ) : (
            <input value={unidade} onChange={(e) => setUnidade(e.target.value)} required minLength={2} maxLength={120} placeholder="Ex.: Campinas Centro" className={`${campo} h-11`} />
          )}
        </label>
        <label className="mt-4 block text-sm font-medium">
          Sua dúvida
          <textarea value={pergunta} onChange={(e) => setPergunta(e.target.value)} required minLength={5} maxLength={2000} rows={4} placeholder="Ex.: Como peço verba extra para a campanha de janeiro?" className={`${campo} py-2.5`} />
        </label>
        {erro && <p className="mt-3 text-sm text-red-600 dark:text-red-400" role="alert">{erro}</p>}
        <button type="submit" disabled={enviando} className="mt-4 inline-flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-primary px-5 text-sm font-semibold text-white disabled:opacity-60 sm:w-auto">
          {enviando ? <Loader2 size={16} className="animate-spin" /> : <Send size={16} />} Enviar dúvida
        </button>
      </form>
      <ul className="mt-6 space-y-4" aria-live="polite">
        {itens.map((i, k) => (
          <li key={k} className="rounded-3xl border border-line bg-surface p-5">
            <p className="text-sm font-medium">{i.pergunta}</p>
            {i.resposta ? (
              <div className="mt-3 text-sm leading-relaxed text-text"><Markdown>{i.resposta}</Markdown></div>
            ) : (
              <p className="mt-3 flex gap-2 text-sm text-muted">
                <CheckCircle2 size={16} className="mt-0.5 shrink-0 text-emerald-600" aria-hidden="true" />
                Essa dúvida não está nas orientações da franqueadora. Abrimos um chamado e a equipe responde pela central.
              </p>
            )}
          </li>
        ))}
      </ul>
    </div>
  );
}
