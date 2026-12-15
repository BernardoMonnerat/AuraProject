"use client";

import { useCallback, useEffect, useState } from "react";
import { Loader2, Lock } from "lucide-react";
import Button from "@/components/ui/Button";
import { reais } from "@/lib/precos";
import { useConfirmar } from "./use-confirmar";

type Linha = { id: string; codigo: string; status: "ativo" | "bloqueado"; email: string | null; pixTipo: string | null; pixChave: string | null; cliques: number; clientes: number; aguardando: number; liberado: number; pago: number };
const ERROS: Record<string, string> = { mudou: "O valor mudou desde que a tela abriu. Confira o novo total antes de marcar.", minimo: "Ainda não chegou ao mínimo do repasse.", acesso: "Sua conta não tem acesso a este painel." };

/** Painel do dono: para quem pagar, quanto e em qual chave. O Pix é feito no banco; aqui só se marca como pago. */
export default function PainelAfiliados() {
  const [dados, setDados] = useState<{ minimo: number; afiliados: Linha[] } | null>(null);
  const [negado, setNegado] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const [certeza, setCerteza] = useState<string | null>(null);
  const [ocupado, setOcupado] = useState<string | null>(null);
  const confirmar = useConfirmar();

  const ler = useCallback(async () => {
    const r = await fetch("/api/afiliados/painel", { cache: "no-store" }).catch(() => null);
    if (r?.ok) setDados(await r.json());
    else if (r?.status === 403) setNegado(true);
    else setErro("Não deu para carregar agora. Recarregue a página.");
  }, []);
  useEffect(() => void ler(), [ler]);

  async function agir(corpo: { acao: string; id: string; total?: number }) {
    setErro(null);
    setOcupado(corpo.id);
    const r = await fetch("/api/afiliados/painel", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(corpo) }).catch(() => null);
    const j = await r?.json().catch(() => ({}));
    if (j?.codigo === "confirmar_identidade") await confirmar.pedir(() => void agir(corpo));
    else {
      if (!r?.ok) setErro(ERROS[j?.erro] ?? "Não deu certo agora. Tente de novo.");
      setCerteza(null);
      await ler();
    }
    setOcupado(null);
  }

  if (negado)
    return <div className="grid h-full place-items-center p-6 text-center text-sm text-muted"><div><Lock size={22} className="mx-auto" /><p className="mt-2">Só o dono da Aura abre este painel.</p></div></div>;
  if (!dados) return <div className="grid h-full place-items-center text-sm text-muted">{erro ?? <Loader2 className="animate-spin" />}</div>;

  const total = dados.afiliados.filter((a) => a.liberado >= dados.minimo).reduce((s, a) => s + a.liberado, 0);
  return (
    <div className="h-full overflow-y-auto p-5 sm:p-8">
      <h1 className="text-xl font-semibold tracking-tight">Afiliados · repasses</h1>
      <p className="mt-1 max-w-2xl text-sm text-muted">
        Para pagar agora: <strong className="text-text">{reais(total)}</strong>. Faça o Pix no seu banco e depois marque aqui. A Aura não envia dinheiro sozinha. Mínimo por pessoa: {reais(dados.minimo)}.
      </p>
      {erro && <p role="alert" className="mt-3 text-sm text-red-700 dark:text-red-300">{erro}</p>}
      {!dados.afiliados.length && <p className="mt-8 text-sm text-muted">Ninguém entrou no programa ainda.</p>}
      <ul className="mt-6 divide-y divide-line rounded-2xl border border-line empty:hidden">
        {dados.afiliados.map((a) => {
          const pagavel = a.liberado >= dados.minimo && Boolean(a.pixChave);
          return (
            <li key={a.id} className="grid gap-4 p-4 sm:p-5 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,1.3fr)_19rem] lg:items-center">
              <div className="min-w-0 text-sm">
                <p className="font-medium">{a.codigo}{a.status === "bloqueado" && <span className="ml-2 text-xs text-red-700 dark:text-red-300">bloqueado</span>}</p>
                <p className="truncate text-muted">{a.email ?? "sem movimento"}</p>
                <p className="mt-1 break-all text-muted">{a.pixChave ? `Pix (${a.pixTipo}): ${a.pixChave}` : "Sem chave Pix"}</p>
              </div>
              <dl className="grid grid-cols-2 gap-3 text-sm sm:grid-cols-4">
                {[["Liberado", reais(a.liberado)], ["No prazo", reais(a.aguardando)], ["Já pago", reais(a.pago)], ["Clientes / visitas", `${a.clientes} / ${a.cliques}`]].map(([r, v]) => (
                  <div key={r}><dt className="text-xs text-muted">{r}</dt><dd className="font-medium tabular-nums">{v}</dd></div>
                ))}
              </dl>
              <div className="flex flex-wrap gap-2 lg:justify-end">
                {certeza === a.id ? (
                  <>
                    <Button size="sm" disabled={ocupado === a.id} onClick={() => void agir({ acao: "pago", id: a.id, total: a.liberado })}>Sim, já fiz o Pix de {reais(a.liberado)}</Button>
                    <Button size="sm" variant="ghost" onClick={() => setCerteza(null)}>Voltar</Button>
                  </>
                ) : (
                  <>
                    <Button size="sm" variant="secondary" disabled={!pagavel || ocupado === a.id} onClick={() => setCerteza(a.id)}>Marcar como pago</Button>
                    <Button size="sm" variant="ghost" disabled={ocupado === a.id} onClick={() => void agir({ acao: a.status === "ativo" ? "bloquear" : "liberar", id: a.id })}>{a.status === "ativo" ? "Bloquear" : "Desbloquear"}</Button>
                  </>
                )}
              </div>
            </li>
          );
        })}
      </ul>
      {confirmar.janela}
    </div>
  );
}
