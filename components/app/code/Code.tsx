"use client";

import BotaoVoz from "@/components/app/BotaoVoz";
import { juntarTexto } from "@/lib/use-voz";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  ArrowUp, Check, ChevronDown, Code2, Copy, Database, Download, ExternalLink, FileCode2, FileText, Files, Folder, FolderOpen, Globe, Loader2,
  Monitor, MessageSquare, Pencil, Plus, RefreshCw, RotateCcw, Smartphone, Square, Trash2, X,
} from "lucide-react";
import { useIdioma } from "@/components/app/Idioma";
import { avisarUso } from "@/components/app/Plano";
import { AuraCore } from "@/components/brand/AuraMark";
import {
  aplicar, arvore, IDEIAS, lerResposta, paginaInicial, type Arquivos, type MensagemCode, type No, type ProjetoCode,
} from "@/lib/code";
import { TEXTO_CODE, type TextoCode } from "./texto";

type Resumo = { id: string; nome: string; atualizado: string; slug: string | null };
type Aba = "previa" | "codigo" | "dados";
type Salvo = "salvo" | "salvando" | "erro";
type Gerando = { texto: string; ctrl: AbortController } | null;

const nomeDoPedido = (p: string) => {
  const t = p.replace(/\s+/g, " ").trim();
  const m = t.match(/(?:para|for)\s+(?:a|o|the|my|minha|meu)?\s*([^,.:;]{3,40})/i);
  return (m?.[1] ?? t.split(" ").slice(0, 5).join(" ")).slice(0, 40).replace(/^./, (c) => c.toUpperCase());
};

/**
 * Sem banco (vitrine na Vercel), os projetos e os registros do Aura Dados ficam no navegador: cada servidor da Vercel
 * tem a própria memória, então guardar no servidor faria o projeto "sumir" entre um pedido e outro.
 */
const NO_NAVEGADOR = "aura-code-local";
const navegador = {
  todos(): Record<string, ProjetoCode> {
    try {
      return JSON.parse(localStorage.getItem(NO_NAVEGADOR) ?? "{}");
    } catch {
      return {};
    }
  },
  gravar(p: ProjetoCode) {
    const t = navegador.todos();
    t[p.id] = { ...p, conversa: p.conversa.map(({ antes: _a, ...m }) => m) };
    try {
      localStorage.setItem(NO_NAVEGADOR, JSON.stringify(t));
      return true;
    } catch {
      return false;
    }
  },
  apagar(id: string) {
    const t = navegador.todos();
    delete t[id];
    try {
      localStorage.setItem(NO_NAVEGADOR, JSON.stringify(t));
      localStorage.removeItem(`aura-code-dados:${id}`);
    } catch {}
  },
  lista(): Resumo[] {
    return Object.values(navegador.todos())
      .sort((a, b) => b.atualizado.localeCompare(a.atualizado))
      .map((p) => ({ id: p.id, nome: p.nome, atualizado: p.atualizado, slug: null }));
  },
  dados(id: string): Record<string, Record<string, unknown>[]> {
    try {
      return JSON.parse(localStorage.getItem(`aura-code-dados:${id}`) ?? "{}");
    } catch {
      return {};
    }
  },
  gravarDados(id: string, d: Record<string, Record<string, unknown>[]>) {
    localStorage.setItem(`aura-code-dados:${id}`, JSON.stringify(d));
  },
};

/** Responde aos pedidos do Aura Dados da prévia quando os registros ficam no navegador. */
function dadosNoNavegador(id: string, m: { op: string; c?: string; id?: string; d?: unknown }) {
  const c = String(m.c ?? "");
  if (!/^[a-z0-9_-]{1,40}$/.test(c)) throw new Error("Nome de coleção inválido");
  const todos = navegador.dados(id);
  const itens = todos[c] ?? [];
  const agora = new Date().toISOString();
  const limpo = (d: unknown) => {
    if (!d || typeof d !== "object" || Array.isArray(d)) throw new Error("Envie um objeto");
    if (JSON.stringify(d).length > 8000) throw new Error("Registro grande demais");
    const { id: _i, criado: _c, atualizado: _a, ...resto } = d as Record<string, unknown>;
    return resto;
  };
  if (m.op === "listar") return itens;
  if (m.op === "adicionar") {
    if (itens.length >= 2000) throw new Error("Coleção cheia");
    const item = { ...limpo(m.d), id: crypto.randomUUID(), criado: agora, atualizado: agora };
    navegador.gravarDados(id, { ...todos, [c]: [item, ...itens] });
    return item;
  }
  const i = itens.findIndex((x) => x.id === m.id);
  if (i < 0) throw new Error("Registro não encontrado");
  if (m.op === "atualizar") {
    const item = { ...itens[i], ...limpo(m.d), atualizado: agora };
    navegador.gravarDados(id, { ...todos, [c]: itens.map((x, k) => (k === i ? item : x)) });
    return item;
  }
  if (m.op === "apagar") {
    navegador.gravarDados(id, { ...todos, [c]: itens.filter((_, k) => k !== i) });
    return true;
  }
  throw new Error("Operação desconhecida");
}

/** Coleções do Aura Dados usadas no código (Aura.dados("pedidos")…). */
const colecoesDe = (a: Arquivos) => [...new Set(Object.values(a).flatMap((c) => [...c.matchAll(/Aura\.dados\(\s*["'`]([a-z0-9_-]{1,40})["'`]/g)].map((m) => m[1])))].sort();

/**
 * Aura Code: um ambiente no estilo do VS Code em que, no lugar do editor, fica a conversa com a IA.
 * Explorador de arquivos à esquerda, conversa no meio, prévia/código/dados à direita e a barra de status azul embaixo.
 * A prévia é o rascunho salvo, servido isolado em /s/r_<chave>/ (por isso salva antes de recarregar).
 */
export default function Code() {
  const lang = useIdioma();
  const t = TEXTO_CODE[lang];

  const [lista, setLista] = useState<Resumo[]>([]);
  const [logado, setLogado] = useState(true);
  const [demo, setDemo] = useState(false);
  const [projeto, setProjeto] = useState<ProjetoCode | null>(null);
  const [arquivos, setArquivos] = useState<Arquivos>({});
  const [conversa, setConversa] = useState<MensagemCode[]>([]);
  const [aberto, setAberto] = useState<string | null>(null);
  const [aba, setAba] = useState<Aba>("previa");
  const [abaCel, setAbaCel] = useState<"conversa" | "previa" | "arquivos">("conversa");
  const [pagina, setPagina] = useState<string | null>(null);
  const [versao, setVersao] = useState(0);
  const [celular, setCelular] = useState(false);
  const [salvo, setSalvo] = useState<Salvo>("salvo");
  const [gerando, setGerando] = useState<Gerando>(null);
  const [pedido, setPedido] = useState("");
  const [aviso, setAviso] = useState<{ texto: string; planos?: boolean; entrar?: boolean } | null>(null);
  const [modelo, setModelo] = useState<string | null>(null);
  const [explorador, setExplorador] = useState(true);
  const [menuProjetos, setMenuProjetos] = useState(false);
  const [publicarAberto, setPublicarAberto] = useState(false);
  const [semBanco, setSemBanco] = useState(false);
  const local = useRef(false);

  // ---------- carregar ----------
  const carregarLista = useCallback(async () => {
    try {
      const j = (await (await fetch("/api/code/projetos", { cache: "no-store" })).json()) as { logado: boolean; demo?: boolean; semBanco?: boolean; projetos: Resumo[] };
      setLogado(j.logado);
      setDemo(Boolean(j.demo));
      local.current = Boolean(j.semBanco);
      setSemBanco(local.current);
      const ps = local.current ? navegador.lista() : j.projetos ?? [];
      setLista(ps);
      return ps;
    } catch {
      return [];
    }
  }, []);

  const abrirProjeto = useCallback(async (id: string) => {
    let p: ProjetoCode | undefined;
    if (local.current) p = navegador.todos()[id];
    else {
      const r = await fetch(`/api/code/projetos/${id}`, { cache: "no-store" });
      if (r.ok) p = ((await r.json()) as { projeto: ProjetoCode }).projeto;
    }
    if (!p) return;
    setProjeto(p);
    setArquivos(p.arquivos);
    setConversa(p.conversa);
    setAberto(paginaInicial(p.arquivos));
    setPagina(paginaInicial(p.arquivos));
    setVersao((v) => v + 1);
    setSalvo("salvo");
    try {
      localStorage.setItem("aura-code-ultimo", id);
    } catch {}
  }, []);

  useEffect(() => {
    carregarLista().then((ps) => {
      let ultimo: string | null = null;
      try {
        ultimo = localStorage.getItem("aura-code-ultimo");
      } catch {}
      const alvo = ps.find((p) => p.id === ultimo) ?? ps[0];
      if (alvo) abrirProjeto(alvo.id);
    });
  }, [carregarLista, abrirProjeto]);

  // ---------- salvar ----------
  const salvar = useCallback(async (id: string, mudar: { arquivos?: Arquivos; conversa?: MensagemCode[]; nome?: string }) => {
    setSalvo("salvando");
    if (local.current) {
      const atual = navegador.todos()[id];
      const atualizado = new Date().toISOString();
      const ok = Boolean(atual) && navegador.gravar({ ...atual!, ...mudar, atualizado });
      setSalvo(ok ? "salvo" : "erro");
      if (ok) {
        setProjeto((p) => (p && p.id === id ? { ...p, atualizado, ...(mudar.nome ? { nome: mudar.nome } : {}) } : p));
        setLista(navegador.lista());
      }
      return ok;
    }
    const corpo = { ...mudar, conversa: mudar.conversa?.map(({ antes: _a, ...m }) => m) };
    try {
      const r = await fetch(`/api/code/projetos/${id}`, { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify(corpo) });
      setSalvo(r.ok ? "salvo" : "erro");
      if (r.ok) {
        const j = (await r.json()) as { atualizado: string };
        setProjeto((p) => (p && p.id === id ? { ...p, atualizado: j.atualizado, ...(mudar.nome ? { nome: mudar.nome } : {}) } : p));
      }
      return r.ok;
    } catch {
      setSalvo("erro");
      return false;
    }
  }, []);

  const criarProjeto = useCallback(
    async (nome: string): Promise<ProjetoCode | null> => {
      let r: Response | null = null;
      let j: { projeto?: ProjetoCode; erro?: string } = {};
      if (local.current) {
        const agora = new Date().toISOString();
        j.projeto = { id: crypto.randomUUID(), nome: nome.slice(0, 80) || "Projeto", arquivos: {}, conversa: [], chave: "", slug: null, publicadoEm: null, atualizado: agora };
        if (Object.keys(navegador.todos()).length >= 3) j = { erro: "limite_projetos" };
        else if (!navegador.gravar(j.projeto)) j = { erro: "falha" };
      } else {
        r = await fetch("/api/code/projetos", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ nome }) });
        j = (await r.json().catch(() => ({}))) as { projeto?: ProjetoCode; erro?: string };
      }
      if ((r && !r.ok) || !j.projeto) {
        mostrarErro(j.erro ?? "falha");
        return null;
      }
      setProjeto(j.projeto);
      setArquivos({});
      setConversa([]);
      setAberto(null);
      setPagina(null);
      setLista((l) => [{ id: j.projeto!.id, nome: j.projeto!.nome, atualizado: j.projeto!.atualizado, slug: null }, ...l]);
      try {
        localStorage.setItem("aura-code-ultimo", j.projeto.id);
      } catch {}
      return j.projeto;
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [],
  );

  function mostrarErro(code: string) {
    const texto = t.erros[code] ?? t.erros.falha;
    setAviso({ texto, planos: ["daily_limit", "monthly_limit", "limite_projetos"].includes(code), entrar: code === "conta" });
  }

  // ---------- conversar ----------
  async function enviar(texto?: string) {
    const p = (texto ?? pedido).trim();
    if (!p || gerando) return;
    if (!logado && !demo) {
      mostrarErro("conta");
      return;
    }
    setAviso(null);
    let proj = projeto;
    if (!proj) {
      proj = await criarProjeto(nomeDoPedido(p));
      if (!proj) return;
    }
    const minha: MensagemCode = { papel: "voce", texto: p, quando: new Date().toISOString() };
    const antes = arquivos;
    const historico = [...conversa, minha];
    setConversa(historico);
    setPedido("");
    setAbaCel("conversa");
    const ctrl = new AbortController();
    setGerando({ texto: "", ctrl });

    let acumulado = "";
    let terminou = false;
    let codigoErro: string | null = null;
    try {
      const r = await fetch("/api/code/ia", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ pedido: p, arquivos: antes, conversa: conversa.map((m) => ({ papel: m.papel, texto: m.texto })), lang, aberto }),
        signal: ctrl.signal,
      });
      if (!r.ok || !r.body) {
        const j = (await r.json().catch(() => ({}))) as { erro?: string };
        codigoErro = j.erro ?? "falha";
      } else {
        const leitor = r.body.getReader();
        const dec = new TextDecoder();
        let resto = "";
        for (;;) {
          const { done, value } = await leitor.read();
          if (done) break;
          resto += dec.decode(value, { stream: true });
          const linhas = resto.split("\n");
          resto = linhas.pop() ?? "";
          for (const l of linhas) {
            if (!l.trim()) continue;
            const ev = JSON.parse(l) as { t: string; d?: string; code?: string; modelo?: string };
            if (ev.t === "texto" && ev.d) {
              acumulado += ev.d;
              setGerando({ texto: acumulado, ctrl });
            } else if (ev.t === "fim") {
              terminou = true;
              if (ev.modelo) setModelo(ev.modelo);
            } else if (ev.t === "erro") codigoErro = ev.code ?? "falha";
          }
        }
      }
    } catch (e) {
      if ((e as Error).name !== "AbortError") codigoErro = "falha";
    }
    setGerando(null);
    avisarUso();

    const resposta = lerResposta(acumulado);
    const temMudanca = Object.keys(resposta.arquivos).length > 0 || resposta.apagar.length > 0;
    if (!terminou || codigoErro) {
      if (codigoErro && codigoErro !== "stopped") mostrarErro(codigoErro);
      const nota: MensagemCode = { papel: "aura", texto: codigoErro ? t.erros[codigoErro] ?? t.erros.falha : t.cortada, quando: new Date().toISOString(), erro: true };
      const c = [...historico, nota];
      setConversa(c);
      salvar(proj.id, { conversa: c });
      return;
    }
    const novos = temMudanca ? aplicar(antes, resposta) : antes;
    const msg: MensagemCode = {
      papel: "aura",
      texto: resposta.mensagem || t.vazioResposta,
      mudou: Object.keys(resposta.arquivos),
      apagou: resposta.apagar,
      antes: temMudanca ? antes : undefined,
      quando: new Date().toISOString(),
    };
    const c = [...historico, msg];
    setConversa(c);
    if (temMudanca) {
      setArquivos(novos);
      const inicio = paginaInicial(novos);
      if (!pagina || !novos[pagina]) setPagina(inicio);
      if (!aberto || !novos[aberto]) setAberto(Object.keys(resposta.arquivos)[0] ?? inicio);
    }
    await salvar(proj.id, temMudanca ? { arquivos: novos, conversa: c } : { conversa: c });
    if (temMudanca) setVersao((v) => v + 1);
  }

  async function voltarVersao(i: number) {
    const m = conversa[i];
    if (!m?.antes || !projeto || gerando) return;
    const nota: MensagemCode = { papel: "aura", texto: t.voltou, quando: new Date().toISOString() };
    const c = [...conversa, nota];
    setArquivos(m.antes);
    setConversa(c);
    if (pagina && !m.antes[pagina]) setPagina(paginaInicial(m.antes));
    if (aberto && !m.antes[aberto]) setAberto(paginaInicial(m.antes));
    await salvar(projeto.id, { arquivos: m.antes, conversa: c });
    setVersao((v) => v + 1);
  }

  async function salvarMao(caminho: string, conteudo: string) {
    if (!projeto) return;
    const novos = { ...arquivos, [caminho]: conteudo };
    setArquivos(novos);
    await salvar(projeto.id, { arquivos: novos });
    setVersao((v) => v + 1);
  }

  async function baixarZip() {
    const { default: JSZip } = await import("jszip");
    const zip = new JSZip();
    for (const [c, v] of Object.entries(arquivos)) zip.file(c, v);
    const blob = await zip.generateAsync({ type: "blob" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `${(projeto?.nome ?? "projeto").replace(/[^\w\-À-ú ]+/g, "").trim() || "projeto"}.zip`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 2_000);
  }

  async function renomear(nome: string) {
    if (!projeto || !nome.trim()) return;
    const n = nome.trim().slice(0, 80);
    setLista((l) => l.map((p) => (p.id === projeto.id ? { ...p, nome: n } : p)));
    await salvar(projeto.id, { nome: n });
  }

  async function apagarProjeto(id: string) {
    if (local.current) navegador.apagar(id);
    else await fetch(`/api/code/projetos/${id}`, { method: "DELETE" });
    const resto = lista.filter((p) => p.id !== id);
    setLista(resto);
    if (projeto?.id === id) {
      setProjeto(null);
      setArquivos({});
      setConversa([]);
      setAberto(null);
      setPagina(null);
      if (resto[0]) abrirProjeto(resto[0].id);
    }
  }

  async function novoProjeto() {
    setMenuProjetos(false);
    setProjeto(null);
    setArquivos({});
    setConversa([]);
    setAberto(null);
    setPagina(null);
    setAviso(null);
  }

  // ---------- derivados ----------
  const vivo = useMemo(() => (gerando ? lerResposta(gerando.texto) : null), [gerando]);
  const qtd = Object.keys(arquivos).length;
  const paginas = Object.keys(arquivos).filter((c) => c.endsWith(".html")).sort();
  const colecoes = useMemo(() => colecoesDe(arquivos), [arquivos]);
  const temPrevia = Boolean(projeto && pagina && arquivos[pagina]);
  const srcPrevia = temPrevia && !semBanco ? `/s/r_${projeto!.chave}/${pagina}?v=${versao}` : null;
  const [versaoDados, setVersaoDados] = useState(0);
  const desatualizado = Boolean(projeto?.publicadoEm && projeto.atualizado > projeto.publicadoEm);
  // Durante a escrita, a aba Código mostra o arquivo sendo escrito.
  const codigoAoVivo = useMemo(() => {
    if (!gerando || !vivo?.escrevendo) return null;
    const i = gerando.texto.lastIndexOf(`<arquivo caminho="${vivo.escrevendo}">`);
    return { caminho: vivo.escrevendo, conteudo: gerando.texto.slice(i).replace(/^<arquivo caminho="[^"]+">\n?/, "") };
  }, [gerando, vivo]);

  const painelConversa = (
    <Conversa
      t={t}
      lang={lang}
      conversa={conversa}
      vivo={vivo}
      gerando={Boolean(gerando)}
      pedido={pedido}
      setPedido={setPedido}
      enviar={enviar}
      parar={() => gerando?.ctrl.abort()}
      voltar={voltarVersao}
      abrirArquivo={(c) => {
        setAberto(c);
        setAba("codigo");
        setAbaCel("arquivos");
      }}
      vazio={!projeto || (qtd === 0 && conversa.length === 0)}
      aviso={aviso}
      fecharAviso={() => setAviso(null)}
      demo={demo}
    />
  );

  const painelDireito = (
    <div className="flex h-full min-h-0 flex-col">
      <div className="flex h-10 shrink-0 items-center gap-1 border-b border-line bg-elevated px-2">
        {(["previa", "codigo", "dados"] as Aba[]).map((a) => (
          <button
            key={a}
            type="button"
            onClick={() => setAba(a)}
            className={`flex h-full items-center gap-1.5 border-b-2 px-3 text-[13px] transition-colors ${aba === a ? "border-primary text-text" : "border-transparent text-muted hover:text-text"}`}
          >
            {a === "previa" ? <Globe size={14} /> : a === "codigo" ? <Code2 size={14} /> : <Database size={14} />}
            {a === "previa" ? t.previa : a === "codigo" ? t.codigo : t.dados}
          </button>
        ))}
        {aba === "previa" && temPrevia && (
          <div className="ml-auto flex items-center gap-1">
            {paginas.length > 1 && (
              <select value={pagina ?? ""} onChange={(e) => setPagina(e.target.value)} aria-label={t.pagina} className="h-7 rounded-md border border-line bg-bg px-2 text-xs">
                {paginas.map((p) => (
                  <option key={p}>{p}</option>
                ))}
              </select>
            )}
            <IconeBotao rotulo={t.computador} ativo={!celular} onClick={() => setCelular(false)}>
              <Monitor size={14} />
            </IconeBotao>
            <IconeBotao rotulo={t.celular} ativo={celular} onClick={() => setCelular(true)}>
              <Smartphone size={14} />
            </IconeBotao>
            <IconeBotao rotulo={t.recarregar} onClick={() => setVersao((v) => v + 1)}>
              <RefreshCw size={14} />
            </IconeBotao>
            {srcPrevia && (
              <a href={srcPrevia} target="_blank" rel="noopener" title={t.novaAba} aria-label={t.novaAba} className="grid h-7 w-7 place-items-center rounded-md text-muted hover:bg-ink/5 hover:text-text">
                <ExternalLink size={14} />
              </a>
            )}
          </div>
        )}
      </div>
      <div className="relative min-h-0 flex-1 bg-bg">
        {aba === "previa" &&
          (temPrevia ? (
            <div className={`h-full ${celular ? "grid place-items-center overflow-auto p-4" : ""}`}>
              {semBanco ? (
                <PreviaNoNavegador
                  titulo={t.previa}
                  projetoId={projeto!.id}
                  arquivos={arquivos}
                  pagina={pagina!}
                  versao={versao}
                  className={celular ? "h-[700px] max-h-full w-[375px] rounded-[28px] border-[6px] border-ink/80 bg-white shadow-elev" : "h-full w-full bg-white"}
                  mudarPagina={setPagina}
                  mudouDados={() => setVersaoDados((v) => v + 1)}
                />
              ) : (
              <iframe
                key={srcPrevia ?? ""}
                src={srcPrevia ?? undefined}
                title={t.previa}
                sandbox="allow-scripts allow-forms allow-popups allow-popups-to-escape-sandbox allow-modals allow-downloads"
                className={celular ? "h-[700px] max-h-full w-[375px] rounded-[28px] border-[6px] border-ink/80 bg-white shadow-elev" : "h-full w-full bg-white"}
              />
              )}
            </div>
          ) : (
            <Vazio icone={<Globe size={22} />} texto={gerando ? t.pensando : t.previaVazia} girando={Boolean(gerando)} />
          ))}
        {aba === "codigo" && (
          <VisorCodigo
            t={t}
            caminho={codigoAoVivo?.caminho ?? aberto}
            conteudo={codigoAoVivo ? codigoAoVivo.conteudo : aberto ? arquivos[aberto] ?? null : null}
            aoVivo={Boolean(codigoAoVivo)}
            salvar={salvarMao}
          />
        )}
        {aba === "dados" && <PainelDados t={t} chave={semBanco ? null : projeto?.chave ?? null} localId={semBanco ? projeto?.id ?? null : null} colecoes={colecoes} versao={versao + versaoDados} />}
      </div>
    </div>
  );

  return (
    <div className="flex h-full min-h-0 flex-col bg-bg">
      {/* Barra de cima */}
      <div className="relative flex h-12 shrink-0 items-center gap-2 border-b border-line bg-elevated px-3">
        <span className="hidden items-center gap-2 pr-1 text-sm font-semibold sm:flex">
          <span className="grid h-7 w-7 place-items-center rounded-lg bg-aura-gradient text-white">
            <Code2 size={15} />
          </span>
          {t.titulo}
        </span>
        <span className="hidden text-line-strong sm:inline">/</span>
        <SeletorProjeto
          t={t}
          lista={lista}
          atual={projeto}
          aberto={menuProjetos}
          setAberto={setMenuProjetos}
          abrir={(id) => {
            setMenuProjetos(false);
            abrirProjeto(id);
          }}
          novo={novoProjeto}
          renomear={renomear}
          apagar={apagarProjeto}
        />
        <div className="ml-auto flex items-center gap-1.5">
          <button type="button" onClick={baixarZip} disabled={!qtd} className="hidden h-8 items-center gap-1.5 rounded-lg border border-line px-3 text-[13px] text-muted transition-colors hover:text-text disabled:opacity-40 sm:inline-flex">
            <Download size={14} /> {t.baixar}
          </button>
          <div className="relative">
            <button
              type="button"
              onClick={() => setPublicarAberto((v) => !v)}
              disabled={!projeto || !qtd}
              className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-aura-gradient px-3.5 text-[13px] font-medium text-white shadow-glow transition hover:brightness-110 disabled:opacity-40"
            >
              {projeto?.publicadoEm ? <span className="h-2 w-2 rounded-full bg-emerald-300" /> : <Globe size={14} />}
              {projeto?.publicadoEm ? t.publicado : t.publicar}
            </button>
            {publicarAberto && projeto && (
              <Publicar
                t={t}
                projeto={projeto}
                desatualizado={desatualizado}
                fechar={() => setPublicarAberto(false)}
                mudou={(slug, publicadoEm) => {
                  setProjeto((p) => (p ? { ...p, slug, publicadoEm } : p));
                  setLista((l) => l.map((x) => (x.id === projeto.id ? { ...x, slug } : x)));
                }}
                erro={mostrarErro}
                semBanco={semBanco}
              />
            )}
          </div>
        </div>
      </div>

      {/* Abas do celular */}
      <div className="flex shrink-0 border-b border-line bg-elevated lg:hidden">
        {(["conversa", "previa", "arquivos"] as const).map((a) => (
          <button key={a} type="button" onClick={() => setAbaCel(a)} className={`flex-1 border-b-2 py-2.5 text-[13px] ${abaCel === a ? "border-primary font-medium text-text" : "border-transparent text-muted"}`}>
            {a === "conversa" ? t.conversa : a === "previa" ? t.previa : t.explorador}
          </button>
        ))}
      </div>

      {/* Área principal */}
      <div className="flex min-h-0 flex-1">
        {/* Trilho de ícones (como o do VS Code) */}
        <nav className="hidden w-12 shrink-0 flex-col items-center gap-1 border-r border-line bg-elevated py-2 lg:flex" aria-label={t.titulo}>
          <IconeBotao rotulo={t.explorador} ativo={explorador} onClick={() => setExplorador((v) => !v)} grande>
            <Files size={19} />
          </IconeBotao>
          <IconeBotao rotulo={t.previa} ativo={aba === "previa"} onClick={() => setAba("previa")} grande>
            <Globe size={19} />
          </IconeBotao>
          <IconeBotao rotulo={t.codigo} ativo={aba === "codigo"} onClick={() => setAba("codigo")} grande>
            <Code2 size={19} />
          </IconeBotao>
          <IconeBotao rotulo={t.dados} ativo={aba === "dados"} onClick={() => setAba("dados")} grande>
            <Database size={19} />
          </IconeBotao>
        </nav>

        {/* Explorador */}
        {explorador && (
          <aside className={`${abaCel === "arquivos" ? "flex" : "hidden"} w-full shrink-0 flex-col border-r border-line bg-elevated lg:flex lg:w-56`}>
            <p className="flex h-9 shrink-0 items-center justify-between px-3 text-[11px] font-semibold uppercase tracking-wider text-muted">
              {t.explorador}
              <span className="font-normal normal-case tracking-normal">{qtd > 0 && t.arquivos(qtd)}</span>
            </p>
            <div className="min-h-0 flex-1 overflow-y-auto pb-3">
              {qtd === 0 && !vivo ? (
                <p className="px-3 py-2 text-xs leading-relaxed text-muted">{t.vazioArquivos}</p>
              ) : (
                <Arvore
                  nos={arvore({ ...arquivos, ...(vivo?.escrevendo ? { [vivo.escrevendo]: "" } : {}) })}
                  aberto={aberto}
                  escrevendo={vivo?.escrevendo ?? null}
                  mudando={new Set(Object.keys(vivo?.arquivos ?? {}))}
                  abrir={(c) => {
                    setAberto(c);
                    setAba("codigo");
                    if (c.endsWith(".html")) setPagina(c);
                  }}
                />
              )}
            </div>
            {/* No celular, o código aparece embaixo da árvore */}
            {abaCel === "arquivos" && aberto && (
              <div className="h-1/2 border-t border-line lg:hidden">
                <VisorCodigo t={t} caminho={aberto} conteudo={arquivos[aberto] ?? null} aoVivo={false} salvar={salvarMao} />
              </div>
            )}
          </aside>
        )}

        {/* Conversa no lugar do editor */}
        <section className={`${abaCel === "conversa" ? "flex" : "hidden"} min-w-0 flex-1 flex-col lg:flex lg:max-w-[560px] lg:border-r lg:border-line xl:max-w-[620px]`}>{painelConversa}</section>

        {/* Prévia, código e dados */}
        <section className={`${abaCel === "previa" ? "flex" : "hidden"} min-w-0 flex-1 flex-col lg:flex`}>{painelDireito}</section>
      </div>

      {/* Barra de status azul */}
      <footer className="flex h-6 shrink-0 items-center gap-4 bg-[#1d4ed8] px-3 text-[11px] text-white/90">
        <span className="flex items-center gap-1.5 font-medium">
          <Code2 size={12} /> Aura Code
        </span>
        {projeto && <span>{t.arquivos(qtd)}</span>}
        {projeto && (
          <span className="flex items-center gap-1">
            {salvo === "salvando" ? <Loader2 size={11} className="animate-spin" /> : salvo === "salvo" ? <Check size={11} /> : <X size={11} />}
            {salvo === "salvando" ? t.salvando : salvo === "salvo" ? t.salvo : t.naoSalvo}
          </span>
        )}
        {gerando && (
          <span className="flex items-center gap-1">
            <Loader2 size={11} className="animate-spin" /> {vivo?.escrevendo ? t.escrevendo(vivo.escrevendo) : t.pensando}
          </span>
        )}
        <span className="ml-auto hidden sm:inline">{projeto?.publicadoEm ? `● ${t.publicado}${desatualizado ? " *" : ""}` : t.rascunho}</span>
        {modelo && <span className="hidden sm:inline">{t.modelo(modelo)}</span>}
      </footer>
    </div>
  );
}

// ============================================================================================================

function IconeBotao({ rotulo, ativo, onClick, children, grande }: { rotulo: string; ativo?: boolean; onClick: () => void; children: React.ReactNode; grande?: boolean }) {
  return (
    <button
      type="button"
      onClick={onClick}
      title={rotulo}
      aria-label={rotulo}
      aria-pressed={ativo}
      className={`grid place-items-center rounded-md transition-colors ${grande ? "h-10 w-10" : "h-7 w-7"} ${ativo ? "bg-primary/10 text-primary" : "text-muted hover:bg-ink/5 hover:text-text"}`}
    >
      {children}
    </button>
  );
}

function Vazio({ icone, texto, girando }: { icone: React.ReactNode; texto: string; girando?: boolean }) {
  return (
    <div className="grid h-full place-items-center p-6 text-center">
      <div>
        <span className="mx-auto grid h-12 w-12 place-items-center rounded-2xl bg-primary/10 text-primary">{girando ? <Loader2 size={22} className="animate-spin" /> : icone}</span>
        <p className="mx-auto mt-3 max-w-xs text-sm text-muted">{texto}</p>
      </div>
    </div>
  );
}

function iconeArquivo(c: string) {
  if (c.endsWith(".html")) return <FileCode2 size={14} className="shrink-0 text-orange-400" />;
  if (c.endsWith(".css")) return <FileCode2 size={14} className="shrink-0 text-sky" />;
  if (c.endsWith(".js")) return <FileCode2 size={14} className="shrink-0 text-amber-400" />;
  return <FileText size={14} className="shrink-0 text-muted" />;
}

function Arvore({ nos, aberto, escrevendo, mudando, abrir, nivel = 0 }: { nos: No[]; aberto: string | null; escrevendo: string | null; mudando: Set<string>; abrir: (c: string) => void; nivel?: number }) {
  const [fechadas, setFechadas] = useState<Set<string>>(new Set());
  return (
    <ul>
      {nos.map((n) =>
        n.filhos ? (
          <li key={n.caminho}>
            <button
              type="button"
              onClick={() => setFechadas((s) => (s.has(n.caminho) ? new Set([...s].filter((x) => x !== n.caminho)) : new Set([...s, n.caminho])))}
              className="flex w-full items-center gap-1.5 py-1 pr-2 text-left text-[13px] text-text/90 hover:bg-ink/5"
              style={{ paddingLeft: 10 + nivel * 12 }}
            >
              <ChevronDown size={12} className={`shrink-0 text-muted transition-transform ${fechadas.has(n.caminho) ? "-rotate-90" : ""}`} />
              {fechadas.has(n.caminho) ? <Folder size={14} className="shrink-0 text-sky" /> : <FolderOpen size={14} className="shrink-0 text-sky" />}
              {n.nome}
            </button>
            {!fechadas.has(n.caminho) && <Arvore nos={n.filhos} aberto={aberto} escrevendo={escrevendo} mudando={mudando} abrir={abrir} nivel={nivel + 1} />}
          </li>
        ) : (
          <li key={n.caminho}>
            <button
              type="button"
              onClick={() => abrir(n.caminho)}
              className={`flex w-full items-center gap-1.5 py-1 pr-2 text-left text-[13px] ${aberto === n.caminho ? "bg-primary/10 text-text" : "text-text/85 hover:bg-ink/5"}`}
              style={{ paddingLeft: 22 + nivel * 12 }}
            >
              {iconeArquivo(n.caminho)}
              <span className="truncate">{n.nome}</span>
              {escrevendo === n.caminho && <Loader2 size={12} className="ml-auto shrink-0 animate-spin text-primary" />}
              {escrevendo !== n.caminho && mudando.has(n.caminho) && <Check size={12} className="ml-auto shrink-0 text-emerald-500" />}
            </button>
          </li>
        ),
      )}
    </ul>
  );
}

function SeletorProjeto({
  t, lista, atual, aberto, setAberto, abrir, novo, renomear, apagar,
}: {
  t: TextoCode; lista: Resumo[]; atual: ProjetoCode | null; aberto: boolean; setAberto: (v: boolean) => void;
  abrir: (id: string) => void; novo: () => void; renomear: (n: string) => void; apagar: (id: string) => void;
}) {
  const [editando, setEditando] = useState(false);
  const [nome, setNome] = useState("");
  const [confirmar, setConfirmar] = useState<string | null>(null);
  if (editando && atual)
    return (
      <form
        onSubmit={(e) => {
          e.preventDefault();
          renomear(nome);
          setEditando(false);
        }}
      >
        <input autoFocus value={nome} onChange={(e) => setNome(e.target.value)} onBlur={() => (renomear(nome), setEditando(false))} maxLength={80} className="h-8 w-52 rounded-md border border-primary bg-bg px-2 text-sm outline-none" />
      </form>
    );
  return (
    <div className="relative flex min-w-0 items-center">
      <button type="button" onClick={() => setAberto(!aberto)} className="flex h-8 min-w-0 items-center gap-1.5 rounded-md px-2 text-sm font-medium hover:bg-ink/5" aria-expanded={aberto}>
        <span className="truncate">{atual?.nome ?? t.novo}</span>
        <ChevronDown size={14} className="shrink-0 text-muted" />
      </button>
      {atual && (
        <button type="button" onClick={() => (setNome(atual.nome), setEditando(true))} title={t.renomear} aria-label={t.renomear} className="ml-0.5 hidden h-7 w-7 place-items-center rounded-md text-muted hover:bg-ink/5 hover:text-text sm:inline-grid">
          <Pencil size={13} />
        </button>
      )}
      {aberto && (
        <>
          <div className="fixed inset-0 z-30" onClick={() => setAberto(false)} />
          <div className="absolute left-0 top-10 z-40 w-72 rounded-xl border border-line bg-elevated p-1.5 shadow-elev">
            <button type="button" onClick={novo} className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-sm font-medium text-primary hover:bg-primary/10">
              <Plus size={15} /> {t.novo}
            </button>
            <p className="px-2.5 pb-1 pt-2 text-[11px] uppercase tracking-wider text-muted">{t.projetos}</p>
            <div className="max-h-72 overflow-y-auto">
              {lista.length === 0 && <p className="px-2.5 py-2 text-sm text-muted">{t.semProjetos}</p>}
              {lista.map((p) => (
                <div key={p.id} className={`group flex items-center rounded-lg ${atual?.id === p.id ? "bg-primary/10" : "hover:bg-ink/5"}`}>
                  <button type="button" onClick={() => abrir(p.id)} className="flex min-w-0 flex-1 items-center gap-2 px-2.5 py-2 text-left text-sm">
                    {p.slug ? <Globe size={13} className="shrink-0 text-emerald-500" /> : <FileCode2 size={13} className="shrink-0 text-muted" />}
                    <span className="truncate">{p.nome}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => (confirmar === p.id ? (apagar(p.id), setConfirmar(null)) : setConfirmar(p.id))}
                    title={confirmar === p.id ? t.apagarConfirma : t.apagar}
                    aria-label={t.apagar}
                    className={`mr-1 grid h-7 shrink-0 place-items-center rounded-md px-1.5 text-xs ${confirmar === p.id ? "bg-red-500/15 text-red-500" : "text-muted opacity-0 hover:text-red-500 group-hover:opacity-100"}`}
                  >
                    {confirmar === p.id ? t.apagarConfirma : <Trash2 size={13} />}
                  </button>
                </div>
              ))}
            </div>
          </div>
        </>
      )}
    </div>
  );
}

function Conversa({
  t, lang, conversa, vivo, gerando, pedido, setPedido, enviar, parar, voltar, abrirArquivo, vazio, aviso, fecharAviso, demo,
}: {
  t: TextoCode; lang: "pt" | "en"; conversa: MensagemCode[]; vivo: ReturnType<typeof lerResposta> | null; gerando: boolean;
  pedido: string; setPedido: (v: string) => void; enviar: (t?: string) => void; parar: () => void; voltar: (i: number) => void;
  abrirArquivo: (c: string) => void; vazio: boolean; aviso: { texto: string; planos?: boolean; entrar?: boolean } | null; fecharAviso: () => void; demo: boolean;
}) {
  const rolagem = useRef<HTMLDivElement>(null);
  useEffect(() => {
    rolagem.current?.scrollTo({ top: rolagem.current.scrollHeight, behavior: "smooth" });
  }, [conversa.length, vivo?.passos.length, vivo?.escrevendo, Object.keys(vivo?.arquivos ?? {}).length]);

  return (
    <div className="flex h-full min-h-0 flex-col">
      <div ref={rolagem} className="min-h-0 flex-1 overflow-y-auto px-4 py-5 sm:px-6">
        {demo && <p className="mb-4 rounded-xl border border-amber-400/30 bg-amber-400/10 px-3 py-2 text-xs text-amber-700 dark:text-amber-200">{t.demo}</p>}
        {vazio && !gerando ? (
          <div className="mx-auto flex max-w-lg flex-col items-center pt-6 text-center sm:pt-12">
            <AuraCore size={44} />
            <h1 className="mt-5 text-2xl font-semibold tracking-tight sm:text-3xl">{t.ola}</h1>
            <p className="mt-2 text-sm leading-relaxed text-muted">{t.olaSub}</p>
            <div className="mt-7 grid w-full gap-2.5 sm:grid-cols-2">
              {IDEIAS[lang].map((i) => (
                <button key={i.titulo} type="button" onClick={() => enviar(i.pedido)} className="rounded-xl border border-line bg-surface p-3.5 text-left transition hover:border-primary/50 hover:bg-primary/[0.04]">
                  <p className="text-sm font-medium">{i.titulo}</p>
                  <p className="mt-1 line-clamp-2 text-xs text-muted">{i.pedido}</p>
                </button>
              ))}
            </div>
          </div>
        ) : (
          <ol className="mx-auto max-w-2xl space-y-5">
            {conversa.map((m, i) =>
              m.papel === "voce" ? (
                <li key={i} className="flex justify-end">
                  <p className="max-w-[85%] whitespace-pre-wrap rounded-2xl rounded-br-md bg-primary px-4 py-2.5 text-sm text-white">{m.texto}</p>
                </li>
              ) : (
                <li key={i} className="flex gap-3">
                  <span className="mt-0.5 shrink-0">
                    <AuraCore size={22} />
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className={`whitespace-pre-wrap text-sm leading-relaxed ${m.erro ? "text-red-500" : ""}`}>{m.texto}</p>
                    {(m.mudou?.length || m.apagou?.length) ? (
                      <div className="mt-2.5 rounded-xl border border-line bg-surface p-2.5">
                        <p className="px-1 text-[11px] font-medium uppercase tracking-wider text-muted">{t.mudou((m.mudou?.length ?? 0) + (m.apagou?.length ?? 0))}</p>
                        <div className="mt-1.5 flex flex-wrap gap-1.5">
                          {m.mudou?.map((c) => (
                            <button key={c} type="button" onClick={() => abrirArquivo(c)} className="inline-flex items-center gap-1 rounded-md bg-ink/5 px-2 py-1 font-mono text-[11px] hover:bg-primary/10 hover:text-primary">
                              {iconeArquivo(c)} {c}
                            </button>
                          ))}
                          {m.apagou?.map((c) => (
                            <span key={c} className="inline-flex items-center gap-1 rounded-md bg-red-500/10 px-2 py-1 font-mono text-[11px] text-red-500 line-through">
                              {c}
                            </span>
                          ))}
                        </div>
                        {m.antes && (
                          <button type="button" onClick={() => voltar(i)} disabled={gerando} className="mt-2 inline-flex items-center gap-1 px-1 text-xs text-muted hover:text-primary disabled:opacity-40">
                            <RotateCcw size={12} /> {t.voltar}
                          </button>
                        )}
                      </div>
                    ) : null}
                  </div>
                </li>
              ),
            )}
            {gerando && (
              <li className="flex gap-3">
                <span className="mt-0.5 shrink-0">
                  <AuraCore size={22} />
                </span>
                <div className="min-w-0 flex-1">
                  {vivo && vivo.passos.length > 0 ? (
                    <ul className="space-y-1.5">
                      {vivo.passos.map((p, i) => {
                        const feito = i < vivo.passos.length - 1 || Object.keys(vivo.arquivos).length > 0 || vivo.escrevendo;
                        return (
                          <li key={i} className="flex items-center gap-2 text-sm">
                            {feito ? <Check size={14} className="text-emerald-500" /> : <Loader2 size={14} className="animate-spin text-primary" />}
                            <span className={feito ? "text-muted" : ""}>{p}</span>
                          </li>
                        );
                      })}
                    </ul>
                  ) : (
                    <p className="flex items-center gap-2 text-sm text-muted">
                      <Loader2 size={14} className="animate-spin text-primary" /> {t.pensando}
                    </p>
                  )}
                  {vivo && (Object.keys(vivo.arquivos).length > 0 || vivo.escrevendo) && (
                    <div className="mt-3 flex flex-wrap gap-1.5">
                      {Object.keys(vivo.arquivos).map((c) => (
                        <span key={c} className="inline-flex items-center gap-1 rounded-md bg-emerald-500/10 px-2 py-1 font-mono text-[11px] text-emerald-600 dark:text-emerald-300">
                          <Check size={11} /> {c}
                        </span>
                      ))}
                      {vivo.escrevendo && (
                        <span className="inline-flex items-center gap-1 rounded-md bg-primary/10 px-2 py-1 font-mono text-[11px] text-primary">
                          <Loader2 size={11} className="animate-spin" /> {vivo.escrevendo}
                        </span>
                      )}
                    </div>
                  )}
                </div>
              </li>
            )}
          </ol>
        )}
      </div>

      {aviso && (
        <div className="mx-4 mb-2 flex items-start gap-2 rounded-xl border border-primary/30 bg-primary/[0.06] px-3 py-2.5 text-sm sm:mx-6">
          <p className="flex-1">{aviso.texto}</p>
          {aviso.entrar && (
            <Link href="/login?next=/app/code" className="shrink-0 font-medium text-primary hover:underline">
              {t.entrarBotao}
            </Link>
          )}
          {aviso.planos && (
            <Link href="/app/upgrade" className="shrink-0 font-medium text-primary hover:underline">
              {t.verPlanos}
            </Link>
          )}
          <button type="button" onClick={fecharAviso} aria-label={t.cancelar} className="shrink-0 text-muted hover:text-text">
            <X size={15} />
          </button>
        </div>
      )}

      {/* Caixa de pedido */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          enviar();
        }}
        className="shrink-0 px-4 pb-4 sm:px-6"
      >
        <div className="mx-auto max-w-2xl rounded-2xl border border-line bg-surface p-2 shadow-sm transition focus-within:border-primary/60">
          <textarea
            value={pedido}
            onChange={(e) => setPedido(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
                e.preventDefault();
                enviar();
              }
            }}
            rows={2}
            maxLength={4000}
            placeholder={vazio ? t.caixaVazio : t.caixa}
            aria-label={t.caixa}
            className="block max-h-48 min-h-[3rem] w-full resize-none bg-transparent px-2 py-1.5 text-sm outline-none placeholder:text-muted"
          />
          <div className="flex items-center justify-between px-1">
            <span className="flex items-center gap-1.5 text-[11px] text-muted">
              <MessageSquare size={12} /> Shift + Enter
              <BotaoVoz onTexto={(x) => setPedido(juntarTexto(pedido, x))} className="ml-1 px-1.5 py-1 text-[11px]" tamanho={13} rotulo />
            </span>
            {gerando ? (
              <button type="button" onClick={parar} className="inline-flex h-8 items-center gap-1.5 rounded-full bg-ink/10 px-3 text-xs font-medium hover:bg-ink/15">
                <Square size={11} className="fill-current" /> {t.parar}
              </button>
            ) : (
              <button type="submit" disabled={!pedido.trim()} aria-label={t.enviar} className="grid h-8 w-8 place-items-center rounded-full bg-primary text-white transition hover:brightness-110 disabled:opacity-40">
                <ArrowUp size={16} />
              </button>
            )}
          </div>
        </div>
      </form>
    </div>
  );
}

function VisorCodigo({ t, caminho, conteudo, aoVivo, salvar }: { t: TextoCode; caminho: string | null; conteudo: string | null; aoVivo: boolean; salvar: (c: string, v: string) => void }) {
  const [editando, setEditando] = useState<string | null>(null);
  const [copiado, setCopiado] = useState(false);
  const fim = useRef<HTMLDivElement>(null);
  useEffect(() => setEditando(null), [caminho]);
  useEffect(() => {
    if (aoVivo) fim.current?.scrollIntoView({ block: "end" });
  }, [aoVivo, conteudo]);
  if (!caminho || conteudo === null) return <Vazio icone={<Code2 size={22} />} texto={t.escolhaArquivo} />;
  const linhas = conteudo.replace(/\n$/, "").split("\n");
  return (
    <div className="flex h-full min-h-0 flex-col">
      <div className="flex h-9 shrink-0 items-center gap-2 border-b border-line px-3 text-xs">
        {iconeArquivo(caminho)}
        <span className="truncate font-mono">{caminho}</span>
        {aoVivo && <Loader2 size={12} className="animate-spin text-primary" />}
        {!aoVivo && (
          <span className="ml-auto flex items-center gap-1">
            {editando === null ? (
              <>
                <button type="button" onClick={() => (navigator.clipboard.writeText(conteudo), setCopiado(true), setTimeout(() => setCopiado(false), 1500))} className="inline-flex h-7 items-center gap-1 rounded-md px-2 text-muted hover:bg-ink/5 hover:text-text">
                  {copiado ? <Check size={12} /> : <Copy size={12} />} {copiado ? t.copiado : t.copiarCodigo}
                </button>
                <button type="button" onClick={() => setEditando(conteudo)} className="inline-flex h-7 items-center gap-1 rounded-md px-2 text-muted hover:bg-ink/5 hover:text-text">
                  <Pencil size={12} /> {t.editarMao}
                </button>
              </>
            ) : (
              <>
                <button type="button" onClick={() => setEditando(null)} className="h-7 rounded-md px-2 text-muted hover:text-text">
                  {t.cancelar}
                </button>
                <button type="button" onClick={() => (salvar(caminho, editando), setEditando(null))} className="h-7 rounded-md bg-primary px-3 font-medium text-white">
                  {t.salvarMao}
                </button>
              </>
            )}
          </span>
        )}
      </div>
      {editando !== null ? (
        <textarea value={editando} onChange={(e) => setEditando(e.target.value)} spellCheck={false} className="min-h-0 flex-1 resize-none bg-[#0b1226] p-3 font-mono text-[12.5px] leading-[1.6] text-slate-200 outline-none" />
      ) : (
        <div className="min-h-0 flex-1 overflow-auto bg-[#0b1226] py-2 font-mono text-[12.5px] leading-[1.6] text-slate-200">
          <table className="border-collapse">
            <tbody>
              {linhas.map((l, i) => (
                <tr key={i}>
                  <td className="select-none pl-3 pr-4 text-right align-top text-slate-500">{i + 1}</td>
                  <td className="whitespace-pre pr-6">{l || " "}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <div ref={fim} />
        </div>
      )}
    </div>
  );
}

function PainelDados({ t, chave, localId, colecoes, versao }: { t: TextoCode; chave: string | null; localId: string | null; colecoes: string[]; versao: number }) {
  const [atual, setAtual] = useState<string | null>(null);
  const [itens, setItens] = useState<Record<string, unknown>[] | null>(null);
  const [carregando, setCarregando] = useState(false);
  const col = atual && colecoes.includes(atual) ? atual : colecoes[0] ?? null;

  const carregar = useCallback(async () => {
    if (localId && col) return setItens(navegador.dados(localId)[col] ?? []);
    if (!chave || !col) return;
    setCarregando(true);
    try {
      const j = (await (await fetch(`/api/code/dados/r_${chave}/${col}`, { cache: "no-store" })).json()) as { itens?: Record<string, unknown>[] };
      setItens(j.itens ?? []);
    } catch {
      setItens([]);
    }
    setCarregando(false);
  }, [chave, localId, col]);
  useEffect(() => {
    carregar();
  }, [carregar, versao]);

  if ((!chave && !localId) || !col) return <Vazio icone={<Database size={22} />} texto={t.semDados} />;
  const colunas = [...new Set((itens ?? []).flatMap((i) => Object.keys(i)))].filter((k) => !["id", "atualizado"].includes(k)).slice(0, 6);
  return (
    <div className="flex h-full min-h-0 flex-col">
      <div className="shrink-0 border-b border-line px-4 py-3">
        <p className="flex items-center gap-2 text-sm font-semibold">
          <Database size={15} className="text-primary" /> {t.dadosTitulo}
        </p>
        <p className="mt-0.5 text-xs text-muted">{t.dadosSub}</p>
        <div className="mt-3 flex flex-wrap items-center gap-1.5">
          {colecoes.map((c) => (
            <button key={c} type="button" onClick={() => setAtual(c)} className={`rounded-full px-3 py-1 font-mono text-xs ${c === col ? "bg-primary text-white" : "bg-ink/5 text-muted hover:text-text"}`}>
              {c}
            </button>
          ))}
          <button type="button" onClick={carregar} className="ml-auto inline-flex h-7 items-center gap-1 rounded-md px-2 text-xs text-muted hover:text-text">
            <RefreshCw size={12} className={carregando ? "animate-spin" : ""} /> {t.atualizar}
          </button>
        </div>
      </div>
      <div className="min-h-0 flex-1 overflow-auto">
        {itens && itens.length === 0 ? (
          <p className="p-4 text-sm text-muted">{t.colecaoVazia}</p>
        ) : (
          <table className="w-full text-left text-xs">
            <thead className="sticky top-0 bg-elevated">
              <tr>
                {colunas.map((c) => (
                  <th key={c} className="border-b border-line px-3 py-2 font-medium text-muted">
                    {c}
                  </th>
                ))}
                <th className="border-b border-line" />
              </tr>
            </thead>
            <tbody>
              {(itens ?? []).map((i) => (
                <tr key={String(i.id)} className="border-b border-line/60">
                  {colunas.map((c) => (
                    <td key={c} className="max-w-[200px] truncate px-3 py-2">
                      {c === "criado" ? new Date(String(i[c])).toLocaleString() : typeof i[c] === "object" ? JSON.stringify(i[c]) : String(i[c] ?? "")}
                    </td>
                  ))}
                  <td className="px-2 text-right">
                    <button
                      type="button"
                      onClick={async () => {
                        if (localId) dadosNoNavegador(localId, { op: "apagar", c: col, id: String(i.id) });
                        else await fetch(`/api/code/dados/r_${chave}/${col}/${i.id}`, { method: "DELETE" });
                        carregar();
                      }}
                      className="rounded-md px-2 py-1 text-muted hover:bg-red-500/10 hover:text-red-500"
                    >
                      {t.apagarRegistro}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}

function Publicar({
  t, projeto, desatualizado, fechar, mudou, erro, semBanco,
}: { t: TextoCode; projeto: ProjetoCode; desatualizado: boolean; fechar: () => void; mudou: (slug: string | null, publicadoEm: string | null) => void; erro: (c: string) => void; semBanco: boolean }) {
  const [ocupado, setOcupado] = useState(false);
  const [copiado, setCopiado] = useState(false);
  const link = projeto.slug && projeto.publicadoEm ? `${window.location.origin}/s/${projeto.slug}/` : null;
  async function chamar(publicar: boolean) {
    setOcupado(true);
    const r = await fetch("/api/code/publicar", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id: projeto.id, publicar }) });
    const j = (await r.json().catch(() => ({}))) as { slug?: string | null; publicadoEm?: string | null; erro?: string };
    setOcupado(false);
    if (!r.ok) return erro(j.erro ?? "falha");
    mudou(j.slug ?? null, j.publicadoEm ?? null);
  }
  return (
    <>
      <div className="fixed inset-0 z-30" onClick={fechar} />
      <div className="absolute right-0 top-10 z-40 w-[320px] rounded-2xl border border-line bg-elevated p-4 shadow-elev">
        <p className="font-semibold">{t.publicarTitulo}</p>
        <p className="mt-1 text-xs leading-relaxed text-muted">{t.publicarSub}</p>
        {semBanco ? (
          <p className="mt-3 rounded-lg border border-amber-400/30 bg-amber-400/10 px-3 py-2 text-xs leading-relaxed text-amber-700 dark:text-amber-200">{t.publicarSemBanco}</p>
        ) : link ? (
          <>
            <div className="mt-3 flex items-center gap-1.5 rounded-lg border border-line bg-bg p-1.5 pl-2.5">
              <span className="min-w-0 flex-1 truncate font-mono text-xs">{link.replace(/^https?:\/\//, "")}</span>
              <button type="button" onClick={() => (navigator.clipboard.writeText(link), setCopiado(true), setTimeout(() => setCopiado(false), 1500))} className="inline-flex h-7 items-center gap-1 rounded-md bg-ink/5 px-2 text-xs hover:bg-ink/10">
                {copiado ? <Check size={12} /> : <Copy size={12} />} {copiado ? t.copiado : t.copiar}
              </button>
              <a href={link} target="_blank" rel="noopener" className="inline-flex h-7 items-center gap-1 rounded-md bg-ink/5 px-2 text-xs hover:bg-ink/10">
                <ExternalLink size={12} /> {t.abrir}
              </a>
            </div>
            <p className={`mt-2 text-xs ${desatualizado ? "text-amber-600 dark:text-amber-300" : "text-emerald-600 dark:text-emerald-300"}`}>{desatualizado ? t.temMudanca : t.emDia}</p>
            <div className="mt-3 flex gap-2">
              <button type="button" disabled={ocupado} onClick={() => chamar(true)} className="inline-flex h-9 flex-1 items-center justify-center gap-1.5 rounded-lg bg-primary text-sm font-medium text-white disabled:opacity-50">
                {ocupado ? <Loader2 size={14} className="animate-spin" /> : <RefreshCw size={14} />} {t.atualizarSite}
              </button>
              <button type="button" disabled={ocupado} onClick={() => chamar(false)} className="h-9 rounded-lg border border-line px-3 text-sm text-muted hover:text-red-500">
                {t.tirarDoAr}
              </button>
            </div>
          </>
        ) : (
          <button type="button" disabled={ocupado} onClick={() => chamar(true)} className="mt-4 inline-flex h-10 w-full items-center justify-center gap-2 rounded-lg bg-aura-gradient text-sm font-medium text-white shadow-glow disabled:opacity-50">
            {ocupado ? <Loader2 size={15} className="animate-spin" /> : <Globe size={15} />} {t.publicarAgora}
          </button>
        )}
      </div>
    </>
  );
}

/**
 * Prévia sem banco: manda os arquivos por um formulário para dentro da moldura (rota /s/previa_local, que não guarda
 * nada) e responde ao Aura Dados e aos links entre páginas pelo postMessage, com os registros guardados no navegador.
 */
function PreviaNoNavegador({
  titulo, projetoId, arquivos, pagina, versao, className, mudarPagina, mudouDados,
}: {
  titulo: string; projetoId: string; arquivos: Arquivos; pagina: string; versao: number; className: string;
  mudarPagina: (p: string) => void; mudouDados: () => void;
}) {
  const moldura = useRef<HTMLIFrameElement>(null);
  const form = useRef<HTMLFormElement>(null);
  const nome = useMemo(() => `previa-${Math.random().toString(36).slice(2)}`, []);
  const json = useMemo(() => JSON.stringify(arquivos), [arquivos]);

  useEffect(() => {
    const f = form.current;
    if (!f) return;
    (f.elements.namedItem("arquivos") as HTMLInputElement).value = json;
    (f.elements.namedItem("pagina") as HTMLInputElement).value = pagina;
    f.submit();
  }, [json, pagina, versao]);

  useEffect(() => {
    function ouvir(e: MessageEvent) {
      const janela = moldura.current?.contentWindow;
      const m = e.data as { aura?: number; op?: string; n?: number; pagina?: string; c?: string; id?: string; d?: unknown };
      if (!janela || e.source !== janela || !m || m.aura !== 1) return;
      if (m.op === "pagina") {
        if (typeof m.pagina === "string") mudarPagina(m.pagina);
        return;
      }
      try {
        const valor = dadosNoNavegador(projetoId, m as { op: string });
        janela.postMessage({ auraResposta: 1, n: m.n, valor }, "*");
        if (m.op !== "listar") mudouDados();
      } catch (err) {
        janela.postMessage({ auraResposta: 1, n: m.n, erro: (err as Error).message }, "*");
      }
    }
    window.addEventListener("message", ouvir);
    return () => window.removeEventListener("message", ouvir);
  }, [projetoId, mudarPagina, mudouDados]);

  return (
    <>
      <form ref={form} method="post" action="/s/previa_local" target={nome} className="hidden">
        <input type="hidden" name="arquivos" />
        <input type="hidden" name="pagina" />
      </form>
      <iframe
        ref={moldura}
        name={nome}
        title={titulo}
        sandbox="allow-scripts allow-forms allow-popups allow-popups-to-escape-sandbox allow-modals allow-downloads"
        className={className}
      />
    </>
  );
}
