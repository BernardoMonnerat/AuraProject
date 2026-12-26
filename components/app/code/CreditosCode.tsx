"use client";

import { converter, dinheiro, moedaDe, mostrar, temPix } from "@/lib/moedas";
import { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { CheckCircle2, Copy, CreditCard, Loader2, QrCode, X, Zap } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { reais } from "@/lib/precos";
import { cn } from "@/lib/utils";

/**
 * Créditos do Aura Code (como os do Lovable): pacotes que valem só no Code. Saldo no topo do Code, painel de compra
 * (Pix ou cartão, pelo /api/checkout com produto "code") e a escolha de gastar créditos mesmo com cota no plano.
 */
type Pacote = { id: string; creditos: number; centavos: number };
type Movimento = { delta: number; motivo: string; created_at: string };
type Info = { logado: boolean; banco: boolean; saldo: number; pacotes: Pacote[]; historico: Movimento[] };

const EVENTO = "aura:creditos-code";
const CHAVE_USAR = "aura-code-creditos";
/** Avisa o saldo para reler (depois de cada resposta do Code). */
export const avisarCreditosCode = () => window.dispatchEvent(new CustomEvent(EVENTO));
/** A pessoa escolheu gastar os créditos do Code mesmo com cota no plano? */
export const usarCreditosAgora = () => {
  try {
    return localStorage.getItem(CHAVE_USAR) === "1";
  } catch {
    return false;
  }
};

const SITE_TOP = 70; // créditos de um site novo completo com a IA top (lib/precos.ts)

const TXT = {
  pt: {
    titulo: "Créditos do Aura Code",
    saldo: (n: number) => `${n} ${n === 1 ? "crédito" : "créditos"}`,
    botao: "Créditos",
    sub: "Para quem cria muitos sites. O Code usa primeiro a cota do seu plano. Quando ela acaba (ou no plano grátis), passa a usar estes créditos, sempre com as melhores IAs. Os créditos não vencem.",
    gasto: "Quanto gasta, em média",
    itens: [
      ["Site novo completo, com a IA top e o diretor criativo", "≈ 70"],
      ["Mudança grande no site", "10 a 25"],
      ["Mudança pequena (texto, cor, foto)", "1 a 5"],
      ["Conversa ou plano", "1 a 6"],
    ] as [string, string][],
    gastoNota: "Cada pedido gasta pelo custo real: o que sobrar da estimativa volta para o seu saldo.",
    sites: (n: number) => `≈ ${n} ${n === 1 ? "site novo" : "sites novos"} com a IA top`,
    porCredito: (v: string) => `${v} por crédito`,
    pix: "Pix",
    cartao: "Cartão",
    usar: "Usar os créditos agora, mesmo com cota no plano",
    usarDica: "Assim a cota do plano fica para o chat.",
    seuSaldo: "Seu saldo",
    historico: "Últimos movimentos",
    motivos: { pacote: "Compra", uso: "Uso no Code", devolucao: "Sobra devolvida", ajuste: "Ajuste", estorno: "Estorno" } as Record<string, string>,
    semBanco: "Os créditos ficam disponíveis quando a Aura estiver com o banco de dados ligado.",
    entrar: "Entre na sua conta para comprar créditos.",
    pixCopiar: "Pix copia e cola: pague no app do seu banco. Os créditos entram assim que o pagamento for aprovado.",
    demo: "Demonstração: nada foi cobrado.",
    ok: "Pagamento recebido. Seus créditos já estão no saldo.",
    fechar: "Fechar",
    erro: "Não deu para iniciar o pagamento. Tente de novo.",
  },
  en: {
    titulo: "Aura Code credits",
    saldo: (n: number) => `${n} credit${n === 1 ? "" : "s"}`,
    botao: "Credits",
    sub: "For people who build lots of sites. Code uses your plan's allowance first. When it runs out (or on the free plan), it uses these credits, always with the best AIs. Credits never expire.",
    gasto: "Typical cost",
    itens: [
      ["New full site, with the top AI and the creative director", "≈ 70"],
      ["Big change to the site", "10 to 25"],
      ["Small change (text, color, photo)", "1 to 5"],
      ["Chat or plan", "1 to 6"],
    ] as [string, string][],
    gastoNota: "Each request costs what it really used: anything left from the estimate goes back to your balance.",
    sites: (n: number) => `≈ ${n} new site${n === 1 ? "" : "s"} with the top AI`,
    porCredito: (v: string) => `${v} per credit`,
    pix: "Pix",
    cartao: "Card",
    usar: "Use credits now, even with plan allowance left",
    usarDica: "That keeps your plan's allowance for chat.",
    seuSaldo: "Your balance",
    historico: "Recent activity",
    motivos: { pacote: "Purchase", uso: "Used in Code", devolucao: "Refunded leftover", ajuste: "Adjustment", estorno: "Refund" } as Record<string, string>,
    semBanco: "Credits become available once Aura's database is on.",
    entrar: "Sign in to buy credits.",
    pixCopiar: "Pix copy and paste: pay in your bank app. Credits arrive once the payment is approved.",
    demo: "Demo: nothing was charged.",
    ok: "Payment received. Your credits are in your balance.",
    fechar: "Close",
    erro: "Couldn't start the payment. Please try again.",
  },
};
export const textoCreditosCode = (lang: string) => (lang === "pt" ? TXT.pt : TXT.en);

export function useCreditosCode() {
  const [info, setInfo] = useState<Info | null>(null);
  const ler = useCallback(() => {
    fetch("/api/code/creditos", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((j: Info | null) => j && setInfo(j))
      .catch(() => undefined);
  }, []);
  useEffect(() => {
    ler();
    const f = () => setTimeout(ler, 500);
    window.addEventListener(EVENTO, f);
    window.addEventListener("focus", ler);
    return () => {
      window.removeEventListener(EVENTO, f);
      window.removeEventListener("focus", ler);
    };
  }, [ler]);
  return { info, recarregar: ler };
}

/** Botão do topo do Code: mostra o saldo e abre o painel de compra. */
export function BotaoCreditosCode({ lang }: { lang: string }) {
  const t = textoCreditosCode(lang);
  const { info, recarregar } = useCreditosCode();
  const [aberto, setAberto] = useState(false);
  useEffect(() => {
    const abrir = () => setAberto(true);
    window.addEventListener("aura:abrir-creditos-code", abrir);
    // Volta do cartão (Checkout do Mercado Pago): abre o painel com a confirmação.
    if (["ok", "abrir"].includes(new URLSearchParams(window.location.search).get("creditos") ?? "")) setAberto(true);
    return () => window.removeEventListener("aura:abrir-creditos-code", abrir);
  }, []);
  if (!info?.logado) return null;
  return (
    <>
      <button
        type="button"
        onClick={() => setAberto(true)}
        title={t.titulo}
        className={cn(
          "inline-flex h-8 items-center gap-1.5 rounded-lg border px-2.5 text-[13px] transition-colors",
          info.saldo > 0 ? "border-primary/30 bg-primary/[0.07] text-primary hover:bg-primary/[0.12]" : "border-line text-muted hover:text-text",
        )}
      >
        <Zap size={14} /> {info.saldo > 0 ? t.saldo(info.saldo) : t.botao}
      </button>
      {aberto && <PainelCreditosCode lang={lang} info={info} fechar={() => setAberto(false)} recarregar={recarregar} />}
    </>
  );
}

/** Abre o painel de créditos de qualquer lugar do Code (ex.: no erro de créditos insuficientes). */
export const abrirCreditosCode = () => window.dispatchEvent(new CustomEvent("aura:abrir-creditos-code"));

function PainelCreditosCode({ lang, info, fechar, recarregar }: { lang: string; info: Info; fechar: () => void; recarregar: () => void }) {
  const t = textoCreditosCode(lang);
  const [usar, setUsar] = useState(false);
  const [carregando, setCarregando] = useState<string | null>(null);
  const [pix, setPix] = useState<{ copiaECola: string; qr: string | null; demo: boolean } | null>(null);
  const [erro, setErro] = useState("");
  const [copiado, setCopiado] = useState(false);
  const tentativa = useRef("");
  const voltouOk = typeof window !== "undefined" && new URLSearchParams(window.location.search).get("creditos") === "ok";

  useEffect(() => {
    setUsar(usarCreditosAgora());
    const esc = (e: KeyboardEvent) => e.key === "Escape" && fechar();
    window.addEventListener("keydown", esc);
    return () => window.removeEventListener("keydown", esc);
  }, [fechar]);
  // Enquanto o Pix está na tela, relê o saldo a cada 6 s (o crédito entra quando o Mercado Pago avisa).
  useEffect(() => {
    if (!pix || pix.demo) return;
    const id = setInterval(recarregar, 6_000);
    return () => clearInterval(id);
  }, [pix, recarregar]);

  async function comprar(pacote: string, metodo: "pix" | "cartao") {
    setCarregando(`${pacote}:${metodo}`);
    setErro("");
    try {
      const { data } = await createClient().auth.getUser();
      const email = data.user?.email ?? "";
      const nome = String(data.user?.user_metadata?.full_name ?? data.user?.user_metadata?.name ?? "") || email.split("@")[0];
      tentativa.current ||= crypto.randomUUID();
      const r = await fetch("/api/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ produto: "code", plano: pacote, metodo, nome, email, lang, moeda: moedaDe(lang), tentativa: tentativa.current }),
      });
      const j = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(j?.erro || t.erro);
      tentativa.current = "";
      if (j.modo === "demo") setPix({ copiaECola: j.copiaECola, qr: null, demo: true });
      else if (j.tipo === "pix") setPix({ copiaECola: j.copiaECola, qr: j.qr, demo: false });
      else if (j.url) window.location.href = j.url;
    } catch (e) {
      setErro((e as Error).message || t.erro);
    }
    setCarregando(null);
  }

  return createPortal(
    <div className="fixed inset-0 z-[80] grid place-items-center bg-black/50 p-3 backdrop-blur-sm" onMouseDown={(e) => e.target === e.currentTarget && fechar()}>
      <div role="dialog" aria-modal="true" aria-label={t.titulo} className="max-h-[92vh] w-full max-w-2xl overflow-y-auto rounded-3xl border border-line bg-elevated p-5 shadow-elev sm:p-6">
        <div className="flex items-start gap-3">
          <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-aura-gradient text-white">
            <Zap size={18} />
          </span>
          <div className="min-w-0 flex-1">
            <h2 className="text-lg font-semibold">{t.titulo}</h2>
            <p className="mt-1 text-sm text-muted">{t.sub}</p>
          </div>
          <button type="button" aria-label={t.fechar} onClick={fechar} className="rounded-lg p-1.5 text-muted hover:bg-ink/5 hover:text-text">
            <X size={16} />
          </button>
        </div>

        {voltouOk && (
          <p className="mt-4 flex items-center gap-2 rounded-xl border border-primary/30 bg-primary/[0.07] p-3 text-sm text-primary">
            <CheckCircle2 size={15} /> {t.ok}
          </p>
        )}

        <div className="mt-4 flex items-baseline justify-between rounded-2xl border border-line bg-surface/50 px-4 py-3">
          <span className="text-sm text-muted">{t.seuSaldo}</span>
          <span className="text-xl font-semibold tabular-nums">{t.saldo(info.saldo)}</span>
        </div>

        {!info.banco ? (
          <p className="mt-4 text-sm text-muted">{t.semBanco}</p>
        ) : pix ? (
          <div className="mt-4">
            {pix.demo && <p className="mb-2 text-sm text-amber-700 dark:text-amber-300">{t.demo}</p>}
            {pix.qr && (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={`data:image/png;base64,${pix.qr}`} alt="QR Code Pix" className="mb-3 h-44 w-44 rounded-xl bg-white p-2" />
            )}
            <p className="text-xs text-muted">{t.pixCopiar}</p>
            <div className="mt-1.5 flex gap-2">
              <input readOnly value={pix.copiaECola} className="h-10 min-w-0 flex-1 rounded-xl border border-line bg-bg px-3 text-xs" onFocus={(e) => e.target.select()} />
              <button type="button" onClick={() => navigator.clipboard.writeText(pix.copiaECola).then(() => setCopiado(true))} className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-ink/15 px-3 text-sm hover:bg-ink/[0.06]">
                <Copy size={14} /> {copiado ? "✓" : ""}
              </button>
            </div>
          </div>
        ) : (
          <div className="mt-4 grid gap-3 sm:grid-cols-3">
            {info.pacotes.map((p, i) => (
              <div key={p.id} className={cn("flex flex-col rounded-2xl border p-4", i === 1 ? "border-primary/50 bg-aura-soft" : "border-line bg-surface/40")}>
                <p className="text-2xl font-semibold tabular-nums">{p.creditos}</p>
                <p className="text-xs text-muted">{lang === "pt" ? "créditos" : "credits"}</p>
                <p className="mt-3 text-lg font-medium">{dinheiro(p.centavos, lang)}</p>
                <p className="text-[11px] text-muted">{t.porCredito(mostrar(converter(p.centavos, moedaDe(lang)) / p.creditos, lang, moedaDe(lang) === "JPY" ? 1 : 3))}</p>
                <p className="mt-2 text-xs">{t.sites(Math.floor(p.creditos / SITE_TOP))}</p>
                <div className="mt-3 flex gap-1.5 pt-1">
                  {(temPix(lang) ? (["pix", "cartao"] as const) : (["cartao"] as const)).map((m) => (
                    <button
                      key={m}
                      type="button"
                      disabled={!!carregando}
                      onClick={() => comprar(p.id, m)}
                      className={cn(
                        "inline-flex h-9 flex-1 items-center justify-center gap-1 rounded-xl text-[13px] font-medium transition disabled:opacity-40",
                        m === "pix" ? "bg-aura-gradient text-white hover:brightness-110" : "border border-ink/15 hover:bg-ink/[0.06]",
                      )}
                    >
                      {carregando === `${p.id}:${m}` ? <Loader2 size={14} className="animate-spin" /> : m === "pix" ? <QrCode size={14} /> : <CreditCard size={14} />}
                      {m === "pix" ? t.pix : t.cartao}
                    </button>
                  ))}
                </div>
              </div>
            ))}
          </div>
        )}
        {erro && <p className="mt-3 text-sm text-red-400">{erro}</p>}

        <div className="mt-5">
          <p className="text-sm font-medium">{t.gasto}</p>
          <ul className="mt-2 divide-y divide-line rounded-2xl border border-line text-sm">
            {t.itens.map(([o, q]) => (
              <li key={o} className="flex items-center justify-between gap-3 px-4 py-2">
                <span>{o}</span>
                <span className="shrink-0 tabular-nums text-muted">{q}</span>
              </li>
            ))}
          </ul>
          <p className="mt-2 text-xs text-muted">{t.gastoNota}</p>
        </div>

        {info.banco && (
          <label className="mt-4 flex cursor-pointer items-start gap-3 rounded-2xl border border-line p-3.5">
            <input
              type="checkbox"
              checked={usar}
              onChange={(e) => {
                setUsar(e.target.checked);
                try {
                  localStorage.setItem(CHAVE_USAR, e.target.checked ? "1" : "0");
                } catch {
                  /* sem armazenamento */
                }
              }}
              className="mt-0.5 h-4 w-4 accent-primary"
            />
            <span>
              <span className="block text-sm">{t.usar}</span>
              <span className="block text-xs text-muted">{t.usarDica}</span>
            </span>
          </label>
        )}

        {info.historico.length > 0 && (
          <div className="mt-5">
            <p className="text-sm font-medium">{t.historico}</p>
            <ul className="mt-2 space-y-1 text-sm">
              {info.historico.slice(0, 8).map((m, i) => (
                <li key={i} className="flex justify-between gap-3 text-muted">
                  <span>
                    {t.motivos[m.motivo] ?? m.motivo} · {new Date(m.created_at).toLocaleDateString(lang === "pt" ? "pt-BR" : "en-US", { day: "2-digit", month: "2-digit" })}
                  </span>
                  <span className={cn("tabular-nums", m.delta > 0 ? "text-primary" : "")}>{m.delta > 0 ? `+${m.delta}` : m.delta}</span>
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>
    </div>,
    document.body,
  );
}
