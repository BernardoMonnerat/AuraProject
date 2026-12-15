"use client";

import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Check, Mic, RotateCcw, X } from "lucide-react";
import { VoiceOrb, type VoiceOrbCopy } from "@/components/ui/voice-orb";
import { useVoz, type ErroVoz } from "@/lib/use-voz";
import { useIdioma } from "./Idioma";
import { cn } from "@/lib/utils";

const TXT = {
  pt: {
    botao: "Falar",
    titulo: "Falar com a Aura",
    usar: "Usar o texto",
    limpar: "Apagar",
    fechar: "Fechar",
    vazio: "O que você disser aparece aqui. Depois é só conferir e usar.",
    acaoParar: "Clique para parar de ouvir",
    acaoComecar: "Clique para começar a ouvir",
    semSuporte: "Este navegador não reconhece voz. Use o Chrome, o Edge ou o Safari.",
    privacidade: "O próprio navegador transcreve a sua fala. Não gasta a sua cota.",
    erros: {
      permissao: "O microfone está bloqueado. Libere o acesso no cadeado ao lado do endereço do site e tente de novo.",
      "sem-microfone": "Nenhum microfone encontrado neste aparelho.",
      rede: "O reconhecimento de voz precisa de internet. Confira a conexão e tente de novo.",
      outro: "Não deu para usar o microfone agora. Tente de novo.",
    } as Record<Exclude<ErroVoz, null>, string>,
    orb: {
      idle: { label: "Toque para falar", hint: "O microfone está desligado." },
      listening: { label: "Ouvindo", hint: "Pode falar, estou ouvindo." },
      speaking: { label: "Você está falando", hint: "Toque na bola para parar." },
    } as VoiceOrbCopy,
  },
  en: {
    botao: "Speak",
    titulo: "Talk to Aura",
    usar: "Use this text",
    limpar: "Clear",
    fechar: "Close",
    vazio: "What you say shows up here. Check it, then use it.",
    acaoParar: "Click to stop listening",
    acaoComecar: "Click to start listening",
    semSuporte: "This browser can't recognize speech. Use Chrome, Edge or Safari.",
    privacidade: "Your browser transcribes your speech. It doesn't use your quota.",
    erros: {
      permissao: "The microphone is blocked. Allow it in the padlock next to the site address and try again.",
      "sem-microfone": "No microphone found on this device.",
      rede: "Speech recognition needs internet. Check your connection and try again.",
      outro: "Couldn't use the microphone right now. Try again.",
    } as Record<Exclude<ErroVoz, null>, string>,
    orb: {
      idle: { label: "Tap to talk", hint: "Your microphone is off." },
      listening: { label: "Listening", hint: "Go ahead, I am listening." },
      speaking: { label: "You're speaking", hint: "Tap the orb to stop." },
    } as VoiceOrbCopy,
  },
};

/**
 * Botão de microfone para qualquer campo de texto do app. Abre a janela com a bola de voz, transcreve enquanto a pessoa
 * fala e, em "Usar o texto", entrega o resultado em `onTexto` (quem chama junta ao que já estava escrito).
 */
export default function BotaoVoz({ onTexto, className, rotulo = false, tamanho = 15 }: { onTexto: (texto: string) => void; className?: string; rotulo?: boolean; tamanho?: number }) {
  const lang = useIdioma();
  const t = TXT[lang];
  const voz = useVoz(lang);
  const [aberto, setAberto] = useState(false);
  const [montado, setMontado] = useState(false);
  const usarRef = useRef<HTMLButtonElement>(null);
  const botaoRef = useRef<HTMLButtonElement>(null);

  useEffect(() => setMontado(true), []);

  const abrir = () => {
    voz.limpar();
    setAberto(true);
    if (voz.suportado) void voz.comecar();
  };
  const fechar = () => {
    voz.parar();
    setAberto(false);
    botaoRef.current?.focus();
  };
  const usar = () => {
    const texto = voz.texto.trim();
    voz.parar();
    setAberto(false);
    if (texto) onTexto(texto);
    botaoRef.current?.focus();
  };

  useEffect(() => {
    if (!aberto) return;
    const esc = (e: KeyboardEvent) => {
      if (e.key === "Escape") fechar();
    };
    document.addEventListener("keydown", esc);
    return () => document.removeEventListener("keydown", esc);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [aberto]);

  const mode = !voz.ouvindo ? "idle" : voz.falando ? "speaking" : "listening";

  return (
    <>
      <button
        ref={botaoRef}
        type="button"
        onClick={abrir}
        title={t.titulo}
        aria-label={t.titulo}
        className={cn("inline-flex items-center gap-1.5 rounded-lg px-2 py-1.5 text-sm text-muted transition-colors hover:bg-ink/5 hover:text-text", className)}
      >
        <Mic size={tamanho} aria-hidden="true" />
        {rotulo && <span className="hidden sm:inline">{t.botao}</span>}
      </button>

      {aberto && montado &&
        createPortal(
          <div className="fixed inset-0 z-[80] grid place-items-center p-4" role="dialog" aria-modal="true" aria-labelledby="voz-titulo">
            <button type="button" aria-label={t.fechar} onClick={fechar} className="fade-in absolute inset-0 bg-[#04120e]/70 backdrop-blur-sm" />
            <div className="fade-up relative w-full max-w-md rounded-3xl border border-line bg-elevated p-6 shadow-elev">
              <div className="flex items-center justify-between">
                <h2 id="voz-titulo" className="font-semibold">{t.titulo}</h2>
                <button type="button" onClick={fechar} aria-label={t.fechar} className="rounded-lg p-1.5 text-muted hover:bg-ink/5 hover:text-text">
                  <X size={18} />
                </button>
              </div>

              {!voz.suportado ? (
                <p className="mt-6 rounded-xl bg-primary/10 p-4 text-sm">{t.semSuporte}</p>
              ) : (
                <>
                  <div className="mt-4 flex justify-center">
                    <VoiceOrb mode={mode} nivel={voz.nivel} copy={t.orb} acao={voz.ouvindo ? t.acaoParar : t.acaoComecar} onPress={() => (voz.ouvindo ? voz.parar() : void voz.comecar())} />
                  </div>
                  {voz.erro && <p role="alert" className="mt-4 rounded-xl border border-amber-400/30 bg-amber-400/10 p-3 text-sm">{t.erros[voz.erro]}</p>}
                  <div className="mt-5 max-h-40 min-h-[4.5rem] overflow-y-auto rounded-xl border border-line bg-bg p-3 text-sm leading-relaxed" aria-live="polite">
                    {voz.texto ? (
                      <>
                        {voz.final}
                        {voz.texto !== voz.final && <span className="text-muted"> {voz.texto.slice(voz.final.length).trim()}</span>}
                      </>
                    ) : (
                      <span className="text-muted">{t.vazio}</span>
                    )}
                  </div>
                  <p className="mt-2 text-xs text-muted">{t.privacidade}</p>
                  <div className="mt-5 flex items-center justify-between gap-2">
                    <button type="button" onClick={voz.limpar} disabled={!voz.texto} className="inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-sm text-muted hover:bg-ink/5 hover:text-text disabled:opacity-40">
                      <RotateCcw size={14} aria-hidden="true" /> {t.limpar}
                    </button>
                    <button ref={usarRef} type="button" onClick={usar} disabled={!voz.texto.trim()} className="inline-flex items-center gap-1.5 rounded-xl bg-primary px-4 py-2 text-sm font-medium text-white hover:brightness-110 disabled:opacity-40">
                      <Check size={15} aria-hidden="true" /> {t.usar}
                    </button>
                  </div>
                </>
              )}
            </div>
          </div>,
          document.body,
        )}
    </>
  );
}
