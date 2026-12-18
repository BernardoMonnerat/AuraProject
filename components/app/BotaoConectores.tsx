"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { ArrowLeft, Plug, Settings2, Sparkles } from "lucide-react";
import { CONECTORES, type ConectorId } from "@/lib/plugins";
import { usePlugins } from "@/lib/use-plugins";
import { useIdioma } from "./Idioma";
import { ConexoesNoChat } from "./Conexoes";
import { cn } from "@/lib/utils";

const TXT = {
  pt: {
    botao: "Conectores",
    titulo: "Puxar conteúdo de um conector",
    nenhum: "Nenhum conector ligado.",
    gerenciar: "Conectores e skills",
    skills: (n: number) => (n === 1 ? "1 skill ligada" : `${n} skills ligadas`),
    semSkills: "Nenhuma skill ligada",
    buscar: "Trazer para o chat",
    voltar: "Voltar",
    ph: { planilha: "https://docs.google.com/spreadsheets/d/…", pagina: "https://…" } as Record<string, string>,
    dica: {
      planilha: "A planilha precisa estar compartilhada como “qualquer pessoa com o link”. A Aura lê a aba do link.",
      pagina: "Só páginas públicas, sem login. A Aura lê o texto da página.",
    } as Record<string, string>,
    soConta: "Conectores precisam de conta. Entre ou crie a sua grátis.",
  },
  en: {
    botao: "Connectors",
    titulo: "Pull content from a connector",
    nenhum: "No connector turned on.",
    gerenciar: "Connectors and skills",
    skills: (n: number) => (n === 1 ? "1 skill on" : `${n} skills on`),
    semSkills: "No skills on",
    buscar: "Bring into chat",
    voltar: "Back",
    ph: { planilha: "https://docs.google.com/spreadsheets/d/…", pagina: "https://…" } as Record<string, string>,
    dica: {
      planilha: "The sheet must be shared as “anyone with the link”. Aura reads the tab in the link.",
      pagina: "Public pages only, no login. Aura reads the page text.",
    } as Record<string, string>,
    soConta: "Connectors need an account. Sign in or create one for free.",
  },
};

const ERROS: Record<"pt" | "en", Record<string, string>> = {
  pt: {
    endereco: "Esse link não parece certo. Confira e tente de novo.",
    bloqueado: "Esse endereço não pode ser lido pela Aura (rede interna ou porta fechada).",
    privada: "Está fechado. Compartilhe como “qualquer pessoa com o link” e tente de novo.",
    grande: "O conteúdo passa de 3 MB.",
    tipo: "Esse link não é uma página de texto nem uma planilha.",
    vazio: "Não encontramos texto nesse link.",
    conta: "Entre na sua conta para usar conectores.",
    devagar: "Muitos pedidos seguidos. Espere um pouco.",
    falhou: "Não deu para abrir esse link agora.",
  },
  en: {
    endereco: "That link doesn't look right. Check it and try again.",
    bloqueado: "Aura can't read that address (internal network or closed port).",
    privada: "It's private. Share it as “anyone with the link” and try again.",
    grande: "The content is over 3 MB.",
    tipo: "That link is not a text page or a spreadsheet.",
    vazio: "We found no text at that link.",
    conta: "Sign in to use connectors.",
    devagar: "Too many requests in a row. Wait a moment.",
    falhou: "Couldn't open that link right now.",
  },
};

export function mensagemErroConector(lang: "pt" | "en", codigo: string) {
  return ERROS[lang][codigo] ?? ERROS[lang].falhou;
}

/** Botão do chat: escolhe um conector ligado, cola o link e o conteúdo entra como anexo. */
export default function BotaoConectores({ onConectar, logado, className, aoBloquear }: { onConectar: (tipo: ConectorId, url: string) => void; logado: boolean; className?: string; aoBloquear?: (msg: string) => void }) {
  const lang = useIdioma();
  const t = TXT[lang];
  const plugins = usePlugins();
  const [aberto, setAberto] = useState(false);
  const [escolhido, setEscolhido] = useState<ConectorId | null>(null);
  const [url, setUrl] = useState("");
  const caixa = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!aberto) return;
    const fora = (e: MouseEvent) => {
      if (caixa.current && !caixa.current.contains(e.target as Node)) setAberto(false);
    };
    const esc = (e: KeyboardEvent) => e.key === "Escape" && setAberto(false);
    document.addEventListener("mousedown", fora);
    document.addEventListener("keydown", esc);
    return () => {
      document.removeEventListener("mousedown", fora);
      document.removeEventListener("keydown", esc);
    };
  }, [aberto]);

  const ativos = CONECTORES.filter((c) => c.disponivel && plugins.conectores.includes(c.id));
  const enviar = () => {
    if (!escolhido || !url.trim()) return;
    onConectar(escolhido, url.trim());
    setUrl("");
    setEscolhido(null);
    setAberto(false);
  };

  return (
    <div ref={caixa} className="relative">
      <button
        type="button"
        onClick={() => (logado ? setAberto((a) => !a) : aoBloquear?.(t.soConta))}
        aria-expanded={aberto}
        aria-haspopup="dialog"
        className={cn(className, plugins.skills.length > 0 && "text-sky")}
        title={t.titulo}
      >
        <Plug size={15} aria-hidden="true" /> <span className="hidden sm:inline">{t.botao}</span>
        {plugins.skills.length > 0 && <span className="rounded-full bg-primary/20 px-1.5 text-[10px] font-semibold text-sky">{plugins.skills.length}</span>}
      </button>

      {aberto && (
        <div role="dialog" aria-label={t.titulo} className="fade-up absolute bottom-full left-0 z-40 mb-2 w-[min(22rem,calc(100vw-2rem))] rounded-2xl border border-line bg-elevated p-3 shadow-elev">
          {!escolhido ? (
            <>
              <p className="px-1 text-xs font-medium text-muted">{t.titulo}</p>
              <ul className="mt-2 grid gap-1">
                {ativos.length === 0 && <li className="px-1 py-2 text-sm text-muted">{t.nenhum}</li>}
                {ativos.map((c) => (
                  <li key={c.id}>
                    <button type="button" onClick={() => setEscolhido(c.id)} className="flex w-full items-center gap-3 rounded-xl px-2 py-2 text-left hover:bg-ink/5">
                      <span className="grid h-8 w-8 shrink-0 place-items-center rounded-lg text-[10px] font-bold text-white" style={{ background: c.cor }}>{c.sigla}</span>
                      <span className="min-w-0">
                        <span className="block text-sm font-medium">{c.nome[lang]}</span>
                        <span className="block truncate text-xs text-muted">{c.descricao[lang]}</span>
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
              {logado && <ConexoesNoChat />}
              <div className="mt-2 flex items-center justify-between border-t border-line px-1 pt-2 text-xs">
                <span className="inline-flex items-center gap-1 text-muted"><Sparkles size={12} className="text-sky" aria-hidden="true" /> {plugins.skills.length ? t.skills(plugins.skills.length) : t.semSkills}</span>
                <Link href="/app/plugins" className="inline-flex items-center gap-1 font-medium text-primary hover:underline"><Settings2 size={12} aria-hidden="true" /> {t.gerenciar}</Link>
              </div>
            </>
          ) : (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                enviar();
              }}
            >
              <button type="button" onClick={() => setEscolhido(null)} className="inline-flex items-center gap-1 text-xs text-muted hover:text-text"><ArrowLeft size={12} aria-hidden="true" /> {t.voltar}</button>
              <label htmlFor="conector-url" className="mt-2 block text-sm font-medium">{CONECTORES.find((c) => c.id === escolhido)?.nome[lang]}</label>
              <input id="conector-url" autoFocus type="url" inputMode="url" value={url} onChange={(e) => setUrl(e.target.value.slice(0, 2000))} placeholder={t.ph[escolhido]} className="mt-2 w-full rounded-lg border border-line bg-bg px-3 py-2 text-sm outline-none focus:border-primary" />
              <p className="mt-2 text-xs text-muted">{t.dica[escolhido]}</p>
              <button type="submit" disabled={!url.trim()} className="mt-3 w-full rounded-lg bg-primary px-3 py-2 text-sm font-medium text-white hover:brightness-110 disabled:opacity-40">{t.buscar}</button>
            </form>
          )}
        </div>
      )}
    </div>
  );
}
