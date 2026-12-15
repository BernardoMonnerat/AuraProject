"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { Check, Copy, Loader2 } from "lucide-react";
import Button from "@/components/ui/Button";
import { COMISSAO, REPASSE_MINIMO, TIPOS_PIX, type TipoPix } from "@/lib/afiliados";
import { reais } from "@/lib/precos";
import { useIdioma } from "./Idioma";
import { useConfirmar } from "./use-confirmar";

type Dados = {
  participa: boolean; dono: boolean; codigo: string; bloqueado: boolean; link: string; pix: { tipo: TipoPix; fim: string } | null;
  cliques: number; cadastros: number; clientes: number; aguardando: number; liberado: number; pago: number;
  ultimas: { data: string; centavos: number; status: "pendente" | "paga" | "cancelada"; liberaEm: string }[];
};

const TXT = {
  pt: {
    titulo: "Afiliados",
    sub: `Indique a Aura com o seu link e ganhe ${COMISSAO.pct}% de cada pagamento do plano, por até ${COMISSAO.meses} meses por cliente.`,
    codigo: "Escolha o seu código", ajuda: "De 4 a 20 letras minúsculas e números. Ele aparece no link e não muda depois.",
    aceito: "Li e aceito as", regras: "regras do programa", entrar: "Criar meu link",
    link: "Seu link", copiar: "Copiar", copiado: "Copiado", dica: "Para levar direto a outra página, junte ?ref= e o seu código ao fim do endereço.",
    cliques: "Visitas pelo link", cadastros: "Contas criadas", clientes: "Clientes pagantes",
    liberado: "Liberado para receber", aguardando: "Aguardando o prazo", pago: "Já recebido",
    minimo: `O repasse é feito a partir de ${reais(REPASSE_MINIMO)} liberados.`,
    pix: "Chave Pix para receber", pixAtual: (tipo: string, fim: string) => `Cadastrada: ${tipo}, final ${fim}`, trocar: "Trocar chave", salvar: "Salvar chave", tipo: "Tipo de chave", chave: "Chave", cancelar: "Cancelar",
    tipos: { cpf: "CPF", cnpj: "CNPJ", email: "E-mail", telefone: "Celular", aleatoria: "Chave aleatória" } as Record<TipoPix, string>,
    ultimas: "Comissões", nenhuma: "Nenhuma comissão ainda. Ela aparece aqui quando alguém assinar pelo seu link.",
    status: { paga: "Paga", cancelada: "Cancelada", liberada: "Liberada" }, libera: (d: string) => `Libera em ${d}`, desconto: "Desconto de devolução",
    bloqueado: "Sua participação está bloqueada. O link não gera novas comissões. Fale com a gente para entender o motivo.",
    painel: "Abrir o painel de repasses",
    erros: { codigo: "Use de 4 a 20 letras minúsculas e números.", em_uso: "Esse código já é de outra pessoa. Tente outro.", regras: "Marque que aceita as regras.", pix: "Essa chave não parece válida para o tipo escolhido.", limite: "Muitas tentativas. Espere alguns minutos.", geral: "Não deu certo agora. Tente de novo em instantes." } as Record<string, string>,
  },
  en: {
    titulo: "Affiliates",
    sub: `Recommend Aura with your link and earn ${COMISSAO.pct}% of each plan payment, for up to ${COMISSAO.meses} months per customer.`,
    codigo: "Choose your code", ajuda: "4 to 20 lowercase letters and numbers. It shows in the link and cannot be changed later.",
    aceito: "I have read and accept the", regras: "program rules", entrar: "Create my link",
    link: "Your link", copiar: "Copy", copiado: "Copied", dica: "To send people straight to another page, add ?ref= and your code to the end of its address.",
    cliques: "Visits through the link", cadastros: "Accounts created", clientes: "Paying customers",
    liberado: "Released to you", aguardando: "Waiting period", pago: "Already received",
    minimo: `Transfers are made from ${reais(REPASSE_MINIMO, "en")} released.`,
    pix: "Pix key to receive", pixAtual: (tipo: string, fim: string) => `Saved: ${tipo}, ending in ${fim}`, trocar: "Change key", salvar: "Save key", tipo: "Key type", chave: "Key", cancelar: "Cancel",
    tipos: { cpf: "CPF", cnpj: "CNPJ", email: "E-mail", telefone: "Phone", aleatoria: "Random key" } as Record<TipoPix, string>,
    ultimas: "Commissions", nenhuma: "No commissions yet. They show up here when someone subscribes through your link.",
    status: { paga: "Paid", cancelada: "Cancelled", liberada: "Released" }, libera: (d: string) => `Released on ${d}`, desconto: "Refund deduction",
    bloqueado: "Your participation is blocked. The link no longer generates commissions. Contact us to find out why.",
    painel: "Open the transfers panel",
    erros: { codigo: "Use 4 to 20 lowercase letters and numbers.", em_uso: "That code is taken. Try another one.", regras: "Tick that you accept the rules.", pix: "That key does not look valid for the chosen type.", limite: "Too many attempts. Wait a few minutes.", geral: "That did not work. Try again in a moment." } as Record<string, string>,
  },
};

const CAMPO = "h-11 w-full rounded-xl border border-line bg-bg px-3 text-sm text-text focus:border-primary/60 focus:outline-none";

export default function Afiliados() {
  const idioma = useIdioma();
  const t = TXT[idioma];
  const [dados, setDados] = useState<Dados | null>(null);
  const [erro, setErro] = useState<string | null>(null);
  const [ocupado, setOcupado] = useState(false);
  const [codigo, setCodigo] = useState("");
  const [aceito, setAceito] = useState(false);
  const [trocando, setTrocando] = useState(false);
  const [tipo, setTipo] = useState<TipoPix>("cpf");
  const [chave, setChave] = useState("");
  const [copiado, setCopiado] = useState(false);
  const confirmar = useConfirmar();
  const valor = (c: number) => reais(c, idioma);
  const dia = (d: string) => new Date(d).toLocaleDateString(idioma === "en" ? "en-US" : "pt-BR");

  const ler = useCallback(() => {
    fetch("/api/afiliados", { cache: "no-store" })
      .then(async (r) => (r.ok ? setDados(await r.json()) : setErro(t.erros.geral)))
      .catch(() => setErro(t.erros.geral));
  }, [t]);
  useEffect(ler, [ler]);

  async function enviar(corpo: Record<string, unknown>, feito?: () => void) {
    setErro(null);
    setOcupado(true);
    try {
      const r = await fetch("/api/afiliados", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(corpo) });
      const j = await r.json().catch(() => ({}));
      if (j.codigo === "confirmar_identidade") await confirmar.pedir(() => void enviar(corpo, feito));
      else if (!r.ok) setErro(t.erros[j.erro] ?? t.erros.geral);
      else {
        setDados(j);
        feito?.();
      }
    } catch {
      setErro(t.erros.geral);
    }
    setOcupado(false);
  }

  if (!dados)
    return <div className="grid h-full place-items-center p-6 text-sm text-muted">{erro ? <p role="alert">{erro}</p> : <Loader2 className="animate-spin" />}</div>;

  const aviso = erro && <p role="alert" className="mt-3 text-sm text-red-700 dark:text-red-300">{erro}</p>;
  return (
    <div className="h-full overflow-y-auto">
      <div className="mx-auto max-w-3xl px-5 py-8 sm:py-10">
        <h1 className="text-2xl font-semibold tracking-tight">{t.titulo}</h1>
        <p className="mt-2 max-w-2xl text-muted">{t.sub}</p>
        {dados.dono && <Link href="/app/afiliados/painel" className="mt-3 inline-block text-sm text-sky underline-offset-4 hover:underline">{t.painel}</Link>}

        {!dados.participa ? (
          <form
            className="mt-8 max-w-md"
            onSubmit={(e) => {
              e.preventDefault();
              void enviar({ acao: "entrar", codigo, aceito });
            }}
          >
            <label htmlFor="af-codigo" className="text-sm font-medium">{t.codigo}</label>
            <input id="af-codigo" value={codigo} onChange={(e) => setCodigo(e.target.value.toLowerCase().replace(/[^a-z0-9]/g, "").slice(0, 20))} autoComplete="off" autoCapitalize="none" spellCheck={false} aria-describedby="af-ajuda" className={`${CAMPO} mt-2`} />
            <p id="af-ajuda" className="mt-2 text-xs text-muted">{t.ajuda}</p>
            <label className="mt-5 flex items-start gap-2.5 text-sm">
              <input type="checkbox" checked={aceito} onChange={(e) => setAceito(e.target.checked)} className="mt-0.5 h-4 w-4 accent-primary" />
              <span>
                {t.aceito}{" "}
                <a href={idioma === "en" ? "/en/affiliates#regras" : "/afiliados#regras"} target="_blank" className="text-sky underline underline-offset-4">{t.regras}</a>
              </span>
            </label>
            {aviso}
            <Button type="submit" disabled={ocupado || codigo.length < 4 || !aceito} className="mt-5">
              {ocupado && <Loader2 size={16} className="animate-spin" />}{t.entrar}
            </Button>
          </form>
        ) : (
          <>
            {dados.bloqueado && <p role="status" className="mt-6 rounded-xl border border-red-500/40 bg-red-500/10 p-4 text-sm">{t.bloqueado}</p>}
            <section className="mt-8" aria-labelledby="af-link">
              <h2 id="af-link" className="text-sm font-medium">{t.link}</h2>
              <div className="mt-2 flex gap-2">
                <input readOnly value={dados.link} aria-labelledby="af-link" onFocus={(e) => e.target.select()} className={CAMPO} />
                <Button
                  onClick={() => {
                    void navigator.clipboard?.writeText(dados.link).then(() => {
                      setCopiado(true);
                      setTimeout(() => setCopiado(false), 1800);
                    });
                  }}
                  className="shrink-0"
                >
                  {copiado ? <Check size={16} /> : <Copy size={16} />}<span aria-live="polite">{copiado ? t.copiado : t.copiar}</span>
                </Button>
              </div>
              <p className="mt-2 text-xs text-muted">{t.dica}</p>
            </section>

            <section className="mt-8 rounded-2xl border border-line" aria-label={t.ultimas}>
              <dl className="grid divide-y divide-line sm:grid-cols-3 sm:divide-x sm:divide-y-0">
                {[[t.liberado, dados.liberado], [t.aguardando, dados.aguardando], [t.pago, dados.pago]].map(([r, v], i) => (
                  <div key={r} className="p-5">
                    <dt className="text-sm text-muted">{r}</dt>
                    <dd className={`mt-1 text-2xl font-semibold tabular-nums ${i === 0 ? "text-sky" : ""}`}>{valor(v as number)}</dd>
                  </div>
                ))}
              </dl>
              <dl className="grid grid-cols-3 gap-3 border-t border-line p-5 text-sm">
                {[[t.cliques, dados.cliques], [t.cadastros, dados.cadastros], [t.clientes, dados.clientes]].map(([r, v]) => (
                  <div key={r}><dt className="text-muted">{r}</dt><dd className="mt-0.5 font-medium tabular-nums">{v}</dd></div>
                ))}
              </dl>
            </section>
            <p className="mt-2 text-xs text-muted">{t.minimo}</p>

            <section className="mt-8" aria-labelledby="af-pix">
              <h2 id="af-pix" className="font-medium">{t.pix}</h2>
              {dados.pix && !trocando ? (
                <div className="mt-2 flex flex-wrap items-center gap-3 text-sm">
                  <span className="text-muted">{t.pixAtual(t.tipos[dados.pix.tipo], dados.pix.fim)}</span>
                  <Button size="sm" variant="secondary" onClick={() => setTrocando(true)}>{t.trocar}</Button>
                </div>
              ) : (
                <form
                  className="mt-3 flex flex-col gap-3 sm:flex-row sm:items-end"
                  onSubmit={(e) => {
                    e.preventDefault();
                    void enviar({ acao: "pix", tipo, chave }, () => {
                      setTrocando(false);
                      setChave("");
                    });
                  }}
                >
                  <label className="text-sm text-muted sm:w-44">
                    {t.tipo}
                    <select value={tipo} onChange={(e) => setTipo(e.target.value as TipoPix)} className={`${CAMPO} mt-1`}>
                      {TIPOS_PIX.map((x) => <option key={x} value={x}>{t.tipos[x]}</option>)}
                    </select>
                  </label>
                  <label className="flex-1 text-sm text-muted">
                    {t.chave}
                    <input value={chave} onChange={(e) => setChave(e.target.value)} maxLength={100} autoComplete="off" className={`${CAMPO} mt-1`} />
                  </label>
                  <Button type="submit" disabled={ocupado || !chave.trim()}>{t.salvar}</Button>
                  {trocando && <Button type="button" variant="ghost" onClick={() => setTrocando(false)}>{t.cancelar}</Button>}
                </form>
              )}
              {aviso}
            </section>

            <section className="mt-10" aria-labelledby="af-lista">
              <h2 id="af-lista" className="font-medium">{t.ultimas}</h2>
              {!dados.ultimas.length ? (
                <p className="mt-2 text-sm text-muted">{t.nenhuma}</p>
              ) : (
                <ul className="mt-3 divide-y divide-line rounded-2xl border border-line text-sm">
                  {dados.ultimas.map((c, i) => (
                    <li key={i} className="flex items-center justify-between gap-4 px-4 py-3">
                      <span className="text-muted">{dia(c.data)}</span>
                      <span className="flex-1 text-muted">
                        {c.centavos < 0 ? t.desconto : c.status !== "pendente" ? t.status[c.status] : new Date(c.liberaEm) <= new Date() ? t.status.liberada : t.libera(dia(c.liberaEm))}
                      </span>
                      <span className={`font-medium tabular-nums ${c.status === "cancelada" ? "text-muted line-through" : ""}`}>{valor(c.centavos)}</span>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          </>
        )}
      </div>
      {confirmar.janela}
    </div>
  );
}
