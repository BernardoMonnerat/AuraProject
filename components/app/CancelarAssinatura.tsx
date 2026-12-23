"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Loader2 } from "lucide-react";
import Button from "@/components/ui/Button";
import { useIdioma } from "./Idioma";

type Item = { alvo: "chat" | "studio"; plano: string; cartao: boolean; ate: string | null; cancelado: boolean };

const NOMES: Record<string, string> = { pro: "Aura Pro", business: "Aura Business", "studio-start": "Studio Start", "studio-criador": "Studio Criador", "studio-agencia": "Studio Agência" };

const TXT = {
  pt: {
    titulo: "Assinatura",
    renova: (d: string) => `renova no cartão em ${d}`,
    vale: (d: string) => `vale até ${d}`,
    cancelada: (d: string) => `cancelada: você usa até ${d} e não haverá novas cobranças`,
    canceladaSemData: "cancelada: não haverá novas cobranças",
    botao: "Cancelar assinatura",
    pergunta: "Cancelar a renovação? Você continua com o plano até o fim do período que já pagou e não haverá novas cobranças.",
    sim: "Sim, cancelar",
    nao: "Voltar",
    feito: "Assinatura cancelada. Nenhuma cobrança nova será feita.",
    garantia: "Assinou há menos de 7 dias e quer o dinheiro de volta? Peça pela",
    central: "central de atendimento",
    erros: { mp: "Não conseguimos cancelar no Mercado Pago agora. Nada foi cobrado a mais; tente de novo em alguns minutos.", limite: "Muitas tentativas. Espere alguns minutos.", geral: "Não deu certo agora. Tente de novo em instantes." } as Record<string, string>,
  },
  en: {
    titulo: "Subscription",
    renova: (d: string) => `renews on your card on ${d}`,
    vale: (d: string) => `valid until ${d}`,
    cancelada: (d: string) => `cancelled: you keep it until ${d} and won't be charged again`,
    canceladaSemData: "cancelled: you won't be charged again",
    botao: "Cancel subscription",
    pergunta: "Cancel the renewal? You keep the plan until the end of the period you already paid for, and you won't be charged again.",
    sim: "Yes, cancel",
    nao: "Go back",
    feito: "Subscription cancelled. No new charges will be made.",
    garantia: "Subscribed less than 7 days ago and want your money back? Ask in the",
    central: "help center",
    erros: { mp: "We couldn't cancel with Mercado Pago right now. Nothing extra was charged; try again in a few minutes.", limite: "Too many attempts. Wait a few minutes.", geral: "That didn't work right now. Try again in a moment." } as Record<string, string>,
  },
};

/** Botão de cancelar a assinatura (Configurações). Só aparece com plano pago ativo. */
export default function CancelarAssinatura() {
  const idioma = useIdioma();
  const t = idioma === "pt" ? TXT.pt : TXT.en;
  const [itens, setItens] = useState<Item[] | null>(null);
  const [confirmando, setConfirmando] = useState(false);
  const [ocupado, setOcupado] = useState(false);
  const [aviso, setAviso] = useState<string | null>(null);

  useEffect(() => {
    void fetch("/api/conta/cancelar", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : { itens: [] }))
      .then((d: { itens: Item[] }) => setItens(d.itens))
      .catch(() => setItens([]));
  }, []);

  const data = (iso: string) => new Date(iso).toLocaleDateString(idioma === "pt" ? "pt-BR" : "en-US");

  async function cancelar() {
    setOcupado(true);
    setAviso(null);
    try {
      const r = await fetch("/api/conta/cancelar", { method: "POST" });
      const d = (await r.json().catch(() => ({}))) as { itens?: Item[]; erro?: string };
      if (!r.ok || !d.itens) throw new Error(d.erro ?? "geral");
      setItens(d.itens);
      setConfirmando(false);
      setAviso(t.feito);
    } catch (e) {
      setAviso(t.erros[(e as Error).message] ?? t.erros.geral);
    } finally {
      setOcupado(false);
    }
  }

  if (!itens?.length) return null;
  const algumAtivo = itens.some((i) => !i.cancelado);

  return (
    <section className="mt-4 rounded-3xl border border-line bg-surface/40 p-5">
      <h2 className="text-sm font-medium text-muted">{t.titulo}</h2>
      <ul className="mt-2 space-y-1 text-sm">
        {itens.map((i) => (
          <li key={i.alvo}>
            <span className="font-medium">{NOMES[i.plano] ?? i.plano}</span>{" "}
            <span className="text-muted">
              · {i.cancelado ? (i.ate ? t.cancelada(data(i.ate)) : t.canceladaSemData) : i.ate ? (i.cartao ? t.renova(data(i.ate)) : t.vale(data(i.ate))) : ""}
            </span>
          </li>
        ))}
      </ul>
      {algumAtivo &&
        (confirmando ? (
          <div className="mt-4 rounded-2xl border border-line p-4">
            <p className="text-sm">{t.pergunta}</p>
            <div className="mt-3 flex gap-2">
              <Button size="sm" onClick={() => void cancelar()} disabled={ocupado}>
                {ocupado && <Loader2 size={14} className="animate-spin" />} {t.sim}
              </Button>
              <Button size="sm" variant="ghost" onClick={() => setConfirmando(false)} disabled={ocupado}>{t.nao}</Button>
            </div>
          </div>
        ) : (
          <Button size="sm" variant="secondary" className="mt-4" onClick={() => setConfirmando(true)}>{t.botao}</Button>
        ))}
      {aviso && <p className="mt-3 text-sm text-muted" role="status">{aviso}</p>}
      <p className="mt-3 text-xs text-muted">
        {t.garantia} <Link href="/app/ajuda" className="underline underline-offset-2">{t.central}</Link>.
      </p>
    </section>
  );
}
