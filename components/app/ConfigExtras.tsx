"use client";

import { dinheiro, moedaDe, temPix } from "@/lib/moedas";
import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { CheckCircle2, Copy, CreditCard, Loader2, MessageCircle, QrCode, Users } from "lucide-react";
import { useT, useIdioma } from "./Idioma";
import { usePlano } from "./Plano";
import { PACOTE, reais } from "@/lib/precos";
import { OpcaoEconomia, textoEconomia } from "./Economia";
import { BotaoCreditosCode, textoCreditosCode } from "./code/CreditosCode";

const caixa = "mt-4 rounded-3xl border border-line bg-surface/40 p-5";
const botao = "inline-flex h-10 items-center justify-center gap-2 rounded-xl px-4 text-sm font-medium transition-colors disabled:opacity-40";

/** Plano e uso do mês, pacote extra, WhatsApp e equipe (tela de Configurações). */
export default function ConfigExtras({ nome, email }: { nome: string; email: string }) {
  const t = useT().novo;
  const lang = useIdioma();
  const { uso } = usePlano();
  const params = useSearchParams();

  return (
    <>
      {uso && (
        <section className={caixa}>
          <h2 className="text-sm font-medium text-muted">{t.config.plano}</h2>
          <p className="mt-2 text-lg font-medium">{t.planos[uso.plano] ?? uso.plano}</p>
          <Medidor rotulo={t.config.usoHoje} pct={Math.round((uso.hoje.usadas / Math.max(1, uso.hoje.limite)) * 100)} texto={`${uso.hoje.usadas} / ${uso.hoje.limite}`} />
          {uso.plano !== "free" && <Medidor rotulo={t.config.usoMes} pct={uso.mesPct} texto={`${uso.mesPct}%`} />}
          {(uso.plano === "pro" || uso.plano === "business") && <Medidor rotulo={textoEconomia(lang).cotaTop(uso.premiumPct ?? 0).split(":")[0]} pct={uso.premiumPct ?? 0} texto={`${uso.premiumPct ?? 0}%`} />}
          {uso.logado && (
            <div className="mt-3 rounded-2xl border border-line">
              <OpcaoEconomia />
            </div>
          )}
          {uso.premiumEsgotado && <p className="mt-3 text-sm text-amber-700 dark:text-amber-300">{t.barra.premiumEsgotado}</p>}
          {uso.plano === "free" && (
            <Link href="/app/upgrade" className={`${botao} mt-4 bg-aura-gradient text-white hover:brightness-110`}>
              {t.barra.assinar}
            </Link>
          )}
          {uso.plano === "business" && (
            <Link href="/app/equipe" className={`${botao} ml-0 mt-4 border border-ink/15 hover:bg-ink/[0.06]`}>
              <Users size={15} /> {t.config.equipeLink}
            </Link>
          )}
        </section>
      )}

      <Pacote nome={nome} email={email} lang={lang} ok={params.get("pacote") === "ok"} />
      {uso?.logado && (
        <section className={caixa}>
          <h2 className="text-sm font-medium text-muted">{textoCreditosCode(lang).titulo}</h2>
          <p className="mt-2 text-sm">{textoCreditosCode(lang).sub}</p>
          <div className="mt-3">
            <BotaoCreditosCode lang={lang} />
          </div>
        </section>
      )}
      <Whatsapp />
    </>
  );
}

function Medidor({ rotulo, pct, texto }: { rotulo: string; pct: number; texto: string }) {
  const p = Math.min(100, Math.max(0, pct));
  return (
    <div className="mt-3">
      <div className="flex justify-between text-xs text-muted">
        <span>{rotulo}</span>
        <span className="tabular-nums">{texto}</span>
      </div>
      <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-ink/[0.07]" role="progressbar" aria-valuenow={p} aria-valuemin={0} aria-valuemax={100} aria-label={rotulo}>
        <div className={`h-full rounded-full ${p >= 80 ? "bg-amber-400" : "bg-aura-gradient"}`} style={{ width: `${p}%` }} />
      </div>
    </div>
  );
}

function Pacote({ nome, email, lang, ok }: { nome: string; email: string; lang: "pt" | "en"; ok: boolean }) {
  const t = useT().novo.config;
  const { uso } = usePlano();
  const [estado, setEstado] = useState<"idle" | "carregando" | "pix" | "demo" | "erro">("idle");
  /** Número desta tentativa de compra: repetir o mesmo pedido (clique duplo, conexão que caiu) não cria outra cobrança. */
  const tentativa = useRef("");
  const [pix, setPix] = useState<{ copiaECola: string; qr: string | null } | null>(null);
  const [erro, setErro] = useState("");
  const [copiado, setCopiado] = useState(false);
  const assinante = uso?.plano === "pro" || uso?.plano === "business";

  async function comprar(metodo: "pix" | "cartao") {
    setEstado("carregando");
    setErro("");
    try {
      tentativa.current ||= crypto.randomUUID();
      const r = await fetch("/api/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ produto: "pacote", metodo, nome: nome || email.split("@")[0], email, lang, moeda: moedaDe(lang), tentativa: tentativa.current }),
      });
      const j = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(j?.erro ?? "");
      tentativa.current = ""; // cobrança criada: a próxima compra é outra
      if (j.modo === "demo") {
        setPix({ copiaECola: j.copiaECola, qr: null });
        setEstado("demo");
      } else if (j.tipo === "pix") {
        setPix({ copiaECola: j.copiaECola, qr: j.qr });
        setEstado("pix");
      } else if (j.url) window.location.href = j.url;
    } catch (e) {
      setErro((e as Error).message);
      setEstado("erro");
    }
  }

  return (
    <section id="pacote" className={`${caixa} scroll-mt-6`}>
      <h2 className="text-sm font-medium text-muted">{t.pacoteTitulo}</h2>
      <p className="mt-2 text-sm">{t.pacoteTexto(PACOTE.mensagensTop, PACOTE.mensagensRapidas, dinheiro(PACOTE.centavos, lang))}</p>
      {ok && (
        <p className="mt-3 flex items-center gap-2 text-sm text-primary">
          <CheckCircle2 size={15} /> {t.pacoteOk}
        </p>
      )}
      {!assinante ? (
        <p className="mt-3 text-sm text-muted">{t.pacoteSoAssinante}</p>
      ) : pix ? (
        <div className="mt-4">
          {estado === "demo" && <p className="mb-2 text-sm text-amber-700 dark:text-amber-300">{t.demo}</p>}
          {pix.qr && (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={`data:image/png;base64,${pix.qr}`} alt="QR Code Pix" className="mb-3 h-44 w-44 rounded-xl bg-white p-2" />
          )}
          <p className="text-xs text-muted">{t.pixCopiar}</p>
          <div className="mt-1.5 flex gap-2">
            <input readOnly value={pix.copiaECola} className="h-10 min-w-0 flex-1 rounded-xl border border-line bg-bg px-3 text-xs" onFocus={(e) => e.target.select()} />
            <button
              type="button"
              onClick={() => navigator.clipboard.writeText(pix.copiaECola).then(() => setCopiado(true))}
              className={`${botao} border border-ink/15 hover:bg-ink/[0.06]`}
            >
              <Copy size={14} /> {copiado ? "✓" : ""}
            </button>
          </div>
        </div>
      ) : (
        <div className="mt-4 flex flex-wrap gap-2">
          {temPix(lang) && (
            <button type="button" disabled={estado === "carregando"} onClick={() => comprar("pix")} className={`${botao} bg-aura-gradient text-white hover:brightness-110`}>
              {estado === "carregando" ? <Loader2 size={15} className="animate-spin" /> : <QrCode size={15} />} {t.comprarPix}
            </button>
          )}
          <button type="button" disabled={estado === "carregando"} onClick={() => comprar("cartao")} className={`${botao} border border-ink/15 hover:bg-ink/[0.06]`}>
            <CreditCard size={15} /> {t.comprarCartao}
          </button>
        </div>
      )}
      {estado === "erro" && erro && <p className="mt-3 text-sm text-red-300">{erro}</p>}
    </section>
  );
}

function Whatsapp() {
  const t = useT().novo.config;
  const [info, setInfo] = useState<{ disponivel: boolean; ligado?: boolean; final?: string | null } | null>(null);
  const [cod, setCod] = useState<{ codigo: string; link: string } | null>(null);
  const [carregando, setCarregando] = useState(false);

  const ler = () =>
    fetch("/api/whatsapp/vincular", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : { disponivel: false }))
      .then(setInfo)
      .catch(() => setInfo({ disponivel: false }));
  useEffect(() => {
    ler();
  }, []);
  // Enquanto o código está na tela, confere a cada 5 s se a pessoa já mandou a mensagem.
  useEffect(() => {
    if (!cod || info?.ligado) return;
    const id = setInterval(ler, 5_000);
    return () => clearInterval(id);
  }, [cod, info?.ligado]);

  async function gerar() {
    setCarregando(true);
    const r = await fetch("/api/whatsapp/vincular", { method: "POST" }).catch(() => null);
    const j = r?.ok ? await r.json() : null;
    if (j?.codigo) setCod(j);
    setCarregando(false);
  }
  async function desligar() {
    await fetch("/api/whatsapp/vincular", { method: "DELETE" }).catch(() => null);
    setCod(null);
    ler();
  }

  return (
    <section className={caixa}>
      <h2 className="flex items-center gap-2 text-sm font-medium text-muted">
        <MessageCircle size={15} className="text-primary" /> {t.whatsTitulo}
      </h2>
      <p className="mt-2 text-sm">{t.whatsTexto}</p>
      {!info ? null : !info.disponivel ? (
        <p className="mt-3 text-sm text-muted">{t.whatsIndisponivel}</p>
      ) : info.ligado ? (
        <div className="mt-3 flex flex-wrap items-center gap-3">
          <p className="flex items-center gap-2 text-sm text-primary">
            <CheckCircle2 size={15} /> {t.whatsLigado(info.final ?? "")}
          </p>
          <button type="button" onClick={desligar} className="text-sm text-muted underline underline-offset-2 hover:text-text">
            {t.whatsDesligar}
          </button>
        </div>
      ) : cod ? (
        <div className="mt-3">
          <p className="text-sm">{t.whatsCodigo(cod.codigo)}</p>
          <a href={cod.link} target="_blank" rel="noopener noreferrer" className={`${botao} mt-3 bg-[#25D366] text-[#05331a] hover:brightness-105`}>
            <MessageCircle size={15} /> {t.whatsAbrir}
          </a>
        </div>
      ) : (
        <button type="button" disabled={carregando} onClick={gerar} className={`${botao} mt-3 bg-aura-gradient text-white hover:brightness-110`}>
          {carregando ? <Loader2 size={15} className="animate-spin" /> : <MessageCircle size={15} />} {t.whatsLigar}
        </button>
      )}
    </section>
  );
}
