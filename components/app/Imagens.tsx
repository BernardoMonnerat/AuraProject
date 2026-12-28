"use client";

import BotaoVoz from "@/components/app/BotaoVoz";
import { juntarTexto } from "@/lib/use-voz";
import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { ArrowUp, Coins, Download, ImagePlus, Loader2, PencilLine, Sparkles, X } from "lucide-react";
import { useIdioma } from "@/components/app/Idioma";
import { reduzirFoto } from "@/lib/foto-navegador";
import {
  creditosDaImagem, FORMATOS_IMAGEM, logoDaIaStudio, LIMITE_IMAGEM_BYTES, LIMITE_PEDIDO, MAX_IMAGENS_POR_PEDIDO, MAX_REFERENCIAS, MODELOS_IMAGEM, modeloImagem,
  type FormatoImagem, type ModeloImagemId, type Resolucao,
} from "@/lib/studio";

type Pedido = { id: string; modelo: string; acao: string; pedido: string; formato: string; resolucao: string; creditos: number; criado: string; imagens: string[] };
type Estado = { logado: boolean; demo: boolean; saldo?: number; pedidos?: Pedido[] };

const TEXTO = {
  pt: {
    titulo: "Imagens",
    sub: "Descreva a imagem ou envie uma foto para editar. Nano Banana, do Google.",
    saldo: (n: number) => `${n} créditos`,
    comprar: "Mais créditos",
    caixa: "Ex.: foto de produto de um perfume em pedra clara, luz suave do fim da tarde",
    caixaEditar: "O que mudar na foto? Ex.: troque o fundo por uma praia ao pôr do sol",
    fotos: "Fotos para editar",
    addFoto: "Enviar foto",
    modelo: "Modelo",
    formato: "Formato",
    resolucao: "Resolução",
    quantidade: "Quantidade",
    gerar: "Gerar",
    editar: "Editar",
    gerando: "Gerando…",
    baixar: "Baixar",
    usar: "Editar esta",
    vazio: "Suas imagens aparecem aqui.",
    demo: "Modo demonstração: o gerador ainda não foi ligado ao fal.ai, então nada é gerado nem cobrado.",
    entrar: "Entre na sua conta para gerar imagens.",
    entrarBotao: "Entrar",
    creditos: "créditos",
    erros: {
      sem_creditos: "Créditos insuficientes para este pedido.",
      imagem_grande: "Foto muito grande. Use uma de até 3 MB.",
      imagem_invalida: "Envie fotos em PNG, JPG ou WEBP.",
      devagar: "Muitos pedidos seguidos. Espere alguns minutos.",
      bloqueado: "Este pedido não pode ser feito.",
      envio: "Não deu para gerar agora. Os créditos voltaram para você.",
      geral: "Algo deu errado. Tente de novo.",
    } as Record<string, string>,
  },
  en: {
    titulo: "Images",
    sub: "Describe the image or upload a photo to edit. Nano Banana, by Google.",
    saldo: (n: number) => `${n} credits`,
    comprar: "More credits",
    caixa: "E.g. product photo of a perfume on light stone, soft late-afternoon light",
    caixaEditar: "What should change? E.g. swap the background for a beach at sunset",
    fotos: "Photos to edit",
    addFoto: "Upload photo",
    modelo: "Model",
    formato: "Format",
    resolucao: "Resolution",
    quantidade: "Quantity",
    gerar: "Generate",
    editar: "Edit",
    gerando: "Generating…",
    baixar: "Download",
    usar: "Edit this one",
    vazio: "Your images show up here.",
    demo: "Demo mode: the generator isn't connected to fal.ai yet, so nothing is generated or charged.",
    entrar: "Sign in to generate images.",
    entrarBotao: "Sign in",
    creditos: "credits",
    erros: {
      sem_creditos: "Not enough credits for this request.",
      imagem_grande: "Photo too large. Use one up to 3 MB.",
      imagem_invalida: "Upload PNG, JPG or WEBP photos.",
      devagar: "Too many requests in a row. Wait a few minutes.",
      bloqueado: "This request can't be made.",
      envio: "Couldn't generate right now. Your credits were returned.",
      geral: "Something went wrong. Try again.",
    } as Record<string, string>,
  },
};

const PROPORCAO: Record<string, string> = { "1:1": "1/1", "16:9": "16/9", "9:16": "9/16", "4:5": "4/5", "3:4": "3/4", "4:3": "4/3" };

const chip = (ativo: boolean) =>
  `rounded-full border px-3 py-1.5 text-xs transition-colors ${ativo ? "border-primary bg-primary/15 text-text" : "border-line text-muted hover:border-line-strong hover:text-text"}`;

/**
 * Tela de imagens do app (/app/imagens): pedido, fotos para editar (até 3), modelo, formato, resolução e quantidade,
 * com o custo em créditos no botão. Embaixo, o histórico com baixar e "editar esta" (vira referência do próximo pedido).
 */
export default function Imagens() {
  const lang = useIdioma();
  const t = TEXTO[lang];
  const [estado, setEstado] = useState<Estado | null>(null);
  const [pedido, setPedido] = useState("");
  const [modelo, setModelo] = useState<ModeloImagemId>("nano-banana-pro");
  const [formato, setFormato] = useState<FormatoImagem>("1:1");
  const [resolucao, setResolucao] = useState<Resolucao>("1K");
  const [quantidade, setQuantidade] = useState(2);
  const [refs, setRefs] = useState<string[]>([]);
  const [ocupado, setOcupado] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const arquivo = useRef<HTMLInputElement>(null);

  const m = modeloImagem(modelo)!;
  const res = m.resolucoes.includes(resolucao) ? resolucao : "1K";
  const custo = creditosDaImagem(m, quantidade, res);
  const editar = refs.length > 0;

  const carregar = useCallback(async () => {
    try {
      setEstado((await (await fetch("/api/studio/imagem", { cache: "no-store" })).json()) as Estado);
    } catch {
      setEstado({ logado: false, demo: true });
    }
  }, []);
  useEffect(() => {
    carregar();
  }, [carregar]);

  async function addFotos(fs: FileList | null) {
    if (!fs) return;
    setErro(null);
    const novas: string[] = [];
    for (const f of Array.from(fs).slice(0, MAX_REFERENCIAS - refs.length)) {
      if (!/^image\/(png|jpe?g|webp)$/.test(f.type)) {
        setErro(t.erros.imagem_invalida);
        continue;
      }
      const d = await reduzirFoto(f, 1536);
      if (d.length > LIMITE_IMAGEM_BYTES * 1.37) {
        setErro(t.erros.imagem_grande);
        continue;
      }
      novas.push(d);
    }
    setRefs((r) => [...r, ...novas].slice(0, MAX_REFERENCIAS));
  }

  async function usarComoReferencia(url: string) {
    try {
      const blob = await (await fetch(url)).blob();
      const d = await reduzirFoto(blob, 1536);
      setRefs((r) => [...r, d].slice(-MAX_REFERENCIAS));
      window.scrollTo({ top: 0, behavior: "smooth" });
    } catch {
      setErro(t.erros.geral);
    }
  }

  async function gerar() {
    if (pedido.trim().length < 3 || ocupado) return;
    setOcupado(true);
    setErro(null);
    try {
      const r = await fetch("/api/studio/imagem", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ pedido: pedido.trim(), modelo, formato, resolucao: res, quantidade, referencias: refs, lang }),
      });
      const j = await r.json().catch(() => ({}));
      if (j.demo) {
        setErro(t.demo);
      } else if (!r.ok) {
        setErro(t.erros[j.erro as string] ?? (r.status === 451 || r.status === 422 ? t.erros.bloqueado : t.erros.geral));
        if (typeof j.saldo === "number") setEstado((e) => (e ? { ...e, saldo: j.saldo } : e));
      } else {
        setEstado((e) => (e ? { ...e, saldo: j.saldo, pedidos: [j.pedido as Pedido, ...(e.pedidos ?? [])] } : e));
        setRefs([]);
      }
    } catch {
      setErro(t.erros.geral);
    } finally {
      setOcupado(false);
    }
  }

  const logado = estado?.logado;

  return (
    <div className="mx-auto max-w-5xl px-4 py-8 sm:px-6">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">{t.titulo}</h1>
          <p className="mt-1 text-sm text-muted">{t.sub}</p>
        </div>
        {logado && typeof estado?.saldo === "number" && (
          <div className="flex items-center gap-2 text-sm">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-line px-3 py-1.5">
              <Coins size={14} className="text-sky" /> {t.saldo(estado.saldo)}
            </span>
            <Link href="/app/upgrade" className="rounded-full bg-primary/15 px-3 py-1.5 text-primary hover:bg-primary/25">
              {t.comprar}
            </Link>
          </div>
        )}
      </header>

      {estado?.demo && <p className="mt-4 rounded-xl border border-sky/30 bg-sky/10 px-4 py-3 text-sm">{t.demo}</p>}

      {/* Pedido */}
      <div className="mt-6 rounded-3xl border border-line bg-surface p-4 shadow-elev sm:p-5">
        {refs.length > 0 && (
          <div className="mb-3">
            <p className="mb-2 text-xs text-muted">{t.fotos}</p>
            <ul className="flex flex-wrap gap-2">
              {refs.map((r, i) => (
                <li key={i} className="relative">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={r} alt="" className="h-20 w-20 rounded-xl object-cover ring-1 ring-line" />
                  <button
                    type="button"
                    onClick={() => setRefs((x) => x.filter((_, j) => j !== i))}
                    aria-label="Remover"
                    className="absolute -right-1.5 -top-1.5 grid h-6 w-6 place-items-center rounded-full bg-bg text-muted ring-1 ring-line hover:text-text"
                  >
                    <X size={12} />
                  </button>
                </li>
              ))}
            </ul>
          </div>
        )}
        <div className="flex items-start gap-2">
          <Sparkles size={18} className="mt-2.5 shrink-0 text-sky" aria-hidden="true" />
          <textarea
            value={pedido}
            onChange={(e) => setPedido(e.target.value.slice(0, LIMITE_PEDIDO))}
            onKeyDown={(e) => {
              if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) gerar();
            }}
            rows={3}
            placeholder={editar ? t.caixaEditar : t.caixa}
            aria-label={editar ? t.caixaEditar : t.caixa}
            className="min-h-[84px] w-full resize-y bg-transparent py-2 text-[15px] outline-none placeholder:text-muted"
          />
          <BotaoVoz onTexto={(x) => setPedido((v) => juntarTexto(v, x).slice(0, LIMITE_PEDIDO))} className="mt-1 shrink-0" tamanho={17} />
        </div>

        <div className="mt-3 grid gap-4 border-t border-line pt-4 sm:grid-cols-2 lg:grid-cols-4">
          <fieldset>
            <legend className="mb-2 text-xs text-muted">{t.modelo}</legend>
            <div className="flex flex-wrap gap-1.5">
              {MODELOS_IMAGEM.map((x) => (
                <button key={x.id} type="button" aria-pressed={modelo === x.id} title={x.desc[lang]} onClick={() => setModelo(x.id)} className={`${chip(modelo === x.id)} inline-flex items-center gap-1.5`}>
                  {/* eslint-disable-next-line @next/next/no-img-element */}<img src={logoDaIaStudio(x.id)} alt="" width={14} height={14} className="shrink-0" />
                  {x.nome}
                </button>
              ))}
            </div>
            <p className="mt-1.5 text-[11px] leading-snug text-muted">{m.desc[lang]}</p>
          </fieldset>
          <fieldset>
            <legend className="mb-2 text-xs text-muted">{t.formato}</legend>
            <div className="flex flex-wrap gap-1.5">
              {FORMATOS_IMAGEM.map((f) => (
                <button key={f} type="button" aria-pressed={formato === f} onClick={() => setFormato(f)} className={chip(formato === f)}>
                  {f}
                </button>
              ))}
            </div>
          </fieldset>
          <fieldset>
            <legend className="mb-2 text-xs text-muted">{t.resolucao}</legend>
            <div className="flex flex-wrap gap-1.5">
              {(["1K", "2K", "4K"] as Resolucao[]).map((r) => (
                <button key={r} type="button" disabled={!m.resolucoes.includes(r)} aria-pressed={res === r} onClick={() => setResolucao(r)} className={`${chip(res === r)} disabled:opacity-30`}>
                  {r}
                </button>
              ))}
            </div>
          </fieldset>
          <fieldset>
            <legend className="mb-2 text-xs text-muted">{t.quantidade}</legend>
            <div className="flex flex-wrap gap-1.5">
              {Array.from({ length: MAX_IMAGENS_POR_PEDIDO }, (_, i) => i + 1).map((n) => (
                <button key={n} type="button" aria-pressed={quantidade === n} onClick={() => setQuantidade(n)} className={chip(quantidade === n)}>
                  {n}
                </button>
              ))}
            </div>
          </fieldset>
        </div>

        <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
          <div>
            <input ref={arquivo} type="file" accept="image/png,image/jpeg,image/webp" multiple hidden onChange={(e) => addFotos(e.target.files).finally(() => (e.target.value = ""))} />
            <button
              type="button"
              disabled={refs.length >= MAX_REFERENCIAS}
              onClick={() => arquivo.current?.click()}
              className="inline-flex h-10 items-center gap-2 rounded-full border border-line px-4 text-sm text-muted hover:border-line-strong hover:text-text disabled:opacity-40"
            >
              <ImagePlus size={16} /> {t.addFoto}
            </button>
          </div>
          {logado === false ? (
            <div className="flex items-center gap-3 text-sm text-muted">
              {t.entrar}
              <Link href="/login?next=/app/imagens" className="inline-flex h-10 items-center rounded-full bg-primary px-5 font-medium text-white">
                {t.entrarBotao}
              </Link>
            </div>
          ) : (
            <button
              type="button"
              onClick={gerar}
              disabled={ocupado || pedido.trim().length < 3}
              className="inline-flex h-11 items-center gap-2 rounded-full bg-aura-gradient px-6 font-medium text-white shadow-glow hover:brightness-110 disabled:opacity-50"
            >
              {ocupado ? <Loader2 size={16} className="animate-spin" /> : editar ? <PencilLine size={16} /> : <ArrowUp size={16} />}
              {ocupado ? t.gerando : editar ? t.editar : t.gerar}
              <span className="inline-flex items-center gap-1 rounded-full bg-white/20 px-2 py-0.5 text-xs">
                <Coins size={12} /> {custo}
              </span>
            </button>
          )}
        </div>
        {erro && <p className="mt-3 text-sm text-sky" role="status">{erro}</p>}
      </div>

      {/* Histórico */}
      <section className="mt-8 space-y-8" aria-live="polite">
        {ocupado && (
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            {Array.from({ length: quantidade }, (_, i) => (
              <div key={i} className="animate-pulse rounded-2xl bg-ink/[0.06]" style={{ aspectRatio: PROPORCAO[formato] }} />
            ))}
          </div>
        )}
        {(estado?.pedidos ?? []).map((p) => (
          <article key={p.id}>
            <p className="text-sm text-text">{p.pedido}</p>
            <p className="mt-0.5 text-xs text-muted">
              {modeloImagem(p.modelo)?.nome ?? p.modelo} · {p.formato} · {p.resolucao} · {p.creditos} {t.creditos}
            </p>
            <ul className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-4">
              {p.imagens.map((src, i) => (
                <li key={src} className="group relative overflow-hidden rounded-2xl bg-ink/[0.04] ring-1 ring-line" style={{ aspectRatio: PROPORCAO[p.formato] ?? "1/1" }}>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={src} alt={`${p.pedido} (${i + 1})`} loading="lazy" className="h-full w-full object-cover" />
                  <div className="absolute inset-x-2 bottom-2 flex gap-1.5 opacity-100 transition-opacity sm:opacity-0 sm:group-hover:opacity-100">
                    <a href={src} download className="inline-flex flex-1 items-center justify-center gap-1 rounded-full bg-black/60 px-2 py-1.5 text-[11px] text-white backdrop-blur hover:bg-black/75">
                      <Download size={12} /> {t.baixar}
                    </a>
                    <button type="button" onClick={() => usarComoReferencia(src)} className="inline-flex flex-1 items-center justify-center gap-1 rounded-full bg-black/60 px-2 py-1.5 text-[11px] text-white backdrop-blur hover:bg-black/75">
                      <PencilLine size={12} /> {t.usar}
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          </article>
        ))}
        {logado && !ocupado && (estado?.pedidos ?? []).length === 0 && <p className="py-10 text-center text-sm text-muted">{t.vazio}</p>}
      </section>
    </div>
  );
}
