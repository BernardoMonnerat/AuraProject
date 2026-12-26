"use client";

import { converter, moedaDe, mostrar, temPix } from "@/lib/moedas";
import { useTr } from "@/components/site/Frases";
import { useEffect, useRef, useState } from "react";
import { Check, Copy as CopyIcon, CreditCard, Loader2, Lock, QrCode, X } from "lucide-react";
import Button from "@/components/ui/Button";
import AuraMark from "@/components/brand/AuraMark";
import { reais } from "@/lib/precos";
import { COMBO_STUDIO, PACOTE_STUDIO, planoStudio, precoStudioNaMoeda, type CicloStudio, type PlanoStudioId } from "@/lib/studio";
import { STUDIO_TEXTO } from "@/lib/studio-texto";
import type { LangBase as Lang } from "@/lib/idiomas";

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

/** Compra de um plano do Studio ou do pacote avulso. O valor é sempre o do servidor (lib/studio.ts). */
export type ProdutoStudio = PlanoStudioId | "studio-pacote" | "combo";

export default function CompraStudio({ produto, ciclo = "mensal", lang, onClose, voltar = "/app/studio" }: { produto: ProdutoStudio; ciclo?: CicloStudio; lang: Lang; onClose: () => void; voltar?: string }) {
  const trd = useTr();
  const t = lang === "pt" ? STUDIO_TEXTO.pt.compra : trd(STUDIO_TEXTO.en.compra);
  const combo = produto === "combo";
  const plano = produto === "studio-pacote" ? null : planoStudio(combo ? COMBO_STUDIO.studio : produto)!;
  const anual = !combo && !!plano && ciclo === "anual";
  const nomeProduto = combo ? COMBO_STUDIO.nome : plano ? `${plano.nome}${anual ? (lang === "en" ? trd(" (yearly)") : " (anual)") : ""}` : PACOTE_STUDIO.nome;
  const creditos = plano ? plano.creditos : PACOTE_STUDIO.creditos;
  const moeda = moedaDe(lang);
  const valor = combo ? converter(COMBO_STUDIO.centavos, moeda) : plano ? precoStudioNaMoeda(plano, anual ? "anual" : "mensal", moeda) : converter(PACOTE_STUDIO.centavos, moeda);
  // Recarga rápida: nome e e-mail da última compra ficam salvos neste navegador.
  const salvo = (() => {
    try {
      return JSON.parse(localStorage.getItem("aura_compra") ?? "{}") as { nome?: string; email?: string };
    } catch {
      return {};
    }
  })();
  const [nome, setNome] = useState(salvo.nome ?? "");
  const [email, setEmail] = useState(salvo.email ?? "");
  const [metodo, setMetodo] = useState<"pix" | "cartao">(temPix(lang) ? "pix" : "cartao");
  const [erro, setErro] = useState<string | null>(null);
  const [carregando, setCarregando] = useState(false);
  const [demo, setDemo] = useState(false);
  const [login, setLogin] = useState(false);
  const [pix, setPix] = useState<{ id: string; qr: string | null; codigo: string } | null>(null);
  const [pago, setPago] = useState(false);
  const [copiado, setCopiado] = useState(false);
  const caixa = useRef<HTMLDivElement>(null);
  /** Número desta tentativa de compra: repetir o mesmo pedido (clique duplo, conexão que caiu) não cria outra cobrança. */
  const tentativa = useRef("");

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    document.addEventListener("keydown", onKey);
    const o = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    caixa.current?.focus();
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = o;
    };
  }, [onClose]);

  // Pix real: confere a cada 4 s se o pagamento foi aprovado.
  useEffect(() => {
    if (!pix || demo) return;
    const id = setInterval(async () => {
      try {
        const j = await (await fetch(`/api/checkout/status?id=${encodeURIComponent(pix.id)}`, { cache: "no-store" })).json();
        if (j.status === "approved") {
          clearInterval(id);
          setPago(true);
          window.dispatchEvent(new CustomEvent("aura:studio"));
        }
      } catch {
        /* tenta de novo */
      }
    }, 4000);
    return () => clearInterval(id);
  }, [pix, demo]);

  async function pagar() {
    if (!nome.trim() || !EMAIL.test(email.trim())) return setErro(t.erroDados);
    setErro(null);
    setCarregando(true);
    try {
      localStorage.setItem("aura_compra", JSON.stringify({ nome: nome.trim(), email: email.trim() }));
    } catch {
      /* navegador sem armazenamento: segue sem salvar */
    }
    try {
      tentativa.current ||= crypto.randomUUID();
      const r = await fetch("/api/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ produto: "studio", plano: produto, ciclo: anual ? "anual" : "mensal", metodo, nome: nome.trim(), email: email.trim(), lang, moeda, tentativa: tentativa.current }),
      });
      const j = await r.json().catch(() => ({}));
      if (r.status === 401 && j.precisaLogin) return setLogin(true);
      // 409: já tem outro plano valendo; o servidor explica o que fazer.
      if (r.status === 409 && typeof j.erro === "string") return setErro(j.erro);
      if (!r.ok) throw new Error();
      tentativa.current = ""; // cobrança criada: a próxima compra é outra
      if (j.modo === "demo") {
        setDemo(true);
        setPix({ id: "demo", qr: null, codigo: j.copiaECola });
        return;
      }
      if (j.tipo === "pix") setPix({ id: j.id, qr: j.qr, codigo: j.copiaECola });
      else if (j.tipo === "cartao" && typeof j.url === "string" && j.url.startsWith("https://")) window.location.href = j.url;
    } catch {
      setErro(t.erro);
    } finally {
      setCarregando(false);
    }
  }

  const campo = "h-11 w-full rounded-xl border border-line bg-bg px-3.5 text-sm text-text outline-none transition-colors placeholder:text-muted/90 focus:border-primary";

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center sm:items-center" role="dialog" aria-modal="true" aria-labelledby="compra-studio-titulo">
      <button type="button" aria-label={t.fechar} onClick={onClose} className="fade-in absolute inset-0 bg-[#04120e]/70 backdrop-blur-sm" />
      <div ref={caixa} tabIndex={-1} className="fade-up relative max-h-[92dvh] w-full max-w-md overflow-y-auto rounded-t-3xl border border-line bg-surface p-6 shadow-elev outline-none sm:rounded-3xl">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <AuraMark size={20} />
            <h2 id="compra-studio-titulo" className="font-semibold">{t.titulo}</h2>
          </div>
          <button type="button" onClick={onClose} aria-label={t.fechar} className="rounded-lg p-1.5 text-muted hover:bg-ink/5 hover:text-text">
            <X size={18} />
          </button>
        </div>

        <div className="mt-5 rounded-2xl border border-line bg-bg/60 p-4 text-sm">
          <div className="flex items-center justify-between">
            <span className="text-muted">{t.produto}</span>
            <span className="font-medium">{nomeProduto} · {creditos} {lang === "en" ? trd("credits") : "créditos"}</span>
          </div>
          <div className="mt-2 flex items-center justify-between">
            <span className="text-muted">{t.total}</span>
            <span className="text-right">
              <span className="text-lg font-semibold">{mostrar(valor, lang)}</span>
              <span className="block text-xs text-muted">{anual ? (lang === "en" ? trd("one-time, 12 months") : "pagamento único, 12 meses") : plano ? t.mensal : t.unico}</span>
            </span>
          </div>
        </div>

        {pago ? (
          <div className="mt-6 text-center">
            <Check className="mx-auto text-emerald-500" size={36} />
            <p className="mt-2 font-medium">{lang === "en" ? trd("Payment approved. Your credits are in.") : "Pagamento aprovado. Seus créditos já entraram."}</p>
            <Button className="mt-4 w-full" onClick={onClose}>{t.fechar}</Button>
          </div>
        ) : login ? (
          <div className="mt-6 text-center">
            <p className="text-sm text-muted">{t.precisaLogin}</p>
            <Button className="mt-4 w-full" href={`/login?next=${encodeURIComponent(voltar)}`}>{t.entrar}</Button>
          </div>
        ) : pix ? (
          <div className="mt-6">
            {demo && <p className="mb-3 rounded-lg bg-amber-500/10 px-3 py-2 text-xs text-amber-600 dark:text-amber-300">{t.demo}</p>}
            <p className="font-medium">{t.pixTitulo}</p>
            <p className="mt-1 text-sm text-muted">{t.pixTexto}</p>
            {pix.qr ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={`data:image/png;base64,${pix.qr}`} alt="QR code Pix" className="mx-auto mt-4 h-44 w-44 rounded-xl bg-white p-2" />
            ) : (
              <QrCode size={120} className="mx-auto mt-4 text-muted/40" aria-hidden="true" />
            )}
            <div className="mt-4 flex gap-2">
              <input readOnly value={pix.codigo} className={`${campo} font-mono text-xs`} aria-label="Pix copia e cola" />
              <Button
                variant="secondary"
                onClick={async () => {
                  try {
                    await navigator.clipboard.writeText(pix.codigo);
                    setCopiado(true);
                    setTimeout(() => setCopiado(false), 2500);
                  } catch {
                    /* o código continua visível */
                  }
                }}
              >
                {copiado ? <Check size={15} /> : <CopyIcon size={15} />}
                <span className="sr-only sm:not-sr-only">{copiado ? t.copiado : t.copiar}</span>
              </Button>
            </div>
          </div>
        ) : (
          <div className="mt-6 space-y-3">
            <label className="block text-sm">
              <span className="mb-1.5 block text-muted">{t.nome}</span>
              <input value={nome} onChange={(e) => setNome(e.target.value)} autoComplete="name" className={campo} />
            </label>
            <label className="block text-sm">
              <span className="mb-1.5 block text-muted">{t.email}</span>
              <input value={email} onChange={(e) => setEmail(e.target.value)} type="email" autoComplete="email" className={campo} />
            </label>
            <div className={`grid gap-2 pt-1 ${temPix(lang) ? "grid-cols-2" : "grid-cols-1"}`} role="radiogroup">
              {(temPix(lang) ? (["pix", "cartao"] as const) : (["cartao"] as const)).map((m) => (
                <button
                  key={m}
                  type="button"
                  role="radio"
                  aria-checked={metodo === m}
                  onClick={() => setMetodo(m)}
                  className={`flex h-11 items-center justify-center gap-2 rounded-xl border text-sm transition-colors ${metodo === m ? "border-primary bg-primary/10 text-text" : "border-line text-muted hover:text-text"}`}
                >
                  {m === "pix" ? <QrCode size={15} /> : <CreditCard size={15} />}
                  {m === "pix" ? t.pix : t.cartao}
                </button>
              ))}
            </div>
            {erro && <p className="text-sm text-red-500" role="alert">{erro}</p>}
            <Button className="w-full" onClick={pagar} disabled={carregando}>
              {carregando && <Loader2 size={16} className="animate-spin" />}
              {t.pagar}
            </Button>
            <p className="flex items-start gap-1.5 text-xs text-muted">
              <Lock size={12} className="mt-0.5 shrink-0" />
              {t.seguro}
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
