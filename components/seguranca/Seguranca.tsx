"use client";

import { useCallback, useEffect, useState } from "react";
import { Check, Copy, Download, Loader2, LogOut, ShieldCheck, ShieldOff } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { useIdioma } from "@/components/app/Idioma";
import { TEXTO_SEGURANCA } from "@/lib/seguranca-texto";
import CampoCodigo from "./CampoCodigo";
import ConfirmarIdentidade from "./ConfirmarIdentidade";
import { conferirCodigoDoApp } from "./conferir-app";

type Estado = { segundoFator: boolean; codigos: number; acessos: { em: string; ip: string; navegador: string | null }[] };
type Cadastro = { id: string; qr: string; chave: string; uri: string };

const btn = "inline-flex min-h-10 items-center gap-2 rounded-xl border border-ink/15 px-4 py-2 text-sm hover:bg-ink/[0.06] disabled:opacity-50";
const principal = "inline-flex min-h-10 items-center gap-2 rounded-xl bg-aura-gradient px-4 py-2 text-sm font-medium text-white disabled:opacity-50";

/** "Chrome no Windows", a partir do que o navegador informou na entrada. */
function aparelho(ua: string | null, em: string, desconhecido: string): string {
  if (!ua) return desconhecido;
  const nav = /Edg\//.test(ua) ? "Edge" : /OPR\//.test(ua) ? "Opera" : /Firefox\//.test(ua) ? "Firefox" : /Chrome\/|CriOS\//.test(ua) ? "Chrome" : /Safari\//.test(ua) ? "Safari" : null;
  const so = /iPhone/.test(ua) ? "iPhone" : /iPad/.test(ua) ? "iPad" : /Android/.test(ua) ? "Android" : /Windows/.test(ua) ? "Windows" : /Mac OS X/.test(ua) ? "Mac" : /Linux/.test(ua) ? "Linux" : null;
  return nav && so ? `${nav} ${em} ${so}` : (nav ?? so ?? desconhecido);
}

/** Seção Segurança das Configurações: verificação em duas etapas, códigos de recuperação, últimas entradas e sair dos outros aparelhos. */
export default function Seguranca({ email, ligadaInicial }: { email: string; ligadaInicial: boolean }) {
  const idioma = useIdioma();
  const t = TEXTO_SEGURANCA[idioma];
  const [estado, setEstado] = useState<Estado>({ segundoFator: ligadaInicial, codigos: 0, acessos: [] });
  const [lido, setLido] = useState(false);
  const [cadastro, setCadastro] = useState<Cadastro | null>(null);
  const [codigo, setCodigo] = useState("");
  const [codigos, setCodigos] = useState<string[] | null>(null);
  const [copiado, setCopiado] = useState(false);
  const [ocupado, setOcupado] = useState<"ligar" | "ativar" | "desligar" | "codigos" | "sair" | null>(null);
  const [erro, setErro] = useState<string | null>(null);
  const [aviso, setAviso] = useState<string | null>(null);
  const [confirmar, setConfirmar] = useState<(() => void) | null>(null);
  const fecharConfirmar = useCallback(() => setConfirmar(null), []);

  const ler = useCallback(async () => {
    try {
      const r = await fetch("/api/seguranca/acessos", { cache: "no-store" });
      if (r.ok) {
        setEstado((await r.json()) as Estado);
        setLido(true);
      }
    } catch {
      /* a lista é só informativa: fica como estava */
    }
  }, []);
  useEffect(() => void ler(), [ler]);

  async function comecar() {
    setErro(null);
    setAviso(null);
    setOcupado("ligar");
    try {
      const mfa = createClient().auth.mfa;
      // Tentativas abandonadas antes de confirmar ficam pendentes no servidor de login: limpa antes de começar outra.
      const { data: lista } = await mfa.listFactors();
      for (const f of lista?.all ?? []) if (f.status === "unverified") await mfa.unenroll({ factorId: f.id });
      const { data, error } = await mfa.enroll({ factorType: "totp", issuer: "Aura", friendlyName: `Aura ${new Date().toISOString().slice(0, 16)}` });
      if (error) throw error;
      setCodigo("");
      setCadastro({ id: data.id, qr: data.totp.qr_code, chave: data.totp.secret, uri: data.totp.uri });
    } catch (err) {
      console.error("[aura] mfa enroll failed", err);
      setErro(t.erros.indisponivel);
    }
    setOcupado(null);
  }

  async function ativar(v: string) {
    if (!cadastro || ocupado) return;
    setOcupado("ativar");
    setErro(null);
    const motivo = await conferirCodigoDoApp(v, cadastro.id);
    if (motivo) {
      setErro(t.erros[motivo] ?? t.erros.rede);
      setCodigo("");
      setOcupado(null);
      return;
    }
    setCadastro(null);
    setEstado((e) => ({ ...e, segundoFator: true }));
    await gerarCodigos();
  }

  async function gerarCodigos() {
    setErro(null);
    setOcupado("codigos");
    try {
      const r = await fetch("/api/seguranca/codigos", { method: "POST" });
      const j = (await r.json().catch(() => ({}))) as { codigos?: string[]; codigo?: string; erro?: string };
      if (j.codigo === "confirmar_identidade") setConfirmar(() => () => void gerarCodigos());
      else if (!r.ok || !j.codigos) setErro(t.erros[j.erro ?? ""] ?? t.erros.indisponivel);
      else {
        setCodigos(j.codigos);
        setCopiado(false);
      }
    } catch {
      setErro(t.erros.rede);
    }
    setOcupado(null);
    void ler();
  }

  async function desligar() {
    setErro(null);
    setOcupado("desligar");
    try {
      const supabase = createClient();
      const { data, error } = await supabase.auth.mfa.listFactors();
      if (error) throw error;
      for (const f of data.all) {
        const r = await supabase.auth.mfa.unenroll({ factorId: f.id });
        if (r.error) throw r.error;
      }
      await supabase.auth.refreshSession();
      setCodigos(null);
      setEstado((e) => ({ ...e, segundoFator: false, codigos: 0 }));
    } catch (err) {
      console.error("[aura] mfa unenroll failed", err);
      setErro(t.erros.indisponivel);
    }
    setOcupado(null);
  }

  async function sairDosOutros() {
    setErro(null);
    setAviso(null);
    setOcupado("sair");
    const { error } = await createClient().auth.signOut({ scope: "others" }).catch(() => ({ error: true }));
    if (error) setErro(t.erros.rede);
    else setAviso(t.seg.saiuOutros);
    setOcupado(null);
  }

  async function copiar() {
    try {
      await navigator.clipboard.writeText((codigos ?? []).join("\n"));
      setCopiado(true);
    } catch {
      /* sem permissão: os códigos continuam na tela e há o botão de baixar */
    }
  }
  function baixar() {
    const url = URL.createObjectURL(new Blob([`${t.seg.arquivo}\n${email}\n\n${(codigos ?? []).join("\n")}\n`], { type: "text/plain;charset=utf-8" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = "aura-codigos-de-recuperacao.txt";
    a.click();
    URL.revokeObjectURL(url);
  }

  const ligada = estado.segundoFator;
  const data = new Intl.DateTimeFormat(idioma === "en" ? "en-US" : "pt-BR", { dateStyle: "medium", timeStyle: "short" });

  return (
    <section id="seguranca" className="mt-4 scroll-mt-6 rounded-3xl border border-line bg-surface/40 p-5">
      <h2 className="text-sm font-medium text-muted">{t.seg.titulo}</h2>

      <div className="mt-3 flex flex-wrap items-center gap-2">
        {ligada ? <ShieldCheck size={18} className="text-primary" aria-hidden="true" /> : <ShieldOff size={18} className="text-muted" aria-hidden="true" />}
        <h3 className="font-medium">{t.seg.duas}</h3>
        <span className={`rounded-full px-2 py-0.5 text-xs ${ligada ? "bg-primary/15 text-primary" : "bg-ink/[0.06] text-muted"}`}>{ligada ? t.seg.ligada : t.seg.desligada}</span>
      </div>
      <p className="mt-2 text-sm text-muted">{ligada ? t.seg.explicaLigada : t.seg.explica}</p>

      {codigos ? (
        <div className="mt-4 rounded-2xl border border-line bg-bg p-4">
          <h4 className="font-medium">{t.seg.codigosTitulo}</h4>
          <p className="mt-1 text-sm text-muted">{t.seg.codigosTexto}</p>
          <ul className="mt-3 grid gap-x-6 gap-y-1 font-mono text-sm sm:grid-cols-2">
            {codigos.map((c) => <li key={c}>{c}</li>)}
          </ul>
          <div className="mt-4 flex flex-wrap gap-2">
            <button onClick={() => void copiar()} className={btn}>{copiado ? <Check size={15} /> : <Copy size={15} />} {copiado ? t.seg.copiado : t.seg.copiar}</button>
            <button onClick={baixar} className={btn}><Download size={15} /> {t.seg.baixar}</button>
            <button onClick={() => setCodigos(null)} className={principal}>{t.seg.guardei}</button>
          </div>
        </div>
      ) : cadastro ? (
        <form className="mt-4 rounded-2xl border border-line bg-bg p-4" onSubmit={(e) => { e.preventDefault(); if (codigo.length === 6) void ativar(codigo); }}>
          <p className="text-sm">{t.seg.passo1}</p>
          <div className="mt-3 flex flex-col gap-4 sm:flex-row sm:items-center">
            {/* eslint-disable-next-line @next/next/no-img-element -- imagem embutida (data:), gerada na hora pelo servidor de login */}
            <img src={cadastro.qr} alt={t.seg.qrAlt} width={168} height={168} className="h-[168px] w-[168px] shrink-0 rounded-xl bg-white p-2" />
            <div className="min-w-0 text-sm text-muted">
              <p>{t.seg.semCamera}</p>
              <p className="mt-1 select-all break-all font-mono text-text">{cadastro.chave.replace(/(.{4})/g, "$1 ").trim()}</p>
              <a href={cadastro.uri} className="mt-2 inline-block underline underline-offset-2 hover:text-text sm:hidden">{t.seg.abrirApp}</a>
            </div>
          </div>
          <p className="mb-2 mt-4 text-sm">{t.seg.passo2}</p>
          <div className="max-w-xs">
            <CampoCodigo rotulo={t.verificar.campo} valor={codigo} mudar={setCodigo} completar={(v) => void ativar(v)} ocupado={ocupado === "ativar"} erro={erro} />
          </div>
          <div className="mt-4 flex flex-wrap gap-2">
            <button type="submit" disabled={codigo.length < 6 || ocupado !== null} className={principal}>{ocupado === "ativar" && <Loader2 size={15} className="animate-spin" />} {t.seg.ativar}</button>
            <button type="button" onClick={() => { setCadastro(null); setErro(null); }} className={btn}>{t.seg.cancelar}</button>
          </div>
        </form>
      ) : (
        <div className="mt-4 flex flex-wrap items-center gap-2">
          {ligada ? (
            <>
              <button onClick={() => void gerarCodigos()} disabled={ocupado !== null} className={btn}>{ocupado === "codigos" && <Loader2 size={15} className="animate-spin" />} {t.seg.novos}</button>
              <button onClick={() => setConfirmar(() => () => void desligar())} disabled={ocupado !== null} className={btn}>{ocupado === "desligar" && <Loader2 size={15} className="animate-spin" />} {t.seg.desligar}</button>
              {lido && <p className="w-full text-sm text-muted">{t.seg.restam(estado.codigos)}</p>}
            </>
          ) : (
            <button onClick={() => void comecar()} disabled={ocupado !== null} className={principal}>{ocupado === "ligar" && <Loader2 size={15} className="animate-spin" />} {t.seg.ligar}</button>
          )}
        </div>
      )}

      <h3 className="mt-6 font-medium">{t.seg.aparelhos}</h3>
      {estado.acessos.length ? (
        <ul className="mt-2 divide-y divide-line text-sm">
          {estado.acessos.map((a, i) => (
            <li key={i} className="flex flex-wrap justify-between gap-x-4 py-2">
              <span>{aparelho(a.navegador, t.seg.em, t.seg.desconhecido)}</span>
              <span className="text-muted">{data.format(new Date(a.em))} · {a.ip}</span>
            </li>
          ))}
        </ul>
      ) : (
        <p className="mt-2 text-sm text-muted">{t.seg.semEntradas}</p>
      )}
      <button onClick={() => void sairDosOutros()} disabled={ocupado !== null} className={`${btn} mt-3`}>
        {ocupado === "sair" ? <Loader2 size={15} className="animate-spin" /> : <LogOut size={15} />} {t.seg.sairOutros}
      </button>
      <p role="status" className="mt-2 text-sm text-muted empty:hidden">{aviso}</p>
      {erro && !cadastro && <p role="alert" className="mt-2 text-sm text-red-700 dark:text-red-300">{erro}</p>}

      {confirmar && (
        <ConfirmarIdentidade
          porApp={ligada}
          email={email}
          fechar={fecharConfirmar}
          pronto={() => {
            const seguir = confirmar;
            setConfirmar(null);
            seguir();
          }}
        />
      )}
    </section>
  );
}
