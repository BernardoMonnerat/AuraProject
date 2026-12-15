"use client";

import { useState } from "react";
import { Loader2 } from "lucide-react";
import Button from "@/components/ui/Button";
import { useIdioma } from "@/components/app/Idioma";
import CampoCodigo from "@/components/seguranca/CampoCodigo";
import { conferirCodigoDoApp } from "@/components/seguranca/conferir-app";
import { createClient } from "@/lib/supabase/client";
import { limparDadosLocais } from "@/lib/limpar-local";
import { TEXTO_SEGURANCA } from "@/lib/seguranca-texto";

export default function VerificarForm({ next }: { next: string }) {
  const t = TEXTO_SEGURANCA[useIdioma()];
  const [recuperar, setRecuperar] = useState(false);
  const [codigo, setCodigo] = useState("");
  const [erro, setErro] = useState<string | null>(null);
  const [ocupado, setOcupado] = useState(false);

  async function enviar(v: string) {
    if (ocupado) return;
    setOcupado(true);
    setErro(null);
    let motivo: string | null;
    if (recuperar) {
      motivo = await fetch("/api/seguranca/recuperar", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ codigo: v }) })
        .then(async (r) => (r.ok ? null : (((await r.json().catch(() => ({}))) as { erro?: string }).erro ?? "rede")))
        .catch(() => "rede");
    } else motivo = await conferirCodigoDoApp(v);
    if (!motivo) {
      // Carrega a página inteira: o servidor passa a ver a sessão completa. Recuperou a conta: vai ligar de novo em Segurança.
      window.location.assign(recuperar ? "/app/settings#seguranca" : next);
      return;
    }
    setErro(t.erros[motivo] ?? t.erros.rede);
    if (!recuperar) setCodigo("");
    setOcupado(false);
  }

  async function sair() {
    setOcupado(true);
    await createClient().auth.signOut({ scope: "local" }).catch(() => undefined);
    limparDadosLocais();
    window.location.assign(`/login?next=${encodeURIComponent(next)}`);
  }

  const trocar = () => {
    setRecuperar(!recuperar);
    setCodigo("");
    setErro(null);
  };

  return (
    <div className="mt-5">
      <h1 className="text-center text-xl font-semibold tracking-tightest">{recuperar ? t.verificar.tituloRec : t.verificar.titulo}</h1>
      <p className="mt-2 text-center text-sm text-muted">{recuperar ? t.verificar.textoRec : t.verificar.texto}</p>
      <form className="mt-6 grid gap-3" onSubmit={(e) => { e.preventDefault(); if (codigo) void enviar(codigo); }}>
        {recuperar ? (
          <div>
            <input
              key="rec"
              autoFocus
              aria-label={t.verificar.campoRec}
              aria-invalid={!!erro}
              aria-describedby={erro ? "erro-rec" : undefined}
              value={codigo}
              onChange={(e) => setCodigo(e.target.value.slice(0, 40))}
              placeholder="xxxx-xxxx-xxxx-xxxx"
              autoComplete="off"
              autoCapitalize="none"
              spellCheck={false}
              disabled={ocupado}
              className="h-14 w-full rounded-xl border border-ink/15 bg-bg text-center font-mono text-base text-text placeholder:text-muted/40 focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/30 disabled:opacity-60"
            />
            {erro && <p id="erro-rec" role="alert" className="mt-2 text-sm text-red-700 dark:text-red-300">{erro}</p>}
          </div>
        ) : (
          <CampoCodigo rotulo={t.verificar.campo} valor={codigo} mudar={setCodigo} completar={(v) => void enviar(v)} ocupado={ocupado} erro={erro} />
        )}
        <Button type="submit" size="lg" disabled={ocupado || (recuperar ? !codigo.trim() : codigo.length < 6)} className="w-full">
          {ocupado && <Loader2 className="animate-spin" size={18} aria-hidden="true" />}
          {t.verificar.continuar}
        </Button>
      </form>
      <div className="mt-5 flex flex-col items-center gap-3 text-sm text-muted">
        <button type="button" onClick={trocar} disabled={ocupado} className="underline underline-offset-2 hover:text-text">
          {recuperar ? t.verificar.voltar : t.verificar.perdi}
        </button>
        <button type="button" onClick={() => void sair()} disabled={ocupado} className="underline underline-offset-2 hover:text-text">
          {t.verificar.sair}
        </button>
      </div>
    </div>
  );
}
