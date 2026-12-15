"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Loader2 } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { useIdioma } from "@/components/app/Idioma";
import { TEXTO_SEGURANCA } from "@/lib/seguranca-texto";
import { tipoFalhaAuth } from "@/lib/auth";
import CampoCodigo from "./CampoCodigo";
import { conferirCodigoDoApp, conferirCodigoDoEmail } from "./conferir-app";

/** "Confirme que é você" antes de uma ação sensível: código do aplicativo, se a verificação está ligada; senão, código por e-mail. */
export default function ConfirmarIdentidade({ porApp, email, pronto, fechar }: { porApp: boolean; email: string; pronto: () => void; fechar: () => void }) {
  const t = TEXTO_SEGURANCA[useIdioma()];
  const [codigo, setCodigo] = useState("");
  const [erro, setErro] = useState<string | null>(null);
  const [ocupado, setOcupado] = useState(false);
  const [enviado, setEnviado] = useState(porApp);
  const caixa = useRef<HTMLDivElement>(null);
  const pediu = useRef(false);

  const enviar = useCallback(async () => {
    setErro(null);
    setEnviado(false);
    const { error } = await createClient()
      .auth.signInWithOtp({ email, options: { shouldCreateUser: false, emailRedirectTo: `${window.location.origin}/auth/callback` } })
      .catch(() => ({ error: { message: "network" } }));
    if (error) setErro(t.erros[tipoFalhaAuth(error.message) === "muitas" ? "muitas" : "rede"]);
    setEnviado(true);
  }, [email, t]);

  useEffect(() => {
    if (porApp || pediu.current) return;
    pediu.current = true; // um e-mail só, mesmo com o efeito rodando duas vezes
    void enviar();
  }, [porApp, enviar]);

  useEffect(() => {
    const antes = document.activeElement as HTMLElement | null;
    const tecla = (e: KeyboardEvent) => {
      if (e.key === "Escape") return fechar();
      if (e.key !== "Tab") return;
      const itens = caixa.current?.querySelectorAll<HTMLElement>("button:not(:disabled), input:not(:disabled)");
      if (!itens?.length) return;
      const alvo = e.shiftKey ? itens[0] : itens[itens.length - 1];
      if (document.activeElement === alvo) {
        e.preventDefault();
        (e.shiftKey ? itens[itens.length - 1] : itens[0]).focus();
      }
    };
    document.addEventListener("keydown", tecla);
    return () => {
      document.removeEventListener("keydown", tecla);
      antes?.focus?.();
    };
  }, [fechar]);

  async function confirmar(v: string) {
    if (ocupado) return;
    setOcupado(true);
    setErro(null);
    const motivo = porApp ? await conferirCodigoDoApp(v) : (await conferirCodigoDoEmail(email, v, "/app/settings")).erro;
    if (!motivo) return pronto();
    setErro(t.erros[motivo] ?? t.erros.rede);
    setCodigo("");
    setOcupado(false);
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center px-5" role="dialog" aria-modal="true" aria-labelledby="confirmar-identidade">
      <button type="button" tabIndex={-1} aria-label={t.confirmar.cancelar} onClick={fechar} className="absolute inset-0 bg-[#020617]/60" />
      <div ref={caixa} className="relative w-full max-w-sm rounded-3xl border border-line bg-surface p-6 shadow-elev">
        <h2 id="confirmar-identidade" className="text-lg font-semibold tracking-tightest">{t.confirmar.titulo}</h2>
        <p className="mb-4 mt-2 text-sm text-muted" aria-live="polite">{porApp ? t.confirmar.app : enviado ? t.confirmar.email(email) : t.confirmar.enviando}</p>
        <form onSubmit={(e) => { e.preventDefault(); if (codigo.length >= 6) void confirmar(codigo); }}>
          <CampoCodigo rotulo={porApp ? t.verificar.campo : t.login.campo} valor={codigo} mudar={setCodigo} completar={(v) => void confirmar(v)} ocupado={ocupado || !enviado} erro={erro} max={porApp ? 6 : 10} />
          <div className="mt-4 flex flex-wrap items-center gap-2">
            <button type="submit" disabled={ocupado || codigo.length < 6} className="inline-flex h-11 flex-1 items-center justify-center gap-2 rounded-xl bg-aura-gradient px-4 text-sm font-medium text-white disabled:opacity-50">
              {ocupado && <Loader2 size={15} className="animate-spin" aria-hidden="true" />} {t.confirmar.botao}
            </button>
            <button type="button" onClick={fechar} className="inline-flex h-11 items-center rounded-xl border border-ink/15 px-4 text-sm hover:bg-ink/[0.06]">{t.confirmar.cancelar}</button>
          </div>
          {!porApp && enviado && <button type="button" onClick={() => void enviar()} className="mt-3 text-sm text-muted underline underline-offset-2 hover:text-text">{t.confirmar.reenviar}</button>}
        </form>
      </div>
    </div>
  );
}
