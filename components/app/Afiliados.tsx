"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { Check, Copy, Download, Loader2, Trophy } from "lucide-react";
import Button from "@/components/ui/Button";
import { COMISSAO, REPASSE_MINIMO, TIPOS_PIX, type Modelo, type PlanoComissao, type TipoPix } from "@/lib/afiliados";
import { reais } from "@/lib/precos";
import { useIdioma } from "./Idioma";
import { useConfirmar } from "./use-confirmar";

type Dados = {
  participa: boolean; dono: boolean; codigo: string; bloqueado: boolean; link: string; pix: { tipo: TipoPix; fim: string } | null;
  cliques: number; cadastros: number; clientes: number; aguardando: number; liberado: number; pago: number;
  ultimas: { data: string; centavos: number; status: "pendente" | "paga" | "cancelada"; liberaEm: string; tipo?: string }[];
  modelo: Modelo; hibridoAprovado: boolean; cupom: string;
  regras: Record<PlanoComissao, { cpa: number; pct: number; meses: number; hibFracao: number; hibPct: number }>;
  ranking: { codigo: string; assinantes: number; eu: boolean }[];
};

const TXT = {
  pt: {
    titulo: "Afiliados",
    sub: `Indique a Aura com o seu link ou cupom e ganhe por cada assinante: um valor fixo ou uma porcentagem de cada pagamento, por até ${COMISSAO.meses} meses.`,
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
    cupomT: "Seu cupom", cupomD: "Quem digitar este cupom na hora de assinar conta para você, mesmo sem ter clicado no seu link.", cupomTrocar: "Trocar cupom", cupomSalvar: "Salvar cupom", cupomAjuda: "De 4 a 20 letras e números, por exemplo SEUNOME10.",
    modeloT: "Como você quer ganhar",
    modelos: {
      revshare: (r: Regra) => [`Porcentagem: ${r.pct}% de cada pagamento`, `Enquanto o cliente pagar, por até ${r.meses} meses. Bom para quem traz clientes que ficam.`],
      cpa: (r: Regra, v: (c: number) => string) => [`Valor fixo: ${v(r.cpa)} por assinante novo`, "Uma vez só, no primeiro pagamento. No Business, por pessoa da equipe."],
      hibrido: (r: Regra, v: (c: number) => string) => [`Híbrido: ${v(Math.floor(r.cpa * r.hibFracao))} + ${r.hibPct}% de cada pagamento`, "Para parceiros aprovados pela Aura."],
    } as Record<Modelo, (r: Regra, v: (c: number) => string) => string[]>,
    modeloNota: "Valores do plano Pro. A troca vale para os próximos pagamentos; o que já foi gerado não muda.",
    rankingT: "Ranking do mês", rankingVazio: "Ninguém trouxe assinante este mês ainda. O primeiro lugar está livre.", voce: "você", assinantes: (n: number) => `${n} ${n === 1 ? "assinante" : "assinantes"}`,
    kitT: "Kit de divulgação", kitD: "Vídeos e textos prontos. Sempre avise que é link de indicação (#publi) e mostre o que a Aura faz de verdade, sem prometer ganho.",
    videos: [["Aura em 2 minutos", "/kit/aura-apresentacao.mp4"], ["Aura Studio: vídeos e imagens com IA", "/kit/aura-studio.mp4"]] as [string, string][],
    textos: [
      (l: string, c: string) => `Uso a Aura para conversar com várias IAs num lugar só: ChatGPT, Claude, Gemini e outras, com uma assinatura. Ela até cria o site do seu negócio pelo WhatsApp. Meu link de indicação: ${l} (ou cupom ${c}) #publi`,
      (l: string, c: string) => `Precisa de um site para o seu negócio e não sabe programar? Na Aura você pede por mensagem ou áudio e recebe o site pronto. Testa pelo meu link: ${l} — cupom ${c} #publi`,
      (l: string, c: string) => `Vídeos e imagens com IA, chat com as melhores IAs e site pelo WhatsApp: tudo na Aura. Link de indicação: ${l} · cupom ${c} #publi`,
    ],
    copiarTexto: "Copiar texto", baixar: "Baixar",
    tipos2: { cpa: "Valor fixo", hibrido: "Híbrido", revshare: "Porcentagem", desconto: "Desconto" } as Record<string, string>,
    erros: { hibrido: "O modelo híbrido precisa ser aprovado pela Aura.", cupom: "Use de 4 a 20 letras e números.", codigo: "Use de 4 a 20 letras minúsculas e números.", em_uso: "Esse código já é de outra pessoa. Tente outro.", regras: "Marque que aceita as regras.", pix: "Essa chave não parece válida para o tipo escolhido.", limite: "Muitas tentativas. Espere alguns minutos.", geral: "Não deu certo agora. Tente de novo em instantes." } as Record<string, string>,
  },
  en: {
    titulo: "Affiliates",
    sub: `Recommend Aura with your link or coupon and earn for each subscriber: a fixed amount or a percentage of each payment, for up to ${COMISSAO.meses} months.`,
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
    cupomT: "Your coupon", cupomD: "Anyone who types this coupon when subscribing counts for you, even without clicking your link.", cupomTrocar: "Change coupon", cupomSalvar: "Save coupon", cupomAjuda: "4 to 20 letters and numbers, for example YOURNAME10.",
    modeloT: "How you want to earn",
    modelos: {
      revshare: (r: Regra) => [`Percentage: ${r.pct}% of each payment`, `While the customer pays, for up to ${r.meses} months. Good if your customers stay.`],
      cpa: (r: Regra, v: (c: number) => string) => [`Fixed amount: ${v(r.cpa)} per new subscriber`, "Once, on the first payment. On Business, per team member."],
      hibrido: (r: Regra, v: (c: number) => string) => [`Hybrid: ${v(Math.floor(r.cpa * r.hibFracao))} + ${r.hibPct}% of each payment`, "For partners approved by Aura."],
    } as Record<Modelo, (r: Regra, v: (c: number) => string) => string[]>,
    modeloNota: "Pro plan amounts. The change applies to future payments; what was already generated does not change.",
    rankingT: "This month's ranking", rankingVazio: "Nobody has brought a subscriber this month yet. First place is open.", voce: "you", assinantes: (n: number) => `${n} ${n === 1 ? "subscriber" : "subscribers"}`,
    kitT: "Promotion kit", kitD: "Ready videos and texts. Always say it is a referral link (#ad) and show what Aura really does, without promising income.",
    videos: [["Aura in 2 minutes", "/kit/aura-apresentacao.mp4"], ["Aura Studio: AI videos and images", "/kit/aura-studio.mp4"]] as [string, string][],
    textos: [
      (l: string, c: string) => `I use Aura to talk to several AIs in one place: ChatGPT, Claude, Gemini and more, with one subscription. It even builds your business website over WhatsApp. My referral link: ${l} (or coupon ${c}) #ad`,
      (l: string, c: string) => `Need a website for your business and can't code? On Aura you ask by message or voice note and get the site ready. Try it with my link: ${l} — coupon ${c} #ad`,
      (l: string, c: string) => `AI videos and images, chat with the best AIs and websites over WhatsApp: all in Aura. Referral link: ${l} · coupon ${c} #ad`,
    ],
    copiarTexto: "Copy text", baixar: "Download",
    tipos2: { cpa: "Fixed amount", hibrido: "Hybrid", revshare: "Percentage", desconto: "Deduction" } as Record<string, string>,
    erros: { hibrido: "The hybrid model must be approved by Aura.", cupom: "Use 4 to 20 letters and numbers.", codigo: "Use 4 to 20 lowercase letters and numbers.", em_uso: "That code is taken. Try another one.", regras: "Tick that you accept the rules.", pix: "That key does not look valid for the chosen type.", limite: "Too many attempts. Wait a few minutes.", geral: "That did not work. Try again in a moment." } as Record<string, string>,
  },
};

type Regra = { cpa: number; pct: number; meses: number; hibFracao: number; hibPct: number };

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
  const [cupomNovo, setCupomNovo] = useState<string | null>(null);
  const [textoCopiado, setTextoCopiado] = useState<number | null>(null);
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

            <section className="mt-8" aria-labelledby="af-cupom">
              <h2 id="af-cupom" className="text-sm font-medium">{t.cupomT}</h2>
              <p className="mt-1 text-xs text-muted">{t.cupomD}</p>
              {cupomNovo === null ? (
                <div className="mt-2 flex flex-wrap items-center gap-3">
                  <span className="rounded-xl border border-line bg-bg px-4 py-2 font-mono text-base font-semibold tracking-wider">{dados.cupom}</span>
                  <Button size="sm" variant="secondary" onClick={() => setCupomNovo(dados.cupom)}>{t.cupomTrocar}</Button>
                </div>
              ) : (
                <form
                  className="mt-2 flex flex-col gap-2 sm:flex-row"
                  onSubmit={(e) => {
                    e.preventDefault();
                    void enviar({ acao: "cupom", cupom: cupomNovo }, () => setCupomNovo(null));
                  }}
                >
                  <input value={cupomNovo} onChange={(e) => setCupomNovo(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 20))} aria-label={t.cupomT} aria-describedby="af-cupom-ajuda" autoComplete="off" className={`${CAMPO} font-mono sm:max-w-xs`} />
                  <Button type="submit" disabled={ocupado || cupomNovo.length < 4}>{t.cupomSalvar}</Button>
                  <Button type="button" variant="ghost" onClick={() => setCupomNovo(null)}>{t.cancelar}</Button>
                </form>
              )}
              {cupomNovo !== null && <p id="af-cupom-ajuda" className="mt-1 text-xs text-muted">{t.cupomAjuda}</p>}
            </section>

            <section className="mt-8" aria-labelledby="af-modelo">
              <h2 id="af-modelo" className="text-sm font-medium">{t.modeloT}</h2>
              <div role="radiogroup" aria-labelledby="af-modelo" className="mt-2 grid gap-2 sm:grid-cols-2">
                {(["revshare", "cpa", ...(dados.hibridoAprovado ? (["hibrido"] as const) : [])] as Modelo[]).map((m) => {
                  const [nomeM, descM] = t.modelos[m](dados.regras.pro, valor);
                  const ativo = dados.modelo === m;
                  return (
                    <button
                      key={m}
                      type="button"
                      role="radio"
                      aria-checked={ativo}
                      disabled={ocupado}
                      onClick={() => !ativo && void enviar({ acao: "modelo", modelo: m })}
                      className={`rounded-2xl border p-4 text-left text-sm transition-colors ${ativo ? "border-primary bg-primary/10" : "border-line hover:border-line-strong"}`}
                    >
                      <span className="flex items-center gap-2 font-medium">{ativo && <Check size={15} className="text-sky" />}{nomeM}</span>
                      <span className="mt-1 block text-xs text-muted">{descM}</span>
                    </button>
                  );
                })}
              </div>
              <p className="mt-2 text-xs text-muted">{t.modeloNota}</p>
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
                        {c.tipo && c.tipo !== "revshare" && c.centavos > 0 ? `${t.tipos2[c.tipo] ?? ""} · ` : ""}{c.centavos < 0 ? t.desconto : c.status !== "pendente" ? t.status[c.status] : new Date(c.liberaEm) <= new Date() ? t.status.liberada : t.libera(dia(c.liberaEm))}
                      </span>
                      <span className={`font-medium tabular-nums ${c.status === "cancelada" ? "text-muted line-through" : ""}`}>{valor(c.centavos)}</span>
                    </li>
                  ))}
                </ul>
              )}
            </section>

            <section className="mt-10" aria-labelledby="af-ranking">
              <h2 id="af-ranking" className="flex items-center gap-2 font-medium"><Trophy size={17} className="text-sky" />{t.rankingT}</h2>
              {!dados.ranking.length ? (
                <p className="mt-2 text-sm text-muted">{t.rankingVazio}</p>
              ) : (
                <ol className="mt-3 divide-y divide-line rounded-2xl border border-line text-sm">
                  {dados.ranking.map((r, i) => (
                    <li key={r.codigo} className={`flex items-center gap-3 px-4 py-2.5 ${r.eu ? "bg-primary/10" : ""}`}>
                      <span className="w-6 font-semibold tabular-nums text-muted">{i + 1}º</span>
                      <span className="flex-1 font-mono">{r.codigo}{r.eu && <span className="ml-2 font-sans text-xs text-sky">({t.voce})</span>}</span>
                      <span className="tabular-nums text-muted">{t.assinantes(r.assinantes)}</span>
                    </li>
                  ))}
                </ol>
              )}
            </section>

            <section className="mt-10" aria-labelledby="af-kit">
              <h2 id="af-kit" className="font-medium">{t.kitT}</h2>
              <p className="mt-1 text-sm text-muted">{t.kitD}</p>
              <div className="mt-3 grid gap-3 sm:grid-cols-2">
                {t.videos.map(([nomeV, src]) => (
                  <figure key={src} className="overflow-hidden rounded-2xl border border-line">
                    <video src={src} controls preload="none" playsInline className="aspect-video w-full bg-black" />
                    <figcaption className="flex items-center justify-between gap-2 p-3 text-sm">
                      <span>{nomeV}</span>
                      <a href={src} download className="inline-flex items-center gap-1 text-sky hover:underline"><Download size={14} />{t.baixar}</a>
                    </figcaption>
                  </figure>
                ))}
              </div>
              <ul className="mt-3 space-y-2">
                {t.textos.map((f, i) => {
                  const texto = f(dados.link, dados.cupom);
                  return (
                    <li key={i} className="rounded-2xl border border-line p-4 text-sm">
                      <p className="leading-relaxed">{texto}</p>
                      <Button
                        size="sm"
                        variant="secondary"
                        className="mt-2"
                        onClick={() => {
                          void navigator.clipboard?.writeText(texto).then(() => {
                            setTextoCopiado(i);
                            setTimeout(() => setTextoCopiado(null), 1800);
                          });
                        }}
                      >
                        {textoCopiado === i ? <Check size={14} /> : <Copy size={14} />}<span aria-live="polite">{textoCopiado === i ? t.copiado : t.copiarTexto}</span>
                      </Button>
                    </li>
                  );
                })}
              </ul>
            </section>
          </>
        )}
      </div>
      {confirmar.janela}
    </div>
  );
}
