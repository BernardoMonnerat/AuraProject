"use client";

import { converter, dinheiro, moedaDe, mostrar, temPix } from "@/lib/moedas";
import ComparaPreco from "./ComparaPreco";
import { useEffect, useRef, useState } from "react";
import { useTr } from "@/components/site/Frases";
import { ArrowLeft, Check, CheckCircle2, Copy as CopyIcon, CreditCard, Loader2, Lock, QrCode, X } from "lucide-react";
import Button from "@/components/ui/Button";
import AuraMark from "@/components/brand/AuraMark";
import { PRECOS, GARANTIA_DIAS, MAX_ASSENTOS, reais, valorCobrado, valorNaMoeda, type Ciclo, type PlanoPago, EMPRESA_MIN_ASSENTOS, precoNormal, precoPorPessoa } from "@/lib/precos";
import { Minus, Plus } from "lucide-react";
import type { Copy, Lang } from "@/lib/landing-copy";

type Pix = { id: string; qr: string | null; copiaECola: string };
type Etapa = 0 | 1 | 2 | 3;

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

/**
 * Compra dentro do site (como nos assistentes de IA mais conhecidos): o modal abre sobre a página,
 * sem redirecionar no Pix. O valor vem sempre do servidor (lib/precos.ts), nunca daqui.
 * Sem chave do Mercado Pago configurada, roda em modo de demonstração e avisa isso na tela.
 */
export default function Checkout({
  plano,
  cicloInicial,
  t,
  tp,
  calc,
  lang,
  onClose,
  assentosIniciais,
}: {
  plano: PlanoPago;
  cicloInicial: Ciclo;
  t: Copy["checkout"];
  tp: Copy["pricing"];
  calc: Copy["calc"];
  lang: Lang;
  onClose: () => void;
  /** Business: quantas pessoas já vêm marcadas (a página de empresas abre com 2 ou 10). */
  assentosIniciais?: number;
}) {
  const trd = useTr();
  const [etapa, setEtapa] = useState<Etapa>(0);
  const [ciclo, setCiclo] = useState<Ciclo>(cicloInicial);
  /** Business: quantas pessoas da equipe (cada lugar é um usuário). */
  const [assentos, setAssentos] = useState(Math.min(Math.max(1, assentosIniciais ?? 1), MAX_ASSENTOS));
  const [nome, setNome] = useState("");
  const [email, setEmail] = useState("");
  // Cupom de quem indicou (programa de afiliados): opcional, só atribui a venda, não dá desconto.
  const [cupom, setCupom] = useState("");
  const [metodo, setMetodo] = useState<"pix" | "cartao">(temPix(lang) ? "pix" : "cartao");
  const [erro, setErro] = useState<string | null>(null);
  const [carregando, setCarregando] = useState(false);
  const [demo, setDemo] = useState(false);
  const [precisaLogin, setPrecisaLogin] = useState(false);
  const [pix, setPix] = useState<Pix | null>(null);
  const [copiado, setCopiado] = useState(false);
  const caixa = useRef<HTMLDivElement>(null);
  /** Número desta tentativa de compra: repetir o mesmo pedido (clique duplo, conexão que caiu) não cria outra cobrança. */
  const tentativa = useRef("");

  const tier = tp.tiers.find((x) => x.id === plano)!;
  const total = mostrar(valorNaMoeda(plano, ciclo, assentos, moedaDe(lang)), lang);
  // Sem promoção os dois valores são iguais e nada aparece riscado (na moeda do idioma: preço normal convertido).
  const n = plano === "business" ? assentos : 1;
  const normal = precoNormal(plano, ciclo, assentos) * (ciclo === "anual" ? 12 : 1) * n;
  const normalNaMoeda = converter(precoNormal(plano, ciclo, assentos), moedaDe(lang)) * (ciclo === "anual" ? 12 : 1) * n;

  // Fecha no Esc, trava a rolagem do fundo e põe o foco no modal.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    document.addEventListener("keydown", onKey);
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    caixa.current?.focus();
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = overflow;
    };
  }, [onClose]);

  // Pix real: consulta o status a cada 4 s até aprovar.
  useEffect(() => {
    if (!pix || demo) return;
    const id = setInterval(async () => {
      try {
        const r = await fetch(`/api/checkout/status?id=${encodeURIComponent(pix.id)}`, { cache: "no-store" });
        const j = await r.json();
        if (j.status === "approved") {
          clearInterval(id);
          setEtapa(3);
        }
      } catch {
        /* tenta de novo no próximo ciclo */
      }
    }, 4000);
    return () => clearInterval(id);
  }, [pix, demo]);

  function validarDados() {
    if (!nome.trim()) return setErro(t.errors.name);
    if (!EMAIL.test(email.trim())) return setErro(t.errors.email);
    setErro(null);
    setEtapa(2);
  }

  async function pagar() {
    setErro(null);
    setCarregando(true);
    try {
      tentativa.current ||= crypto.randomUUID();
      const r = await fetch("/api/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ plano, ciclo, metodo, nome: nome.trim(), email: email.trim(), lang, moeda: moedaDe(lang), tentativa: tentativa.current, ...(plano === "business" ? { assentos } : {}), ...(cupom ? { cupom } : {}) }),
      });
      const j = await r.json().catch(() => ({}));
      if (r.status === 401 && j.precisaLogin) {
        setPrecisaLogin(true);
        return;
      }
      // 409: já tem outro plano valendo; o servidor explica o que fazer.
      if (r.status === 409 && typeof j.erro === "string") return setErro(j.erro);
      // Cupom que não existe: volta para os dados, onde ele foi digitado.
      if (r.status === 400 && cupom && typeof j.erro === "string") {
        setEtapa(1);
        return setErro(j.erro);
      }
      if (!r.ok) throw new Error(j.erro || "erro");
      tentativa.current = ""; // cobrança criada: a próxima compra é outra
      if (j.modo === "demo") {
        setDemo(true);
        if (metodo === "pix") setPix({ id: "demo", qr: null, copiaECola: j.copiaECola });
        return;
      }
      if (j.tipo === "pix") setPix({ id: j.id, qr: j.qr, copiaECola: j.copiaECola });
      else if (j.tipo === "cartao" && typeof j.url === "string" && j.url.startsWith("https://")) window.location.href = j.url;
    } catch {
      setErro(t.errors.generic);
    } finally {
      setCarregando(false);
    }
  }

  async function copiar() {
    if (!pix) return;
    try {
      await navigator.clipboard.writeText(pix.copiaECola);
      setCopiado(true);
      setTimeout(() => setCopiado(false), 2500);
    } catch {
      /* sem permissão: o código continua visível para copiar à mão */
    }
  }

  const campo = "h-11 w-full rounded-xl border border-line bg-bg px-3.5 text-sm text-text outline-none transition-colors placeholder:text-muted/90 focus:border-primary";

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center sm:items-center" role="dialog" aria-modal="true" aria-labelledby="checkout-titulo">
      <button type="button" aria-label={t.close} onClick={onClose} className="fade-in absolute inset-0 bg-[#04120e]/70 backdrop-blur-sm" />
      <div
        ref={caixa}
        tabIndex={-1}
        className="fade-up relative max-h-[92dvh] w-full max-w-md overflow-y-auto rounded-t-3xl border border-line bg-surface p-6 shadow-elev outline-none sm:rounded-3xl"
      >
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <AuraMark size={20} />
            <h2 id="checkout-titulo" className="font-semibold">
              {t.title}
            </h2>
          </div>
          <button type="button" onClick={onClose} aria-label={t.close} className="rounded-lg p-1.5 text-muted hover:bg-ink/5 hover:text-text">
            <X size={18} />
          </button>
        </div>

        {etapa < 3 && (
          <ol className="mt-5 grid grid-cols-3 gap-2 text-xs" aria-label="Etapas">
            {t.step.map((s, i) => (
              <li key={s} className={`border-t-2 pt-2 ${i <= etapa ? "border-primary text-text" : "border-line text-muted"}`} aria-current={i === etapa ? "step" : undefined}>
                {s}
              </li>
            ))}
          </ol>
        )}

        {/* Resumo sempre visível */}
        {etapa < 3 && (
          <div className="mt-5 rounded-2xl border border-line bg-bg/60 p-4">
            <div className="flex items-center justify-between text-sm">
              <span className="text-muted">{t.plan}</span>
              <span className="font-medium">Aura {tier.name}</span>
            </div>
            <div className="mt-3 flex items-center justify-between text-sm">
              <span className="text-muted">{t.cycle}</span>
              <div className="inline-flex rounded-full border border-line p-0.5">
                {(["mensal", "anual"] as Ciclo[]).map((c) => (
                  <button
                    key={c}
                    type="button"
                    disabled={!!pix}
                    onClick={() => setCiclo(c)}
                    className={`rounded-full px-3 py-1 text-xs transition-colors ${ciclo === c ? "bg-primary text-white" : "text-muted hover:text-text"}`}
                  >
                    {c === "mensal" ? tp.monthly : tp.yearly}
                  </button>
                ))}
              </div>
            </div>
            {plano === "business" && (
              <div className="mt-3 flex items-center justify-between text-sm">
                <span className="text-muted">{lang !== "pt" ? trd("People on the team") : "Pessoas na equipe"}</span>
                <div className="inline-flex items-center gap-1 rounded-full border border-line p-0.5">
                  <button type="button" disabled={!!pix || assentos <= 1} onClick={() => setAssentos((n) => Math.max(1, n - 1))} aria-label={lang !== "pt" ? trd("Fewer people") : "Menos pessoas"} className="rounded-full p-1.5 text-muted hover:text-text disabled:opacity-30">
                    <Minus size={13} />
                  </button>
                  <span className="min-w-[2ch] text-center font-medium tabular-nums">{assentos}</span>
                  <button type="button" disabled={!!pix || assentos >= MAX_ASSENTOS} onClick={() => setAssentos((n) => Math.min(MAX_ASSENTOS, n + 1))} aria-label={lang !== "pt" ? trd("More people") : "Mais pessoas"} className="rounded-full p-1.5 text-muted hover:text-text disabled:opacity-30">
                    <Plus size={13} />
                  </button>
                </div>
              </div>
            )}
            {plano === "business" && (
              <p className={`mt-2 text-xs ${assentos >= EMPRESA_MIN_ASSENTOS ? "font-medium text-emerald-600 dark:text-emerald-400" : "text-muted"}`}>
                {assentos >= EMPRESA_MIN_ASSENTOS
                  ? lang !== "pt"
                    ? trd.f("Business price for {0}+ people: {1} per person a month", EMPRESA_MIN_ASSENTOS, dinheiro(precoPorPessoa(plano, ciclo, assentos), lang))
                    : `Preço Empresa (${EMPRESA_MIN_ASSENTOS} pessoas ou mais): ${dinheiro(precoPorPessoa(plano, ciclo, assentos), lang)} por pessoa ao mês`
                  : lang !== "pt"
                    ? trd.f("From {0} people, the price per person drops to {1}", EMPRESA_MIN_ASSENTOS, dinheiro(precoPorPessoa(plano, ciclo, EMPRESA_MIN_ASSENTOS), lang))
                    : `A partir de ${EMPRESA_MIN_ASSENTOS} pessoas, o preço por pessoa cai para ${dinheiro(precoPorPessoa(plano, ciclo, EMPRESA_MIN_ASSENTOS), lang)}`}
              </p>
            )}
            <div className="mt-3 flex items-center justify-between border-t border-line pt-3">
              <span className="text-sm text-muted">{t.total}</span>
              <span className="text-lg font-semibold">
                {normal > valorCobrado(plano, ciclo, assentos) && <s className="mr-2 text-sm font-normal text-muted decoration-[#f87171] decoration-2">{mostrar(normalNaMoeda, lang)}</s>}
                {total}
              </span>
            </div>
          </div>
        )}

        {etapa === 0 && (
          <div className="mt-5 space-y-4">
            <ComparaPreco itens={calc.items} precoAura={ciclo === "anual" ? PRECOS[plano].anualPorMes : PRECOS[plano].mensal} t={tp.compara} nota={calc.note} lang={lang} compacto />
            <ul className="space-y-2 text-sm">
              {tier.items.slice(0, 4).map((f) => (
                <li key={f} className="flex items-start gap-2">
                  <Check size={15} className="mt-0.5 text-sky" aria-hidden="true" /> {f}
                </li>
              ))}
            </ul>
            <Button className="w-full" onClick={() => setEtapa(1)}>
              {t.next}
            </Button>
          </div>
        )}

        {etapa === 1 && (
          <form
            className="mt-5 space-y-3"
            onSubmit={(e) => {
              e.preventDefault();
              validarDados();
            }}
          >
            <label className="block text-sm">
              <span className="mb-1.5 block text-muted">{t.name}</span>
              <input className={campo} value={nome} onChange={(e) => setNome(e.target.value)} autoComplete="name" maxLength={120} required />
            </label>
            <label className="block text-sm">
              <span className="mb-1.5 block text-muted">{t.email}</span>
              <input className={campo} type="email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" maxLength={200} required />
            </label>
            <label className="block text-sm">
              <span className="mb-1.5 block text-muted">{lang === "pt" ? "Cupom de quem te indicou (opcional)" : "Referral coupon (optional)"}</span>
              <input className={`${campo} font-mono uppercase`} value={cupom} onChange={(e) => setCupom(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 20))} autoComplete="off" spellCheck={false} />
            </label>
            {erro && <p className="text-sm text-sky">{erro}</p>}
            <div className="flex gap-2 pt-1">
              <Button type="button" variant="secondary" onClick={() => setEtapa(0)}>
                <ArrowLeft size={16} /> {t.back}
              </Button>
              <Button type="submit" className="flex-1">
                {t.next}
              </Button>
            </div>
          </form>
        )}

        {etapa === 2 && (
          <div className="mt-5 space-y-4">
            {precisaLogin ? (
              <div className="space-y-3 rounded-2xl border border-primary/30 bg-primary/10 p-4 text-sm">
                <p>{t.needLogin}</p>
                <Button href="/login?next=/%23planos" className="w-full">
                  {t.login}
                </Button>
              </div>
            ) : !pix ? (
              <>
                <div role="radiogroup" className={`grid gap-2 ${temPix(lang) ? "grid-cols-2" : "grid-cols-1"}`}>
                  {(
                    [
                      ["pix", t.pix, QrCode],
                      ["cartao", t.card, CreditCard],
                    ] as const
                  ).filter(([id]) => id !== "pix" || temPix(lang)).map(([id, label, Icone]) => (
                    <button
                      key={id}
                      type="button"
                      role="radio"
                      aria-checked={metodo === id}
                      onClick={() => setMetodo(id)}
                      className={`flex items-center justify-center gap-2 rounded-xl border px-3 py-3 text-sm font-medium transition-colors ${
                        metodo === id ? "border-primary bg-primary/10 text-text" : "border-line text-muted hover:border-line-strong"
                      }`}
                    >
                      <Icone size={17} /> {label}
                    </button>
                  ))}
                </div>
                <p className="text-sm leading-relaxed text-muted">{metodo === "pix" ? t.pixHint : t.cardHint}</p>
                {erro && <p className="text-sm text-sky">{erro}</p>}
                <div className="flex gap-2">
                  <Button type="button" variant="secondary" onClick={() => setEtapa(1)}>
                    <ArrowLeft size={16} /> {t.back}
                  </Button>
                  <Button className="flex-1" onClick={pagar} disabled={carregando}>
                    {carregando ? <Loader2 size={16} className="aura-spin" /> : <Lock size={15} />}
                    {metodo === "pix" ? t.genPix : t.payCard} · {total}
                  </Button>
                </div>
              </>
            ) : (
              <div className="space-y-3 text-center">
                <div className="mx-auto flex h-52 w-52 items-center justify-center rounded-2xl border border-line bg-white p-3">
                  {pix.qr ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={`data:image/png;base64,${pix.qr}`} alt="QR code Pix" className="h-full w-full" />
                  ) : (
                    <QrCode size={120} className="text-[#0f3a2e]" aria-label="QR code Pix (demonstração)" />
                  )}
                </div>
                <p className="break-all rounded-xl border border-line bg-bg/60 px-3 py-2 text-left font-mono text-[11px] text-muted">{pix.copiaECola}</p>
                <Button variant="secondary" className="w-full" onClick={copiar}>
                  {copiado ? <Check size={16} /> : <CopyIcon size={16} />} {copiado ? t.copied : t.copy}
                </Button>
                {!demo && (
                  <p className="inline-flex items-center gap-2 text-sm text-muted">
                    <Loader2 size={14} className="aura-spin" /> {t.waiting}
                  </p>
                )}
              </div>
            )}

            {demo && (
              <div className="space-y-2 rounded-xl border border-dashed border-sky/50 bg-sky/[0.07] p-3 text-xs leading-relaxed text-muted">
                <p>{t.demo}</p>
                <Button size="sm" className="w-full" onClick={() => setEtapa(3)}>
                  {t.simulate}
                </Button>
              </div>
            )}
          </div>
        )}

        {etapa === 3 && (
          <div className="py-6 text-center">
            <CheckCircle2 size={52} className="mx-auto text-sky" aria-hidden="true" />
            <h3 className="mt-4 text-xl font-semibold">{t.successTitle}</h3>
            <p className="mt-2 text-sm text-muted">{t.successBody}</p>
            <Button href="/app" className="mt-6 w-full">
              {t.goApp}
            </Button>
          </div>
        )}

        {etapa < 3 && (
          <div className="mt-6 space-y-1.5 border-t border-line pt-4 text-[11px] leading-relaxed text-muted">
            <p className="flex items-start gap-1.5">
              <Lock size={12} className="mt-0.5 shrink-0" /> {t.secure}
            </p>
            <p>
              {GARANTIA_DIAS} {lang === "pt" ? "dias de garantia." : trd("-day guarantee.")} {t.terms}
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
