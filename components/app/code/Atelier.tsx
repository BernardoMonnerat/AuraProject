"use client";

/**
 * Aura Atelier: as peças da criação visual de sites (usadas pela tela do Aura Code, Code.tsx).
 * Nada aqui chama a IA: só monta a interface e devolve a mudança para quem chamou.
 */
import { useEffect, useMemo, useRef, useState } from "react";
import {
  AlertTriangle, AlignCenter, AlignLeft, AlignRight, ArrowUp, Bold, BookText, Check, ChevronDown, ChevronUp, CircleAlert, CopyPlus, History, ImagePlus, Loader2, Lock, MousePointerClick, Palette, Paperclip, RotateCcw, Sparkles, Star, Trash2, Wand2, X, Film, Music, FileText,
} from "lucide-react";
import {
  apagarElemento, duplicarElemento, ESTILOS, IA_CODIGO, lerAtributo, moverElemento, mudarAtributo, mudarEstilo, textoEditavel, trocarTexto, type Achado, type CorDoSite, type EstiloId } from "@/lib/atelier";
import { ehImagem, extensao, MIDIA, type Arquivos } from "@/lib/code";
import { getModel } from "@/lib/models";
import type { TextoCode } from "./texto";

export type ModoCode = "criar" | "planejar" | "conversar";
export type Selecao = {
  i: number;
  direto: boolean;
  tag: string;
  texto: string;
  html: string;
  pagina: string;
  css: { cor: string; fundo: string; tamanho: number; alinhar: string; negrito: boolean; canto: number };
};
export type Versao = { id: string; titulo: string; favorita: boolean; quando: string };
export type Foto = { nome: string; paraIa: string; paraSite: string };
/** Vídeo, áudio ou documento anexado na conversa: vai para midia/ do projeto. */
export type Anexo = { nome: string; caminho: string; tipo: "video" | "audio" | "documento" | "imagem"; estado: "enviando" | "pronto" | "erro" };

/** Extensão aceita para midia/ a partir do nome do arquivo (o tipo do navegador às vezes vem vazio). */
export function extDeMidia(f: File) {
  const e = extensao(f.name).replace("jpeg", "jpg");
  return e in MIDIA ? e : null;
}

/** Nome livre em midia/ a partir do nome do arquivo da pessoa. */
export function nomeDeMidia(original: string, ext: string, ja: Arquivos) {
  const base =
    original
      .replace(/\.[^.]+$/, "")
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "")
      .slice(0, 40) || "arquivo";
  let nome = `midia/${base}.${ext}`;
  for (let n = 2; ja[nome] !== undefined; n++) nome = `midia/${base}-${n}.${ext}`;
  return nome;
}

export function BandejaAnexos({ t, anexos, tirar }: { t: TextoCode; anexos: Anexo[]; tirar: (caminho: string) => void }) {
  if (!anexos.length) return null;
  return (
    <div className="flex flex-wrap gap-1.5 px-1 pb-2">
      {anexos.map((a) => (
        <span key={a.caminho} className={`inline-flex max-w-[15rem] items-center gap-1.5 rounded-lg border px-2 py-1 text-[11px] ${a.estado === "erro" ? "border-red-400/50 text-red-500" : "border-line text-text"}`}>
          {a.estado === "enviando" ? <Loader2 size={12} className="shrink-0 animate-spin text-primary" /> : a.tipo === "video" ? <Film size={12} className="shrink-0 text-primary" /> : a.tipo === "audio" ? <Music size={12} className="shrink-0 text-primary" /> : <FileText size={12} className="shrink-0 text-primary" />}
          <span className="truncate">{a.nome}</span>
          {a.estado === "enviando" && <span className="shrink-0 text-muted">{t.at.enviandoArquivo}</span>}
          <button type="button" onClick={() => tirar(a.caminho)} aria-label={t.cancelar} className="shrink-0 text-muted hover:text-text">
            <X size={11} />
          </button>
        </span>
      ))}
    </div>
  );
}

// ---------------------------------------------------------------- fotos

/** Reduz a foto no navegador: lado maior até `lado` px, em webp (ou jpeg), até caber em `bytes` (base64). */
export async function reduzirFoto(arquivo: File, lado: number, bytes: number): Promise<string | null> {
  if (!arquivo.type.startsWith("image/") || arquivo.size > 25_000_000) return null;
  const url = URL.createObjectURL(arquivo);
  try {
    const img = await new Promise<HTMLImageElement>((ok, erro) => {
      const i = new Image();
      i.onload = () => ok(i);
      i.onerror = erro;
      i.src = url;
    });
    for (let escala = 1; escala > 0.2; escala *= 0.75) {
      const f = Math.min(1, lado / Math.max(img.naturalWidth, img.naturalHeight)) * escala;
      const c = document.createElement("canvas");
      c.width = Math.max(1, Math.round(img.naturalWidth * f));
      c.height = Math.max(1, Math.round(img.naturalHeight * f));
      c.getContext("2d")!.drawImage(img, 0, 0, c.width, c.height);
      for (const q of [0.82, 0.7, 0.55]) {
        let d = c.toDataURL("image/webp", q);
        if (!d.startsWith("data:image/webp")) d = c.toDataURL("image/jpeg", q);
        if (d.length - d.indexOf(",") - 1 <= bytes) return d;
      }
    }
    return null;
  } catch {
    return null;
  } finally {
    URL.revokeObjectURL(url);
  }
}

/** Nome livre na pasta img/ a partir do nome do arquivo da pessoa. */
export function nomeDeFoto(original: string, tipo: string, ja: Arquivos) {
  const base =
    original
      .replace(/\.[^.]+$/, "")
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "")
      .slice(0, 30) || "foto";
  const ext = tipo.includes("webp") ? "webp" : "jpg";
  let nome = `img/${base}.${ext}`;
  for (let n = 2; ja[nome] !== undefined; n++) nome = `img/${base}-${n}.${ext}`;
  return nome;
}

export function BandejaFotos({ t, fotos, tirar, noSite, setNoSite }: { t: TextoCode; fotos: Foto[]; tirar: (i: number) => void; noSite: boolean; setNoSite: (v: boolean) => void }) {
  if (!fotos.length) return null;
  return (
    <div className="flex flex-wrap items-center gap-2 px-1 pb-2">
      {fotos.map((f, i) => (
        <span key={i} className="group relative">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={f.paraIa} alt={f.nome} className="h-14 w-14 rounded-lg border border-line object-cover" />
          <button type="button" onClick={() => tirar(i)} aria-label={t.cancelar} className="absolute -right-1.5 -top-1.5 grid h-5 w-5 place-items-center rounded-full bg-ink text-bg">
            <X size={11} />
          </button>
        </span>
      ))}
      <label className="ml-1 flex cursor-pointer items-center gap-1.5 text-[11px] text-muted">
        <input type="checkbox" checked={noSite} onChange={(e) => setNoSite(e.target.checked)} className="accent-[var(--primary,#2563eb)]" />
        {t.at.fotosNoSite}
      </label>
    </div>
  );
}

export function BotaoAnexar({ t, onFotos, desligado }: { t: TextoCode; onFotos: (f: File[]) => void; desligado?: boolean }) {
  const input = useRef<HTMLInputElement>(null);
  return (
    <>
      <button type="button" disabled={desligado} onClick={() => input.current?.click()} title={t.at.anexarDica} aria-label={t.at.anexar} className="grid h-7 w-7 place-items-center rounded-md text-muted hover:bg-ink/5 hover:text-text disabled:opacity-40">
        <Paperclip size={14} />
      </button>
      <input
        ref={input}
        type="file"
        accept="image/*,video/mp4,video/webm,video/quicktime,audio/*,.pdf,.docx,.xlsx,.pptx,.csv"
        multiple
        hidden
        onChange={(e) => {
          onFotos([...(e.target.files ?? [])]);
          e.target.value = "";
        }}
      />
    </>
  );
}

// ---------------------------------------------------------------- modo, IA e estilo

export function SeletorModo({ t, modo, setModo }: { t: TextoCode; modo: ModoCode; setModo: (m: ModoCode) => void }) {
  return (
    <div className="inline-flex rounded-lg bg-ink/5 p-0.5" role="radiogroup" aria-label={t.at.modos.criar}>
      {(["criar", "planejar", "conversar"] as const).map((m) => (
        <button
          key={m}
          type="button"
          role="radio"
          aria-checked={modo === m}
          title={t.at.modosDica[m]}
          onClick={() => setModo(m)}
          className={`rounded-md px-2 py-1 text-[11px] font-medium transition ${modo === m ? "bg-surface text-text shadow-sm" : "text-muted hover:text-text"}`}
        >
          {t.at.modos[m]}
        </button>
      ))}
    </div>
  );
}

export function SeletorIa({ t, ia, setIa }: { t: TextoCode; ia: string; setIa: (v: string) => void }) {
  return (
    <select value={ia} onChange={(e) => setIa(e.target.value)} title={ia === "auto" ? t.at.iaAutoDica : t.at.ia} aria-label={t.at.ia} className="h-7 max-w-[9.5rem] rounded-md border border-line bg-bg px-1.5 text-[11px] text-muted">
      <option value="auto">{t.at.iaAuto}</option>
      {(["leve", "medio", "top"] as const).map((n) => (
        <optgroup key={n} label={t.at.niveis[n]}>
          {IA_CODIGO[n].map((id) => {
            const m = getModel(id);
            return m ? (
              <option key={id} value={id}>
                {m.label}
              </option>
            ) : null;
          })}
        </optgroup>
      ))}
    </select>
  );
}

export function EscolhaEstilo({ t, lang, estilo, setEstilo }: { t: TextoCode; lang: "pt" | "en"; estilo: EstiloId | null; setEstilo: (e: EstiloId | null) => void }) {
  return (
    <div className="mt-6 w-full">
      <p className="mb-2 text-left text-xs font-medium text-muted">{t.at.estiloDica}</p>
      <div className="flex flex-wrap gap-2">
        {ESTILOS.map((e) => (
          <button
            key={e.id}
            type="button"
            onClick={() => setEstilo(estilo === e.id ? null : e.id)}
            aria-pressed={estilo === e.id}
            className={`inline-flex items-center gap-2 rounded-full border px-3 py-1.5 text-xs transition ${estilo === e.id ? "border-primary bg-primary/10 text-text" : "border-line text-muted hover:border-primary/40 hover:text-text"}`}
          >
            <span className="flex -space-x-1">
              {e.cores.map((c) => (
                <span key={c} className="h-3.5 w-3.5 rounded-full border border-black/10" style={{ background: c }} />
              ))}
            </span>
            {e[lang]}
          </button>
        ))}
      </div>
    </div>
  );
}

// ---------------------------------------------------------------- inspetor do elemento clicado

/**
 * Painel do elemento clicado na prévia. `mudar(html, recarregar)` grava a página; `vivo(op, v)` mostra na prévia na hora
 * (sem recarregar) mudanças que não mexem na estrutura.
 */
export function Inspetor({
  t, sel, html, fotos, mudar, vivo, pedir, fechar, subir, adicionarFoto,
}: {
  t: TextoCode; sel: Selecao; html: string; fotos: string[];
  mudar: (html: string, recarregar: boolean) => void; vivo: (op: string, v: unknown) => void; pedir: (texto: string) => void; fechar: () => void; subir: () => void;
  adicionarFoto: (f: File) => Promise<string | null>;
}) {
  const at = t.at;
  const editavel = sel.direto ? textoEditavel(html, sel.i) : null;
  const [texto, setTexto] = useState(editavel ?? "");
  const [href, setHref] = useState(sel.direto ? lerAtributo(html, sel.i, "href") ?? "" : "");
  const [alt, setAlt] = useState(sel.direto ? lerAtributo(html, sel.i, "alt") ?? "" : "");
  const [pedido, setPedido] = useState("");
  const [enviando, setEnviando] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  useEffect(() => {
    setTexto(sel.direto ? textoEditavel(html, sel.i) ?? "" : "");
    setHref(sel.direto ? lerAtributo(html, sel.i, "href") ?? "" : "");
    setAlt(sel.direto ? lerAtributo(html, sel.i, "alt") ?? "" : "");
    // Só quando outro elemento é escolhido; mudanças no próprio html não devem apagar o que a pessoa está digitando.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sel.i, sel.pagina]);

  const estilo = (k: string, v: string) => {
    vivo("estilo", { [k]: v });
    mudar(mudarEstilo(html, sel.i, { [k]: v }), false);
  };
  const ehImg = sel.tag === "img";
  const ehLink = sel.tag === "a";

  return (
    <div className="flex max-h-full w-full flex-col overflow-hidden rounded-2xl border border-line bg-elevated shadow-elev sm:w-[300px]">
      <div className="flex items-center gap-2 border-b border-line px-3 py-2">
        <MousePointerClick size={14} className="text-primary" />
        <span className="rounded bg-ink/5 px-1.5 py-0.5 font-mono text-[11px]">&lt;{sel.tag}&gt;</span>
        <span className="min-w-0 flex-1 truncate text-xs text-muted">{sel.texto}</span>
        <button type="button" onClick={subir} title={at.pai} aria-label={at.pai} className="grid h-6 w-6 place-items-center rounded text-muted hover:bg-ink/5 hover:text-text">
          <ChevronUp size={14} />
        </button>
        <button type="button" onClick={fechar} title={at.tirarSelecao} aria-label={at.tirarSelecao} className="grid h-6 w-6 place-items-center rounded text-muted hover:bg-ink/5 hover:text-text">
          <X size={14} />
        </button>
      </div>
      <div className="min-h-0 flex-1 space-y-3 overflow-y-auto p-3 text-xs">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (!pedido.trim()) return;
            setEnviando(true);
            pedir(pedido.trim());
            setPedido("");
            setTimeout(() => setEnviando(false), 800);
          }}
          className="flex items-center gap-1.5 rounded-xl border border-line bg-surface p-1.5 focus-within:border-primary/60"
        >
          <Sparkles size={13} className="ml-1 shrink-0 text-primary" />
          <input value={pedido} onChange={(e) => setPedido(e.target.value)} placeholder={at.pedirSobre} maxLength={600} className="min-w-0 flex-1 bg-transparent py-1 outline-none placeholder:text-muted" />
          <button type="submit" disabled={!pedido.trim() || enviando} aria-label={t.enviar} className="grid h-6 w-6 place-items-center rounded-full bg-primary text-white disabled:opacity-40">
            <ArrowUp size={12} />
          </button>
        </form>

        {!sel.direto ? (
          <p className="rounded-lg bg-ink/5 p-2 leading-relaxed text-muted">{at.feitoPeloScript}</p>
        ) : (
          <>
            {editavel !== null && (
              <Campo rotulo={at.texto}>
                <textarea
                  value={texto}
                  onChange={(e) => {
                    setTexto(e.target.value);
                    vivo("texto", e.target.value);
                    mudar(trocarTexto(html, sel.i, e.target.value), false);
                  }}
                  rows={Math.min(5, Math.max(2, Math.ceil(texto.length / 34)))}
                  className="w-full resize-none rounded-lg border border-line bg-bg px-2 py-1.5 outline-none focus:border-primary/60"
                />
              </Campo>
            )}
            {ehLink && (
              <Campo rotulo={at.link}>
                <input value={href} onChange={(e) => setHref(e.target.value)} onBlur={() => mudar(mudarAtributo(html, sel.i, "href", href), false)} className="w-full rounded-lg border border-line bg-bg px-2 py-1.5 font-mono outline-none focus:border-primary/60" />
              </Campo>
            )}
            {ehImg && (
              <Campo rotulo={at.imagem}>
                <div className="flex flex-wrap gap-1.5">
                  {fotos.map((f) => (
                    <button key={f} type="button" title={f} onClick={() => mudar(mudarAtributo(html, sel.i, "src", f), true)} className="rounded-md bg-ink/5 px-2 py-1 font-mono text-[10px] hover:bg-primary/10 hover:text-primary">
                      {f.replace(/^img\//, "")}
                    </button>
                  ))}
                  <button type="button" onClick={() => input.current?.click()} className="inline-flex items-center gap-1 rounded-md border border-dashed border-line px-2 py-1 text-muted hover:text-text">
                    <ImagePlus size={12} /> {at.trocarImagem}
                  </button>
                  <input
                    ref={input}
                    type="file"
                    accept="image/png,image/jpeg,image/webp"
                    hidden
                    onChange={async (e) => {
                      const f = e.target.files?.[0];
                      e.target.value = "";
                      if (!f) return;
                      const caminho = await adicionarFoto(f);
                      if (caminho) mudar(mudarAtributo(html, sel.i, "src", caminho), true);
                    }}
                  />
                </div>
                <input value={alt} onChange={(e) => setAlt(e.target.value)} onBlur={() => mudar(mudarAtributo(html, sel.i, "alt", alt), false)} placeholder={at.descricaoImagem} className="mt-1.5 w-full rounded-lg border border-line bg-bg px-2 py-1.5 outline-none focus:border-primary/60" />
              </Campo>
            )}
            <div className="grid grid-cols-2 gap-2">
              <Campo rotulo={at.corTexto}>
                <input type="color" defaultValue={sel.css.cor || "#000000"} onChange={(e) => estilo("color", e.target.value)} className="h-8 w-full cursor-pointer rounded-lg border border-line bg-bg" />
              </Campo>
              <Campo rotulo={at.corFundo}>
                <input type="color" defaultValue={sel.css.fundo || "#ffffff"} onChange={(e) => estilo("background-color", e.target.value)} className="h-8 w-full cursor-pointer rounded-lg border border-line bg-bg" />
              </Campo>
              <Campo rotulo={at.tamanho}>
                <input type="number" min={8} max={160} defaultValue={sel.css.tamanho} onChange={(e) => +e.target.value >= 8 && estilo("font-size", `${Math.min(160, +e.target.value)}px`)} className="h-8 w-full rounded-lg border border-line bg-bg px-2" />
              </Campo>
              <Campo rotulo={at.cantos}>
                <input type="number" min={0} max={80} defaultValue={sel.css.canto} onChange={(e) => +e.target.value >= 0 && estilo("border-radius", `${Math.min(80, +e.target.value)}px`)} className="h-8 w-full rounded-lg border border-line bg-bg px-2" />
              </Campo>
            </div>
            <div className="flex items-center gap-1">
              <BotaoMini rotulo={at.negrito} onClick={() => estilo("font-weight", sel.css.negrito ? "400" : "700")}>
                <Bold size={13} />
              </BotaoMini>
              <BotaoMini rotulo={`${at.alinhar} ←`} onClick={() => estilo("text-align", "left")}>
                <AlignLeft size={13} />
              </BotaoMini>
              <BotaoMini rotulo={`${at.alinhar} ↔`} onClick={() => estilo("text-align", "center")}>
                <AlignCenter size={13} />
              </BotaoMini>
              <BotaoMini rotulo={`${at.alinhar} →`} onClick={() => estilo("text-align", "right")}>
                <AlignRight size={13} />
              </BotaoMini>
              <span className="mx-1 h-5 w-px bg-line" />
              <BotaoMini rotulo={at.subir} onClick={() => mudar(moverElemento(html, sel.i, -1), true)}>
                <ChevronUp size={13} />
              </BotaoMini>
              <BotaoMini rotulo={at.descer} onClick={() => mudar(moverElemento(html, sel.i, 1), true)}>
                <ChevronDown size={13} />
              </BotaoMini>
              <BotaoMini rotulo={at.duplicar} onClick={() => mudar(duplicarElemento(html, sel.i), true)}>
                <CopyPlus size={13} />
              </BotaoMini>
              <BotaoMini rotulo={at.apagar} perigo onClick={() => mudar(apagarElemento(html, sel.i), true)}>
                <Trash2 size={13} />
              </BotaoMini>
            </div>
          </>
        )}
      </div>
    </div>
  );
}

function Campo({ rotulo, children }: { rotulo: string; children: React.ReactNode }) {
  return (
    <label className="block">
      <span className="mb-1 block text-[11px] font-medium text-muted">{rotulo}</span>
      {children}
    </label>
  );
}

function BotaoMini({ rotulo, onClick, children, perigo }: { rotulo: string; onClick: () => void; children: React.ReactNode; perigo?: boolean }) {
  return (
    <button type="button" onClick={onClick} title={rotulo} aria-label={rotulo} className={`grid h-7 w-7 place-items-center rounded-md border border-line ${perigo ? "text-muted hover:border-red-400 hover:text-red-500" : "text-muted hover:border-primary/50 hover:text-text"}`}>
      {children}
    </button>
  );
}

// ---------------------------------------------------------------- cores do site

export function PainelCores({ t, cores, mudar, vivo, fechar }: { t: TextoCode; cores: CorDoSite[]; mudar: (c: CorDoSite, v: string) => void; vivo: (c: CorDoSite, v: string) => void; fechar: () => void }) {
  const espera = useRef<Record<string, ReturnType<typeof setTimeout>>>({});
  return (
    <div className="w-full rounded-2xl border border-line bg-elevated p-3 shadow-elev sm:w-[300px]">
      <div className="flex items-center gap-2">
        <Palette size={14} className="text-primary" />
        <p className="flex-1 text-sm font-semibold">{t.at.cores}</p>
        <button type="button" onClick={fechar} aria-label={t.cancelar} className="text-muted hover:text-text">
          <X size={14} />
        </button>
      </div>
      <p className="mt-0.5 text-[11px] text-muted">{t.at.coresDica}</p>
      <div className="mt-3 grid grid-cols-2 gap-2">
        {cores.map((c) => (
          <label key={c.nome} className="flex items-center gap-2 rounded-lg border border-line p-1.5">
            <input
              type="color"
              defaultValue={c.valor}
              onChange={(e) => {
                const v = e.target.value;
                vivo(c, v);
                clearTimeout(espera.current[c.nome]);
                espera.current[c.nome] = setTimeout(() => mudar(c, v), 500);
              }}
              className="h-7 w-8 shrink-0 cursor-pointer rounded border-0 bg-transparent"
            />
            <span className="min-w-0 truncate font-mono text-[10px] text-muted">{c.nome.replace(/^--/, "")}</span>
          </label>
        ))}
      </div>
    </div>
  );
}

// ---------------------------------------------------------------- histórico

export function Historico({
  t, carregar, voltar, favoritar, fechar,
}: { t: TextoCode; carregar: () => Promise<Versao[]>; voltar: (v: Versao) => Promise<void>; favoritar: (v: Versao, f: boolean) => Promise<void>; fechar: () => void }) {
  const [lista, setLista] = useState<Versao[] | null>(null);
  const [confirmar, setConfirmar] = useState<string | null>(null);
  const [ocupado, setOcupado] = useState<string | null>(null);
  useEffect(() => {
    carregar().then(setLista);
  }, [carregar]);
  const fmt = useMemo(() => new Intl.DateTimeFormat(undefined, { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" }), []);
  return (
    <>
      <div className="fixed inset-0 z-30" onClick={fechar} />
      <div className="absolute right-0 top-10 z-40 flex max-h-[70vh] w-[340px] flex-col rounded-2xl border border-line bg-elevated shadow-elev">
        <p className="flex items-center gap-2 border-b border-line px-4 py-3 text-sm font-semibold">
          <History size={15} className="text-primary" /> {t.at.historico}
        </p>
        <div className="min-h-0 flex-1 overflow-y-auto p-2">
          {lista === null ? (
            <p className="flex items-center gap-2 p-3 text-xs text-muted">
              <Loader2 size={13} className="animate-spin" /> {t.pensando}
            </p>
          ) : lista.length === 0 ? (
            <p className="p-3 text-xs text-muted">{t.at.historicoVazio}</p>
          ) : (
            <ol>
              {lista.map((v, i) => (
                <li key={v.id} className="group flex items-start gap-2 rounded-lg px-2 py-2 hover:bg-ink/5">
                  <span className={`mt-1.5 h-2 w-2 shrink-0 rounded-full ${i === 0 ? "bg-emerald-500" : "bg-line-strong"}`} />
                  <div className="min-w-0 flex-1">
                    <p className="line-clamp-2 text-xs">{v.titulo}</p>
                    <p className="mt-0.5 text-[10px] text-muted">
                      {fmt.format(new Date(v.quando))}
                      {i === 0 && ` · ${t.at.versaoAtual}`}
                    </p>
                  </div>
                  <button
                    type="button"
                    title={t.at.favorita}
                    aria-label={t.at.favorita}
                    aria-pressed={v.favorita}
                    onClick={async () => {
                      await favoritar(v, !v.favorita);
                      setLista((l) => l?.map((x) => (x.id === v.id ? { ...x, favorita: !v.favorita } : x)) ?? null);
                    }}
                    className={`grid h-6 w-6 place-items-center rounded ${v.favorita ? "text-amber-500" : "text-muted opacity-0 group-hover:opacity-100"}`}
                  >
                    <Star size={13} className={v.favorita ? "fill-current" : ""} />
                  </button>
                  {i > 0 && (
                    <button
                      type="button"
                      disabled={Boolean(ocupado)}
                      onClick={async () => {
                        if (confirmar !== v.id) return setConfirmar(v.id);
                        setOcupado(v.id);
                        await voltar(v);
                        setOcupado(null);
                        fechar();
                      }}
                      className={`inline-flex h-6 shrink-0 items-center gap-1 rounded px-1.5 text-[11px] ${confirmar === v.id ? "bg-primary text-white" : "text-muted hover:text-text"}`}
                    >
                      {ocupado === v.id ? <Loader2 size={11} className="animate-spin" /> : <RotateCcw size={11} />}
                      {confirmar === v.id ? `${t.at.voltarVersao}?` : t.at.voltarVersao}
                    </button>
                  )}
                </li>
              ))}
            </ol>
          )}
        </div>
      </div>
    </>
  );
}

// ---------------------------------------------------------------- regras do projeto

export function Regras({ t, atual, salvar, fechar }: { t: TextoCode; atual: string; salvar: (v: string) => void; fechar: () => void }) {
  const [v, setV] = useState(atual);
  return (
    <div className="fixed inset-0 z-50 grid place-items-center bg-black/40 p-4" onClick={fechar}>
      <div className="w-full max-w-lg rounded-2xl border border-line bg-elevated p-5 shadow-elev" onClick={(e) => e.stopPropagation()}>
        <p className="flex items-center gap-2 font-semibold">
          <BookText size={16} className="text-primary" /> {t.at.regras}
        </p>
        <p className="mt-1 text-xs leading-relaxed text-muted">{t.at.regrasDica}</p>
        <textarea value={v} onChange={(e) => setV(e.target.value)} rows={8} maxLength={4000} placeholder={t.at.regrasExemplo} className="mt-3 w-full resize-none rounded-xl border border-line bg-bg p-3 text-sm outline-none focus:border-primary/60" />
        <div className="mt-3 flex justify-end gap-2">
          <button type="button" onClick={fechar} className="h-9 rounded-lg px-3 text-sm text-muted hover:text-text">
            {t.cancelar}
          </button>
          <button
            type="button"
            onClick={() => {
              salvar(v.trim());
              fechar();
            }}
            className="h-9 rounded-lg bg-primary px-4 text-sm font-medium text-white"
          >
            {t.at.salvar}
          </button>
        </div>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------- erros da prévia e checagem

export function ErrosDaPrevia({ t, erros, corrigir, fechar }: { t: TextoCode; erros: { texto: string; onde: string }[]; corrigir: () => void; fechar: () => void }) {
  if (!erros.length) return null;
  return (
    <div className="pointer-events-auto flex items-center gap-2 rounded-xl border border-red-400/40 bg-elevated px-3 py-2 text-xs shadow-elev">
      <CircleAlert size={15} className="shrink-0 text-red-500" />
      <span className="min-w-0 flex-1">
        <span className="font-medium">{t.at.erros(erros.length)}</span>
        <span className="block truncate text-muted">{erros[0].texto}</span>
      </span>
      <button type="button" onClick={corrigir} className="inline-flex h-7 shrink-0 items-center gap-1 rounded-lg bg-primary px-2.5 font-medium text-white">
        <Wand2 size={12} /> {t.at.corrigir}
      </button>
      <button type="button" onClick={fechar} aria-label={t.cancelar} className="shrink-0 text-muted hover:text-text">
        <X size={14} />
      </button>
    </div>
  );
}

export function ListaChecagem({ t, achados, corrigir }: { t: TextoCode; achados: Achado[]; corrigir: () => void }) {
  return (
    <div className="mt-3 rounded-xl border border-line bg-bg p-2.5">
      <p className="px-0.5 text-[11px] font-semibold uppercase tracking-wider text-muted">{t.at.checagem}</p>
      {achados.length === 0 ? (
        <p className="mt-1.5 flex items-center gap-1.5 text-xs text-emerald-600 dark:text-emerald-300">
          <Check size={13} /> {t.at.tudoCerto}
        </p>
      ) : (
        <>
          <ul className="mt-1.5 max-h-40 space-y-1 overflow-y-auto">
            {achados.map((a, i) => (
              <li key={i} className="flex items-start gap-1.5 text-xs">
                {a.grave ? <AlertTriangle size={13} className="mt-px shrink-0 text-red-500" /> : <CircleAlert size={13} className="mt-px shrink-0 text-amber-500" />}
                <span className="min-w-0">
                  {t.at.checar[a.codigo] ?? a.codigo}
                  <span className="block truncate font-mono text-[10px] text-muted">
                    {a.onde}
                    {a.detalhe ? ` · ${a.detalhe}` : ""}
                  </span>
                </span>
              </li>
            ))}
          </ul>
          <button type="button" onClick={corrigir} className="mt-2 inline-flex h-7 items-center gap-1 rounded-lg bg-ink/5 px-2.5 text-xs font-medium hover:bg-primary/10 hover:text-primary">
            <Wand2 size={12} /> {t.at.corrigirTudo}
          </button>
        </>
      )}
    </div>
  );
}

// ---------------------------------------------------------------- senha da área do dono

export function SenhaPainel({ t, temSenha, salvar }: { t: TextoCode; temSenha: boolean; salvar: (s: string) => Promise<boolean> }) {
  const [v, setV] = useState("");
  const [ok, setOk] = useState(false);
  const [ocupado, setOcupado] = useState(false);
  return (
    <div className="mt-3 rounded-xl border border-line bg-bg p-2.5">
      <p className="flex items-center gap-1.5 text-xs font-semibold">
        <Lock size={13} className="text-primary" /> {t.at.senhaTitulo}
        <span className={`ml-auto font-normal ${temSenha ? "text-emerald-600 dark:text-emerald-300" : "text-muted"}`}>{temSenha ? t.at.senhaDefinida : t.at.senhaSem}</span>
      </p>
      <p className="mt-0.5 text-[11px] leading-relaxed text-muted">{t.at.senhaDica}</p>
      <form
        className="mt-2 flex gap-1.5"
        onSubmit={async (e) => {
          e.preventDefault();
          if (v.length < 6) return;
          setOcupado(true);
          const r = await salvar(v);
          setOcupado(false);
          if (r) {
            setV("");
            setOk(true);
            setTimeout(() => setOk(false), 2_000);
          }
        }}
      >
        <input type="password" autoComplete="new-password" value={v} onChange={(e) => setV(e.target.value)} placeholder={t.at.senhaNova} minLength={6} maxLength={100} className="h-8 min-w-0 flex-1 rounded-lg border border-line bg-surface px-2 text-xs outline-none focus:border-primary/60" />
        <button type="submit" disabled={v.length < 6 || ocupado} className="h-8 rounded-lg bg-primary px-3 text-xs font-medium text-white disabled:opacity-40">
          {ok ? <Check size={13} /> : t.at.salvar}
        </button>
        {temSenha && (
          <button type="button" disabled={ocupado} onClick={() => salvar("")} className="h-8 rounded-lg px-2 text-xs text-muted hover:text-red-500">
            {t.at.senhaTirar}
          </button>
        )}
      </form>
    </div>
  );
}

/** Fotos guardadas no projeto (para o inspetor trocar a imagem). */
export const fotosDoProjeto = (a: Arquivos) => Object.keys(a).filter(ehImagem).sort();
