"use client";

import BotaoVoz from "@/components/app/BotaoVoz";
import { juntarTexto } from "@/lib/use-voz";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  ArrowUp, Check, ChevronDown, Code2, Copy, Database, Download, ExternalLink, FileCode2, FileText, Files, Folder, FolderOpen, Globe, Loader2,
  BookText, CopyPlus, History, Lock, Monitor, MousePointerClick, Palette, Pencil, Plus, RefreshCw, RotateCcw, Smartphone, Sparkles, Square, Trash2, Wand2, X,
} from "lucide-react";
import { useIdioma } from "@/components/app/Idioma";
import { avisarUso } from "@/components/app/Plano";
import { createClient } from "@/lib/supabase/client";
import { AvisoAura, lerEconomia } from "@/components/app/Economia";
import { abrirCreditosCode, avisarCreditosCode, BotaoCreditosCode, textoCreditosCode, usarCreditosAgora } from "./CreditosCode";
import { AuraCore } from "@/components/brand/AuraMark";
import {
  aplicar, ARQUIVO_REGRAS, arvore, ehImagem, ehMidia, lerMidia, MIDIA, tipoDaMidia, PUBLICOS_CODE, LIMITES_CODE, lerResposta, paginaInicial, tamanhoProjeto, type Arquivos, type MensagemCode, type No, type ProjetoCode,
} from "@/lib/code";
import { colecoesDe, conferir, coresDoSite, textoEditavel, trocarCor, trocarTexto, type Achado, type EstiloId } from "@/lib/atelier";
import {
  BandejaAnexos, BandejaFotos, BotaoAnexar, extDeMidia, nomeDeMidia, type Anexo, ErrosDaPrevia, EscolhaEstilo, fotosDoProjeto, Historico, Inspetor, ListaChecagem, nomeDeFoto, PainelCores, reduzirFoto, Regras,
  SeletorIa, SeletorModo, SenhaPainel, type Foto, type ModoCode, type Selecao, type Versao,
} from "./Atelier";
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
      localStorage.removeItem(`aura-code-versoes:${id}`);
      localStorage.removeItem(`aura-code-senha:${id}`);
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

/** Histórico de versões sem banco: no navegador, até 10 (mais as favoritas). Se não couber, saem as mais velhas. */
type VersaoLocal = Versao & { arquivos: Arquivos };
const versoesLocais = (id: string): VersaoLocal[] => {
  try {
    return JSON.parse(localStorage.getItem(`aura-code-versoes:${id}`) ?? "[]");
  } catch {
    return [];
  }
};
function gravarVersoesLocais(id: string, l: VersaoLocal[]) {
  let comuns = 0;
  let lista = l.filter((v) => v.favorita || ++comuns <= 10);
  for (;;) {
    try {
      localStorage.setItem(`aura-code-versoes:${id}`, JSON.stringify(lista));
      return;
    } catch {
      const i = lista.map((v) => v.favorita).lastIndexOf(false);
      if (i <= 0) return;
      lista = lista.filter((_, k) => k !== i);
    }
  }
}

/** Responde aos pedidos do Aura Dados da prévia quando os registros ficam no navegador. */
function dadosNoNavegador(id: string, m: { op: string; c?: string; id?: string; d?: unknown; senha?: unknown }) {
  if (m.op === "entrar") {
    const s = localStorage.getItem(`aura-code-senha:${id}`);
    if (!s) throw new Error("O dono ainda não criou a senha.");
    return s === String(m.senha ?? "");
  }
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


/**
 * Aura Code com o Aura Atelier. Duas telas: Atelier (conversa + prévia grande, edição clicando na prévia) e Avançado
 * (no estilo do VS Code).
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
  // Atelier
  const [layout, setLayout] = useState<"atelier" | "avancado">("atelier");
  const [modo, setModo] = useState<ModoCode>("criar");
  const [ia, setIa] = useState("auto");
  const [estilo, setEstilo] = useState<EstiloId | null>(null);
  const [fotos, setFotos] = useState<Foto[]>([]);
  const [fotosNoSite, setFotosNoSite] = useState(true);
  const [anexosArq, setAnexosArq] = useState<Anexo[]>([]);
  const [editar, setEditar] = useState(false);
  const [sel, setSel] = useState<Selecao | null>(null);
  const [coresAberto, setCoresAberto] = useState(false);
  const [historicoAberto, setHistoricoAberto] = useState(false);
  const [regrasAberto, setRegrasAberto] = useState(false);
  const [erros, setErros] = useState<{ texto: string; onde: string }[]>([]);
  const [nivelUsado, setNivelUsado] = useState<"leve" | "medio" | "top" | null>(null);
  const [senhaLocal, setSenhaLocal] = useState(false);
  const moldura = useRef<HTMLIFrameElement>(null);
  const rolagemPrevia = useRef(0);
  const arquivosRef = useRef<Arquivos>({});
  const esperaSalvar = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  arquivosRef.current = arquivos;

  useEffect(() => {
    try {
      const l = localStorage.getItem("aura-code-layout");
      if (l === "avancado") setLayout(l);
      const i = localStorage.getItem("aura-code-ia");
      if (i) setIa(i);
    } catch {}
  }, []);
  const mudarLayout = (l: "atelier" | "avancado") => {
    setLayout(l);
    if (l === "atelier") setAba((x) => (x === "codigo" ? "previa" : x));
    try {
      localStorage.setItem("aura-code-layout", l);
    } catch {}
  };
  const mudarIa = (v: string) => {
    setIa(v);
    try {
      localStorage.setItem("aura-code-ia", v);
    } catch {}
  };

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
    setSel(null);
    rolagemPrevia.current = 0;
    try {
      setSenhaLocal(Boolean(localStorage.getItem(`aura-code-senha:${id}`)));
      localStorage.setItem("aura-code-ultimo", id);
    } catch {}
  }, []);

  useEffect(() => {
    carregarLista().then((ps) => {
      let ultimo: string | null = null;
      try {
        ultimo = localStorage.getItem("aura-code-ultimo");
      } catch {}
      // Link do WhatsApp (/app/code?projeto=<id>) abre aquele site.
      const pedido = new URLSearchParams(window.location.search).get("projeto");
      const alvo = ps.find((p) => p.id === pedido) ?? ps.find((p) => p.id === ultimo) ?? ps[0];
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

  // ---------- histórico ----------
  const guardarVersao = useCallback(async (id: string, titulo: string, a: Arquivos) => {
    const tt = titulo.replace(/\s+/g, " ").trim().slice(0, 120) || "—";
    if (local.current) {
      gravarVersoesLocais(id, [{ id: crypto.randomUUID(), titulo: tt, favorita: false, quando: new Date().toISOString(), arquivos: a }, ...versoesLocais(id)]);
      return;
    }
    await fetch(`/api/code/projetos/${id}/versoes`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ titulo: tt }) }).catch(() => undefined);
  }, []);

  const idProjeto = projeto?.id ?? null;
  const listarVersoes = useCallback(async (): Promise<Versao[]> => {
    if (!idProjeto) return [];
    if (local.current) return versoesLocais(idProjeto).map(({ arquivos: _a, ...v }) => v);
    try {
      const j = (await (await fetch(`/api/code/projetos/${idProjeto}/versoes`, { cache: "no-store" })).json()) as { versoes?: Versao[] };
      return j.versoes ?? [];
    } catch {
      return [];
    }
  }, [idProjeto]);

  async function voltarParaVersao(v: Versao) {
    if (!projeto || gerando) return;
    let a: Arquivos | undefined;
    if (local.current) a = versoesLocais(projeto.id).find((x) => x.id === v.id)?.arquivos;
    else {
      const r = await fetch(`/api/code/projetos/${projeto.id}/versoes?versao=${v.id}`, { cache: "no-store" });
      if (r.ok) a = ((await r.json()) as { versao: { arquivos: Arquivos } }).versao.arquivos;
    }
    if (!a) return mostrarErro("falha");
    const c = [...conversa, { papel: "aura" as const, texto: t.at.voltouPara(v.titulo), quando: new Date().toISOString() }];
    clearTimeout(esperaSalvar.current);
    setArquivos(a);
    setConversa(c);
    setSel(null);
    if (!pagina || !a[pagina]) setPagina(paginaInicial(a));
    if (!aberto || !a[aberto]) setAberto(paginaInicial(a));
    await salvar(projeto.id, { arquivos: a, conversa: c });
    setVersao((x) => x + 1);
    guardarVersao(projeto.id, t.at.restaurado(v.titulo), a);
  }

  async function favoritarVersao(v: Versao, favorita: boolean) {
    if (!projeto) return;
    if (local.current) return gravarVersoesLocais(projeto.id, versoesLocais(projeto.id).map((x) => (x.id === v.id ? { ...x, favorita } : x)));
    await fetch(`/api/code/projetos/${projeto.id}/versoes`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ versao: v.id, favorita }) }).catch(() => undefined);
  }

  /** Muda um arquivo pela edição visual. `recarregar`: a estrutura mudou, recarrega a prévia e guarda versão. */
  function editarArquivo(caminho: string, conteudo: string | null, recarregar: boolean) {
    if (!projeto) return;
    const novos = { ...arquivosRef.current };
    if (conteudo === null) delete novos[caminho];
    else novos[caminho] = conteudo;
    arquivosRef.current = novos;
    setArquivos(novos);
    clearTimeout(esperaSalvar.current);
    const id = projeto.id;
    if (recarregar) {
      setSel(null);
      salvar(id, { arquivos: novos }).then((ok) => {
        setVersao((v) => v + 1);
        if (ok) guardarVersao(id, t.at.edicaoMao, novos);
      });
    } else {
      setSalvo("salvando");
      esperaSalvar.current = setTimeout(() => salvar(id, { arquivos: arquivosRef.current }), 700);
    }
  }

  /** Foto escolhida no inspetor: entra em img/ do projeto. */
  async function adicionarFoto(f: File): Promise<string | null> {
    const d = await reduzirFoto(f, 1600, 280_000);
    if (!d) return mostrarErro("grande_demais"), null;
    const atual = arquivosRef.current;
    const nome = nomeDeFoto(f.name, d.slice(0, 20), atual);
    const novos = { ...atual, [nome]: d.slice(d.indexOf(",") + 1) };
    if (tamanhoProjeto(novos) > LIMITES_CODE.bytesProjeto || Object.keys(novos).filter(ehImagem).length > LIMITES_CODE.imagens) return mostrarErro("grande_demais"), null;
    arquivosRef.current = novos;
    setArquivos(novos);
    return nome;
  }

  /**
   * Vídeo, áudio ou documento: com banco, vai direto do navegador para o armazenamento privado (endereço de uso único) e
   * o projeto guarda só a referência; sem banco (versão de teste), arquivos pequenos ficam dentro do projeto.
   */
  async function enviarArquivo(f: File) {
    const ext = extDeMidia(f);
    if (!ext) return setAviso({ texto: t.at.arquivoTipo });
    if (f.size > LIMITES_CODE.bytesMidia) return setAviso({ texto: t.at.arquivoGrande });
    if (Object.keys(arquivosRef.current).filter(ehMidia).length >= LIMITES_CODE.midias) return setAviso({ texto: t.at.arquivosDemais });
    if (!logado && !demo) return mostrarErro("conta");
    let proj = projeto;
    if (!proj) {
      proj = await criarProjeto(f.name.replace(/\.[^.]+$/, "").slice(0, 60) || "Meu site");
      if (!proj) return;
    }
    const caminho = nomeDeMidia(f.name, ext, arquivosRef.current);
    const tipoMidia = MIDIA[ext];
    const item: Anexo = { nome: f.name, caminho, tipo: tipoDaMidia(caminho), estado: "enviando" };
    setAnexosArq((x) => [...x, item]);
    const marcar = (estado: Anexo["estado"]) => setAnexosArq((x) => x.map((a) => (a.caminho === caminho ? { ...a, estado } : a)));
    const dentro = async () => {
      if (f.size > 1_500_000) {
        setAviso({ texto: t.at.arquivoGrandeLocal });
        return null;
      }
      const b = new Uint8Array(await f.arrayBuffer());
      let bin = "";
      for (let i = 0; i < b.length; i += 0x8000) bin += String.fromCharCode(...b.subarray(i, i + 0x8000));
      return `data:${tipoMidia};base64,${btoa(bin)}`;
    };
    let valor: string | null = null;
    try {
      if (local.current) valor = await dentro();
      else {
        const r = await fetch("/api/code/midia", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ projeto: proj.id, tipo: tipoMidia, tamanho: f.size }) });
        const j = (await r.json().catch(() => ({}))) as { semBanco?: boolean; erro?: string; ref?: string; caminho?: string; token?: string };
        if (j.semBanco) valor = await dentro();
        else if (!r.ok || !j.ref || !j.caminho || !j.token) {
          mostrarErro(j.erro ?? "falha");
        } else {
          const { error } = await createClient().storage.from("code").uploadToSignedUrl(j.caminho, j.token, f, { contentType: tipoMidia });
          if (error) setAviso({ texto: t.at.arquivoFalhou });
          else valor = j.ref;
        }
      }
    } catch {
      setAviso({ texto: t.at.arquivoFalhou });
    }
    if (!valor) {
      setAnexosArq((x) => x.filter((a) => a.caminho !== caminho));
      return;
    }
    const novos = { ...arquivosRef.current, [caminho]: valor };
    if (tamanhoProjeto(novos) > LIMITES_CODE.bytesProjeto) {
      setAnexosArq((x) => x.filter((a) => a.caminho !== caminho));
      return mostrarErro("grande_demais");
    }
    arquivosRef.current = novos;
    setArquivos(novos);
    clearTimeout(esperaSalvar.current);
    await salvar(proj.id, { arquivos: novos });
    marcar("pronto");
  }

  function tirarAnexo(caminho: string) {
    setAnexosArq((x) => x.filter((a) => a.caminho !== caminho));
    // Ainda não usado em nenhuma mensagem: sai do projeto também.
    if (arquivosRef.current[caminho] !== undefined && projeto) editarArquivo(caminho, null, false);
  }

  async function anexar(todos: File[]) {
    // Fotos comuns são reduzidas no navegador; GIF (animação), vídeos e documentos vão inteiros para midia/.
    const lista = todos.filter((f) => /^image\/(png|jpeg|webp)$/.test(f.type));
    for (const f of todos.filter((x) => !lista.includes(x))) void enviarArquivo(f);
    if (!lista.length) return;
    const livres = 3 - fotos.length;
    if (lista.length > livres) setAviso({ texto: t.at.fotosDemais });
    const novas: Foto[] = [];
    for (const f of lista.slice(0, Math.max(0, livres))) {
      const [paraIa, paraSite] = await Promise.all([reduzirFoto(f, 1024, 600_000), reduzirFoto(f, 1600, 280_000)]);
      if (paraIa && paraSite) novas.push({ nome: f.name, paraIa, paraSite });
      else setAviso({ texto: t.at.fotoGrande });
    }
    if (novas.length) setFotos((x) => [...x, ...novas].slice(0, 3));
  }

  const descreverSel = (x: Selecao) => `<${x.tag}> on page ${x.pagina}${x.direto ? "" : " (built by the page's script)"}: ${x.html}\nVisible text: "${x.texto.slice(0, 200)}"`;

  // ---------- conversar ----------
  async function enviar(texto?: string, op: { modo?: ModoCode; tentativa?: boolean } = {}) {
    const p = (texto ?? pedido).trim();
    if (!p || gerando || anexosArq.some((a) => a.estado === "enviando")) return;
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
    const modoUsado = op.modo ?? modo;
    const anexos = fotos;
    const arqs = anexosArq.filter((a) => a.estado === "pronto").map((a) => a.caminho);
    const selecionado = sel && editar ? descreverSel(sel) : undefined;
    clearTimeout(esperaSalvar.current);
    let antes = arquivosRef.current;
    // Fotos que vão para o site entram em img/ antes do pedido, para a IA usar pelo nome.
    if (anexos.length && fotosNoSite && modoUsado === "criar") {
      const extra: Arquivos = { ...antes };
      for (const f of anexos) extra[nomeDeFoto(f.nome, f.paraSite.slice(0, 20), extra)] = f.paraSite.slice(f.paraSite.indexOf(",") + 1);
      if (tamanhoProjeto(extra) > LIMITES_CODE.bytesProjeto || Object.keys(extra).filter(ehImagem).length > LIMITES_CODE.imagens) return mostrarErro("grande_demais");
      antes = extra;
      setArquivos(antes);
    }
    const minha: MensagemCode = { papel: "voce", texto: anexos.length + arqs.length ? `${p}\n📎 ${anexos.length + arqs.length}` : p, quando: new Date().toISOString() };
    const historico = [...conversa, minha];
    setConversa(historico);
    if (texto === undefined) setPedido("");
    setFotos([]);
    setAnexosArq([]);
    setSel(null);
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
        body: JSON.stringify({
          pedido: p, arquivos: antes, conversa: conversa.map((m) => ({ papel: m.papel, texto: m.plano ? `${m.texto}\n<plano>${m.plano}</plano>` : m.texto })), lang, aberto,
          modo: modoUsado, ia: ia === "auto" ? undefined : ia, fotos: anexos.map((f) => f.paraIa), anexos: arqs, projeto: proj.id, estilo: estilo ?? undefined, selecionado, tentativa: op.tentativa,
          ...(lerEconomia() ? { economia: true } : {}), ...(usarCreditosAgora() ? { creditos: true } : {}),
        }),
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
            const ev = JSON.parse(l) as { t: string; d?: string; code?: string; modelo?: string; rotulo?: string; nivel?: "leve" | "medio" | "top" };
            if (ev.t === "texto" && ev.d) {
              acumulado += ev.d;
              setGerando({ texto: acumulado, ctrl });
            } else if (ev.t === "fim") {
              terminou = true;
              if (ev.rotulo || ev.modelo) setModelo(ev.rotulo ?? ev.modelo ?? null);
              setNivelUsado(ev.nivel ?? null);
            } else if (ev.t === "erro") codigoErro = ev.code ?? "falha";
          }
        }
      }
    } catch (e) {
      if ((e as Error).name !== "AbortError") codigoErro = "falha";
    }
    setGerando(null);
    avisarUso();
    avisarCreditosCode();

    if (!terminou || codigoErro) {
      if (codigoErro && codigoErro !== "stopped") mostrarErro(codigoErro);
      if (codigoErro === "creditos_poucos") abrirCreditosCode();
      const nota: MensagemCode = { papel: "aura", texto: codigoErro ? t.erros[codigoErro] ?? t.erros.falha : t.cortada, quando: new Date().toISOString(), erro: true };
      const c = [...historico, nota];
      setConversa(c);
      salvar(proj.id, { arquivos: antes, conversa: c });
      return;
    }
    const resposta = lerResposta(acumulado);
    const criar = modoUsado === "criar";
    const feito = criar ? aplicar(antes, resposta) : { arquivos: antes, mudou: [], falhas: [] };
    const apagou = criar ? resposta.apagar.filter((c) => antes[c] !== undefined) : [];
    const temMudanca = feito.mudou.length > 0 || apagou.length > 0;
    const novos = feito.arquivos;
    const msg: MensagemCode = {
      papel: "aura",
      texto: (resposta.mensagem || (resposta.plano ? "" : t.vazioResposta)) + (feito.falhas.length ? `\n\n${t.at.partesNaoAplicadas(feito.falhas.join(", "))}` : ""),
      mudou: feito.mudou,
      apagou,
      antes: temMudanca ? antes : undefined,
      plano: modoUsado === "planejar" && resposta.plano ? resposta.plano : undefined,
      sugestoes: resposta.sugestoes.length ? resposta.sugestoes : undefined,
      tentar: feito.falhas.length ? p : undefined,
      quando: new Date().toISOString(),
    };
    const c = [...historico, msg];
    setConversa(c);
    if (temMudanca) {
      setArquivos(novos);
      const inicio = paginaInicial(novos);
      if (!pagina || !novos[pagina]) setPagina(inicio);
      if (!aberto || !novos[aberto]) setAberto(feito.mudou[0] ?? inicio);
    }
    const ok = await salvar(proj.id, { arquivos: novos, conversa: c });
    if (temMudanca) {
      setVersao((v) => v + 1);
      if (ok) guardarVersao(proj.id, p, novos);
    }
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
    guardarVersao(projeto.id, t.voltou, m.antes);
  }

  async function salvarMao(caminho: string, conteudo: string) {
    if (!projeto) return;
    clearTimeout(esperaSalvar.current);
    const novos = { ...arquivosRef.current, [caminho]: conteudo };
    setArquivos(novos);
    const ok = await salvar(projeto.id, { arquivos: novos });
    setVersao((v) => v + 1);
    if (ok) guardarVersao(projeto.id, `${t.editarMao}: ${caminho}`, novos);
  }

  async function duplicarProjeto() {
    if (!projeto) return;
    setMenuProjetos(false);
    const a = arquivosRef.current;
    const p = await criarProjeto(`${projeto.nome} (${t.at.copia})`.slice(0, 80));
    if (!p) return;
    setArquivos(a);
    setPagina(paginaInicial(a));
    setAberto(paginaInicial(a));
    await salvar(p.id, { arquivos: a });
    setVersao((v) => v + 1);
  }

  async function baixarZip() {
    const { default: JSZip } = await import("jszip");
    const zip = new JSZip();
    for (const [c, v] of Object.entries(arquivos)) {
      if (ehMidia(c)) {
        const m = lerMidia(v);
        if (m?.onde === "local") zip.file(c, m.base64, { base64: true });
        continue; // os guardados no armazenamento ficam de fora do zip (baixe pelo site)
      }
      zip.file(c, v, { base64: ehImagem(c) });
    }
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
  const cores = useMemo(() => coresDoSite(arquivos), [arquivos]);
  const achados: Achado[] = useMemo(() => (publicarAberto ? conferir(arquivos) : []), [publicarAberto, arquivos]);
  const fotosProjeto = useMemo(() => fotosDoProjeto(arquivos), [arquivos]);
  const atelier = layout === "atelier";

  // ---------- conversa com a prévia (edição visual e erros) ----------
  const postar = useCallback((op: string, extra: Record<string, unknown> = {}) => {
    moldura.current?.contentWindow?.postMessage({ atelierEditor: 1, op, ...extra }, "*");
  }, []);
  const estado = useRef({ editar, sel, pagina });
  estado.current = { editar, sel, pagina };
  const textoNaPrevia = useRef<(pg: string, i: number, v: string) => void>(() => undefined);
  textoNaPrevia.current = (pg, i, v) => {
    const html = arquivosRef.current[pg];
    if (html === undefined || textoEditavel(html, i) === null || textoEditavel(html, i) === v.trim()) return;
    editarArquivo(pg, trocarTexto(html, i, v), false);
  };
  useEffect(() => {
    function ouvir(e: MessageEvent) {
      const janela = moldura.current?.contentWindow;
      const d = e.data as Record<string, unknown> | null;
      if (!janela || e.source !== janela || !d || d.atelier !== 1 || typeof d.pagina !== "string") return;
      const { editar: ed, sel: s, pagina: pg } = estado.current;
      if (d.op === "pronto") {
        if (ed) janela.postMessage({ atelierEditor: 1, op: "ligar", on: true }, "*");
        if (rolagemPrevia.current) janela.postMessage({ atelierEditor: 1, op: "rolar", y: rolagemPrevia.current }, "*");
        if (ed && s && s.pagina === d.pagina) janela.postMessage({ atelierEditor: 1, op: "marcar", i: s.i }, "*");
      } else if (d.op === "rolou" && typeof d.y === "number") {
        if (d.pagina === pg) rolagemPrevia.current = d.y;
      } else if (d.op === "sel" && typeof d.i === "number" && d.css && typeof d.css === "object") {
        setSel({ i: d.i, direto: d.direto === true && d.i >= 0, tag: String(d.tag ?? "").slice(0, 20), texto: String(d.texto ?? ""), html: String(d.html ?? ""), pagina: d.pagina, css: d.css as Selecao["css"] });
      } else if (d.op === "textoNovo" && typeof d.i === "number" && typeof d.v === "string") {
        textoNaPrevia.current(d.pagina, d.i, d.v);
      } else if (d.op === "erro" && typeof d.texto === "string") {
        const x = { texto: d.texto.slice(0, 300), onde: String(d.onde ?? "").slice(0, 120) };
        setErros((l) => (l.length >= 5 || l.some((y) => y.texto === x.texto) ? l : [...l, x]));
      }
    }
    window.addEventListener("message", ouvir);
    return () => window.removeEventListener("message", ouvir);
  }, []);
  useEffect(() => setErros([]), [versao, pagina]);
  useEffect(() => {
    rolagemPrevia.current = 0;
  }, [pagina]);
  useEffect(() => {
    postar("ligar", { on: editar });
    if (!editar) setSel(null);
  }, [editar, postar]);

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
        // Arquivo é coisa do Avançado: o Atelier não mostra código.
        if (atelier) mudarLayout("avancado");
        setAberto(c);
        setAba("codigo");
        setAbaCel("arquivos");
      }}
      vazio={!projeto || (qtd === 0 && conversa.length === 0)}
      aviso={aviso}
      fecharAviso={() => setAviso(null)}
      demo={demo}
      modo={modo}
      setModo={setModo}
      ia={ia}
      setIa={mudarIa}
      estilo={estilo}
      setEstilo={setEstilo}
      fotos={fotos}
      tirarFoto={(i) => setFotos((f) => f.filter((_, k) => k !== i))}
      fotosNoSite={fotosNoSite}
      setFotosNoSite={setFotosNoSite}
      anexar={anexar}
      anexosArq={anexosArq}
      tirarAnexo={tirarAnexo}
      sel={editar ? sel : null}
      tirarSel={() => setSel(null)}
      aprovarPlano={(plano) => {
        setModo("criar");
        enviar(`${t.at.planoAprovado}\n\n${plano}`, { modo: "criar" });
      }}
      tentar={(p) => enviar(p, { tentativa: true })}
      simples={atelier}
    />
  );

  const painelDireito = (
    <div className="flex h-full min-h-0 flex-col">
      <div className="flex h-10 shrink-0 items-center gap-1 border-b border-line bg-elevated px-2">
        {((atelier ? ["previa", "dados"] : ["previa", "codigo", "dados"]) as Aba[]).map((a) => (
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
            <button
              type="button"
              onClick={() => setEditar((v) => !v)}
              title={t.at.editarDica}
              aria-pressed={editar}
              className={`inline-flex h-7 items-center gap-1 rounded-md px-2 text-xs font-medium transition ${editar ? "bg-primary text-white" : "text-muted hover:bg-ink/5 hover:text-text"}`}
            >
              <MousePointerClick size={14} /> {t.at.editar}
            </button>
            {cores.length > 0 && (
              <IconeBotao rotulo={t.at.cores} ativo={coresAberto} onClick={() => setCoresAberto((v) => !v)}>
                <Palette size={14} />
              </IconeBotao>
            )}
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
                  moldura={moldura}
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
                ref={moldura}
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
        {aba === "previa" && temPrevia && (
          <div className="pointer-events-none absolute inset-2 flex flex-col items-end justify-between gap-2 sm:inset-3">
            <div className="pointer-events-auto flex max-h-full min-h-0 w-full flex-col items-end gap-2 sm:w-auto">
              {editar && sel && arquivos[sel.pagina] !== undefined && (
                <Inspetor
                  key={`${sel.pagina}:${sel.i}`}
                  t={t}
                  sel={sel}
                  html={arquivos[sel.pagina]}
                  fotos={fotosProjeto}
                  mudar={(h, recarregar) => editarArquivo(sel.pagina, h, recarregar)}
                  vivo={(op, v) => postar(op, { i: sel.i, v })}
                  pedir={(x) => enviar(x)}
                  fechar={() => (setSel(null), postar("ligar", { on: true }))}
                  subir={() => postar("subir", { i: sel.i })}
                  adicionarFoto={adicionarFoto}
                />
              )}
              {coresAberto && cores.length > 0 && (
                <PainelCores
                  t={t}
                  cores={cores}
                  vivo={(c, v) => postar("cor", { nome: c.nome, v })}
                  mudar={(c, v) => editarArquivo(c.arquivo, trocarCor(arquivosRef.current, c, v)[c.arquivo], false)}
                  fechar={() => setCoresAberto(false)}
                />
              )}
            </div>
            <div className="pointer-events-auto w-full max-w-md self-start">
              <ErrosDaPrevia
                t={t}
                erros={gerando ? [] : erros}
                corrigir={() => enviar(`${t.at.pedidoCorrigir}\n${erros.map((x) => `- ${x.texto}${x.onde ? ` (${x.onde})` : ""}`).join("\n")}`, { modo: "criar" })}
                fechar={() => setErros([])}
              />
            </div>
          </div>
        )}
        {aba === "codigo" && (
          <VisorCodigo
            t={t}
            caminho={codigoAoVivo?.caminho ?? aberto}
            conteudo={codigoAoVivo ? codigoAoVivo.conteudo : aberto ? arquivos[aberto] ?? null : null}
            aoVivo={Boolean(codigoAoVivo)}
            salvar={salvarMao}
          />
        )}
        {aba === "dados" && (
          <PainelDados
            t={t}
            chave={semBanco ? null : projeto?.chave ?? null}
            localId={semBanco ? projeto?.id ?? null : null}
            colecoes={colecoes}
            versao={versao + versaoDados}
            temSenha={semBanco ? senhaLocal : Boolean(projeto?.temSenha)}
            salvarSenha={async (senha) => {
              if (!projeto) return false;
              if (semBanco) {
                try {
                  if (senha) localStorage.setItem(`aura-code-senha:${projeto.id}`, senha);
                  else localStorage.removeItem(`aura-code-senha:${projeto.id}`);
                } catch {
                  return false;
                }
                setSenhaLocal(Boolean(senha));
                return true;
              }
              const r = await fetch(`/api/code/projetos/${projeto.id}`, { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ senhaPainel: senha }) });
              if (!r.ok) {
                mostrarErro(((await r.json().catch(() => ({}))) as { erro?: string }).erro ?? "falha");
                return false;
              }
              setProjeto((p) => (p ? { ...p, temSenha: Boolean(senha) } : p));
              return true;
            }}
          />
        )}
      </div>
    </div>
  );

  return (
    <div className="flex h-full min-h-0 flex-col bg-bg">
      {/* Barra de cima */}
      <div className="relative flex h-12 shrink-0 items-center gap-2 border-b border-line bg-elevated px-3">
        <span className="hidden items-center gap-2 pr-1 text-sm font-semibold sm:flex">
          <span className="grid h-7 w-7 place-items-center rounded-lg bg-aura-gradient text-white">
            {atelier ? <Sparkles size={15} /> : <Code2 size={15} />}
          </span>
          {atelier ? t.at.nome : t.titulo}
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
          duplicar={duplicarProjeto}
        />
        <div className="ml-2 hidden rounded-lg bg-ink/5 p-0.5 md:inline-flex" role="radiogroup" aria-label={`${t.at.atelier} / ${t.at.avancado}`}>
          {(["atelier", "avancado"] as const).map((l) => (
            <button
              key={l}
              type="button"
              role="radio"
              aria-checked={layout === l}
              title={l === "atelier" ? t.at.atelierDica : t.at.avancadoDica}
              onClick={() => mudarLayout(l)}
              className={`rounded-md px-2.5 py-1 text-xs font-medium transition ${layout === l ? "bg-surface text-text shadow-sm" : "text-muted hover:text-text"}`}
            >
              {l === "atelier" ? t.at.atelier : t.at.avancado}
            </button>
          ))}
        </div>
        <div className="ml-auto flex items-center gap-1.5">
          {projeto && (
            <IconeBotao rotulo={t.at.regras} ativo={Boolean(arquivos[ARQUIVO_REGRAS])} onClick={() => setRegrasAberto(true)}>
              <BookText size={15} />
            </IconeBotao>
          )}
          {projeto && (
            <div className="relative">
              <IconeBotao rotulo={t.at.historico} ativo={historicoAberto} onClick={() => setHistoricoAberto((v) => !v)}>
                <History size={15} />
              </IconeBotao>
              {historicoAberto && <Historico t={t} carregar={listarVersoes} voltar={voltarParaVersao} favoritar={favoritarVersao} fechar={() => setHistoricoAberto(false)} />}
            </div>
          )}
          <BotaoCreditosCode lang={lang} />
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
                achados={achados}
                corrigir={(lista) => {
                  setPublicarAberto(false);
                  enviar(`${t.at.pedidoChecagem}\n${lista.map((a) => `- ${t.at.checar[a.codigo] ?? a.codigo}: ${a.onde}${a.detalhe ? ` (${a.detalhe})` : ""}`).join("\n")}`, { modo: "criar" });
                }}
              />
            )}
          </div>
        </div>
      </div>

      {/* Aviso da Aura: cota das IAs top acabando (modo economia, pacote extra ou créditos do Code). */}
      <AvisoAura
        className="mx-3 mt-2 shrink-0"
        extra={
          <button type="button" onClick={abrirCreditosCode} className="inline-flex h-9 items-center rounded-xl border border-ink/15 px-3.5 text-[13px] hover:bg-ink/[0.06]">
            {textoCreditosCode(lang).titulo}
          </button>
        }
      />

      {/* Abas do celular */}
      <div className="flex shrink-0 border-b border-line bg-elevated lg:hidden">
        {(atelier ? (["conversa", "previa"] as const) : (["conversa", "previa", "arquivos"] as const)).map((a) => (
          <button key={a} type="button" onClick={() => setAbaCel(a)} className={`flex-1 border-b-2 py-2.5 text-[13px] ${abaCel === a ? "border-primary font-medium text-text" : "border-transparent text-muted"}`}>
            {a === "conversa" ? t.conversa : a === "previa" ? t.previa : t.explorador}
          </button>
        ))}
      </div>

      {/* Área principal */}
      <div className="flex min-h-0 flex-1">
        {/* Trilho de ícones (como o do VS Code) */}
        <nav className={`hidden w-12 shrink-0 flex-col items-center gap-1 border-r border-line bg-elevated py-2 ${atelier ? "" : "lg:flex"}`} aria-label={t.titulo}>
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
        {explorador && !atelier && (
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
        <section className={`${abaCel === "conversa" ? "flex" : "hidden"} min-w-0 flex-1 flex-col lg:flex lg:border-r lg:border-line ${atelier ? "lg:w-[420px] lg:flex-none xl:w-[460px]" : "lg:max-w-[560px] xl:max-w-[620px]"}`}>{painelConversa}</section>

        {/* Prévia, código e dados */}
        <section className={`${abaCel === "previa" ? "flex" : "hidden"} min-w-0 flex-1 flex-col lg:flex`}>{painelDireito}</section>
      </div>

      {/* Barra de status azul */}
      <footer className="flex h-6 shrink-0 items-center gap-4 bg-[#9f1428] px-3 text-[11px] text-white/90">
        <span className="flex items-center gap-1.5 font-medium">
          {atelier ? <Sparkles size={12} /> : <Code2 size={12} />} {atelier ? t.at.nome : "Aura Code"}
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
        {modelo && (
          <span className="hidden sm:inline">
            {t.modelo(modelo)}
            {nivelUsado ? ` · ${t.at.nivelUsado[nivelUsado]}` : ""}
          </span>
        )}
      </footer>
      {regrasAberto && projeto && <Regras t={t} atual={arquivos[ARQUIVO_REGRAS] ?? ""} salvar={(v) => editarArquivo(ARQUIVO_REGRAS, v ? v : null, false)} fechar={() => setRegrasAberto(false)} />}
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
  t, lista, atual, aberto, setAberto, abrir, novo, renomear, apagar, duplicar,
}: {
  t: TextoCode; lista: Resumo[]; atual: ProjetoCode | null; aberto: boolean; setAberto: (v: boolean) => void;
  abrir: (id: string) => void; novo: () => void; renomear: (n: string) => void; apagar: (id: string) => void; duplicar: () => void;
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
            {atual && (
              <button type="button" onClick={duplicar} className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-sm text-muted hover:bg-ink/5 hover:text-text">
                <CopyPlus size={15} /> {t.at.duplicarProjeto}
              </button>
            )}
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
  modo, setModo, ia, setIa, estilo, setEstilo, fotos, tirarFoto, fotosNoSite, setFotosNoSite, anexar, anexosArq, tirarAnexo, sel, tirarSel, aprovarPlano, tentar, simples = false,
}: {
  simples?: boolean;
  t: TextoCode; lang: "pt" | "en"; conversa: MensagemCode[]; vivo: ReturnType<typeof lerResposta> | null; gerando: boolean;
  pedido: string; setPedido: (v: string) => void; enviar: (t?: string) => void; parar: () => void; voltar: (i: number) => void;
  abrirArquivo: (c: string) => void; vazio: boolean; aviso: { texto: string; planos?: boolean; entrar?: boolean } | null; fecharAviso: () => void; demo: boolean;
  modo: ModoCode; setModo: (m: ModoCode) => void; ia: string; setIa: (v: string) => void; estilo: EstiloId | null; setEstilo: (e: EstiloId | null) => void;
  fotos: Foto[]; tirarFoto: (i: number) => void; fotosNoSite: boolean; setFotosNoSite: (v: boolean) => void; anexar: (f: File[]) => void;
  anexosArq: Anexo[]; tirarAnexo: (c: string) => void;
  sel: Selecao | null; tirarSel: () => void; aprovarPlano: (p: string) => void; tentar: (p: string) => void;
}) {
  const caixa = useRef<HTMLTextAreaElement>(null);
  const [publico, setPublico] = useState("negocio");
  const ultimaAura = conversa.map((m) => m.papel).lastIndexOf("aura");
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
            {/* Três passos (26/12, pedido do Gui: o Code tem que ser muito simples de mexer). */}
            <ol className="mx-auto mt-4 flex max-w-md flex-wrap justify-center gap-1.5 text-[11px] font-medium sm:text-xs">
              {t.passos.map((p, i) => (
                <li key={p} className="inline-flex items-center gap-1.5 rounded-full border border-primary/25 bg-primary/[0.06] px-2.5 py-1 text-text">
                  <span className="grid h-4 w-4 place-items-center rounded-full bg-primary text-[10px] text-white">{i + 1}</span>
                  {p}
                </li>
              ))}
            </ol>
            <div className="mt-6 flex w-full flex-wrap justify-center gap-1.5" role="tablist" aria-label={lang === "en" ? "Who is it for" : "Para quem é"}>
              {PUBLICOS_CODE[lang].map((p) => (
                <button key={p.id} type="button" role="tab" aria-selected={publico === p.id} onClick={() => setPublico(p.id)} className={`rounded-full border px-3 py-1 text-xs transition ${publico === p.id ? "border-primary bg-primary/10 text-text" : "border-line text-muted hover:text-text"}`}>
                  {p.nome}
                </button>
              ))}
            </div>
            <div className="mt-3 grid w-full gap-2.5 sm:grid-cols-2">
              {(PUBLICOS_CODE[lang].find((p) => p.id === publico) ?? PUBLICOS_CODE[lang][0]).ideias.map((i) => (
                <button key={i.titulo} type="button" onClick={() => enviar(i.pedido)} className="rounded-xl border border-line bg-surface p-3.5 text-left transition hover:border-primary/50 hover:bg-primary/[0.04]">
                  <p className="text-sm font-medium">{i.titulo}</p>
                  <p className="mt-1 line-clamp-2 text-xs text-muted">{i.pedido}</p>
                </button>
              ))}
            </div>
            <EscolhaEstilo t={t} lang={lang} estilo={estilo} setEstilo={setEstilo} />
          </div>
        ) : (
          <ol className="mx-auto max-w-2xl space-y-5">
            {conversa.length === 0 && !gerando && (
              <li className="flex flex-col items-center gap-2 pt-10 text-center text-sm text-muted">
                <MousePointerClick size={20} className="text-primary" />
                {t.at.editarDica}
              </li>
            )}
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
                    {m.texto && <p className={`whitespace-pre-wrap text-sm leading-relaxed ${m.erro ? "text-red-500" : ""}`}>{m.texto}</p>}
                    {m.plano && (
                      <div className="mt-2.5 rounded-xl border border-primary/30 bg-primary/[0.04] p-3">
                        <div className="whitespace-pre-wrap text-sm leading-relaxed [&_strong]:font-semibold">{m.plano.replace(/^##\s*/gm, "▸ ").replace(/\*\*/g, "")}</div>
                        {i === ultimaAura && (
                          <div className="mt-3 flex flex-wrap gap-2">
                            <button type="button" disabled={gerando} onClick={() => aprovarPlano(m.plano!)} className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-primary px-3 text-xs font-medium text-white disabled:opacity-40">
                              <Check size={13} /> {t.at.aprovarPlano}
                            </button>
                            <button type="button" onClick={() => (setModo("planejar"), caixa.current?.focus())} className="h-8 rounded-lg border border-line px-3 text-xs text-muted hover:text-text">
                              {t.at.ajustarPlano}
                            </button>
                          </div>
                        )}
                      </div>
                    )}
                    {m.tentar && i === ultimaAura && (
                      <button type="button" disabled={gerando} onClick={() => tentar(m.tentar!)} className="mt-2 inline-flex h-7 items-center gap-1 rounded-lg bg-ink/5 px-2.5 text-xs font-medium hover:bg-primary/10 hover:text-primary disabled:opacity-40">
                        <Wand2 size={12} /> {t.at.tentarDeNovo}
                      </button>
                    )}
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
                    {m.sugestoes && i === ultimaAura && !gerando && (
                      <div className="mt-3">
                        <p className="mb-1.5 text-[11px] font-medium uppercase tracking-wider text-muted">{t.at.sugestoes}</p>
                        <div className="flex flex-wrap gap-1.5">
                          {m.sugestoes.map((x) => (
                            <button key={x} type="button" onClick={() => enviar(x)} className="rounded-full border border-line bg-surface px-3 py-1.5 text-left text-xs transition hover:border-primary/50 hover:text-primary">
                              {x}
                            </button>
                          ))}
                        </div>
                      </div>
                    )}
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
        <div
          className="mx-auto max-w-2xl rounded-2xl border border-line bg-surface p-2 shadow-sm transition focus-within:border-primary/60"
          onDragOver={(e) => e.preventDefault()}
          onDrop={(e) => {
            const f = [...e.dataTransfer.files];
            if (f.length) {
              e.preventDefault();
              anexar(f);
            }
          }}
        >
          {sel && (
            <div className="mb-1.5 flex items-center gap-1.5 rounded-lg bg-primary/10 px-2 py-1 text-[11px] text-primary">
              <MousePointerClick size={12} className="shrink-0" />
              <span className="shrink-0 font-medium">{t.at.selecionado}</span>
              <span className="min-w-0 truncate font-mono">&lt;{sel.tag}&gt; {sel.texto}</span>
              <button type="button" onClick={tirarSel} aria-label={t.at.tirarSelecao} className="ml-auto shrink-0 hover:text-text">
                <X size={12} />
              </button>
            </div>
          )}
          <BandejaFotos t={t} fotos={fotos} tirar={tirarFoto} noSite={fotosNoSite} setNoSite={setFotosNoSite} />
          <BandejaAnexos t={t} anexos={anexosArq} tirar={tirarAnexo} />
          <textarea
            ref={caixa}
            onPaste={(e) => {
              const f = [...e.clipboardData.files];
              if (f.length) {
                e.preventDefault();
                anexar(f);
              }
            }}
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
            placeholder={modo === "planejar" ? t.at.caixaPlanejar : modo === "conversar" ? t.at.caixaConversar : vazio ? t.caixaVazio : t.caixa}
            aria-label={t.caixa}
            className="block max-h-48 min-h-[3rem] w-full resize-none bg-transparent px-2 py-1.5 text-sm outline-none placeholder:text-muted"
          />
          <div className="flex items-center justify-between gap-2 px-1">
            <span className="flex min-w-0 flex-wrap items-center gap-1 text-[11px] text-muted">
              <BotaoAnexar t={t} onFotos={anexar} desligado={gerando} />
              <SeletorModo t={t} modo={modo} setModo={setModo} />
              {/* No Atelier a Aura escolhe a IA; a escolha manual fica no Avançado (a não ser que já tenha sido feita). */}
              {(!simples || ia !== "auto") && <SeletorIa t={t} ia={ia} setIa={setIa} />}
              <BotaoVoz onTexto={(x) => setPedido(juntarTexto(pedido, x))} className="px-1.5 py-1 text-[11px]" tamanho={13} />
            </span>
            {gerando ? (
              <button type="button" onClick={parar} className="inline-flex h-8 items-center gap-1.5 rounded-full bg-ink/10 px-3 text-xs font-medium hover:bg-ink/15">
                <Square size={11} className="fill-current" /> {t.parar}
              </button>
            ) : (
              <button type="submit" disabled={!pedido.trim() || anexosArq.some((a) => a.estado === "enviando")} aria-label={t.enviar} className="grid h-8 w-8 place-items-center rounded-full bg-primary text-white transition hover:brightness-110 disabled:opacity-40">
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
  if (ehMidia(caminho)) return <Vazio icone={<Code2 size={22} />} texto={`${caminho}: ${t.at.arquivoDoSite}`} />;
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
        <textarea value={editando} onChange={(e) => setEditando(e.target.value)} spellCheck={false} className="min-h-0 flex-1 resize-none bg-[#0a211a] p-3 font-mono text-[12.5px] leading-[1.6] text-slate-200 outline-none" />
      ) : (
        <div className="min-h-0 flex-1 overflow-auto bg-[#0a211a] py-2 font-mono text-[12.5px] leading-[1.6] text-slate-200">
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

function PainelDados({
  t, chave, localId, colecoes, versao, temSenha, salvarSenha,
}: { t: TextoCode; chave: string | null; localId: string | null; colecoes: string[]; versao: number; temSenha: boolean; salvarSenha: (s: string) => Promise<boolean> }) {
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

  const temPrivada = colecoes.some((c) => c.startsWith("privado-"));
  if ((!chave && !localId) || !col)
    return (
      <div className="h-full overflow-y-auto">
        <Vazio icone={<Database size={22} />} texto={t.semDados} />
      </div>
    );
  const colunas = [...new Set((itens ?? []).flatMap((i) => Object.keys(i)))].filter((k) => !["id", "atualizado"].includes(k)).slice(0, 6);
  return (
    <div className="flex h-full min-h-0 flex-col">
      <div className="shrink-0 border-b border-line px-4 py-3">
        <p className="flex items-center gap-2 text-sm font-semibold">
          <Database size={15} className="text-primary" /> {t.dadosTitulo}
        </p>
        <p className="mt-0.5 text-xs text-muted">{t.dadosSub}</p>
        {temPrivada && <SenhaPainel t={t} temSenha={temSenha} salvar={salvarSenha} />}
        <div className="mt-3 flex flex-wrap items-center gap-1.5">
          {colecoes.map((c) => (
            <button key={c} type="button" onClick={() => setAtual(c)} title={c.startsWith("privado-") ? t.at.privada : undefined} className={`inline-flex items-center gap-1 rounded-full px-3 py-1 font-mono text-xs ${c === col ? "bg-primary text-white" : "bg-ink/5 text-muted hover:text-text"}`}>
              {c.startsWith("privado-") && <Lock size={11} />}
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
  t, projeto, desatualizado, fechar, mudou, erro, semBanco, achados, corrigir,
}: {
  t: TextoCode; projeto: ProjetoCode; desatualizado: boolean; fechar: () => void; mudou: (slug: string | null, publicadoEm: string | null) => void; erro: (c: string) => void; semBanco: boolean;
  achados: Achado[]; corrigir: (a: Achado[]) => void;
}) {
  const [ocupado, setOcupado] = useState(false);
  const [copiado, setCopiado] = useState(false);
  const [endereco, setEndereco] = useState(projeto.slug ?? "");
  const link = projeto.slug && projeto.publicadoEm ? `${window.location.origin}/s/${projeto.slug}/` : null;
  const graves = achados.filter((a) => a.grave && a.codigo !== "dados_abertos" && a.codigo !== "formulario");
  const enderecoNovo = endereco.trim().toLowerCase();
  async function chamar(publicar: boolean) {
    setOcupado(true);
    const extra = publicar ? { mesmoAssim: graves.length > 0, endereco: enderecoNovo && enderecoNovo !== projeto.slug ? enderecoNovo : undefined } : {};
    const r = await fetch("/api/code/publicar", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id: projeto.id, publicar, ...extra }) });
    const j = (await r.json().catch(() => ({}))) as { slug?: string | null; publicadoEm?: string | null; erro?: string };
    setOcupado(false);
    if (!r.ok) return erro(j.erro ?? "falha");
    mudou(j.slug ?? null, j.publicadoEm ?? null);
  }
  return (
    <>
      <div className="fixed inset-0 z-30" onClick={fechar} />
      <div className="absolute right-0 top-10 z-40 max-h-[80vh] w-[340px] overflow-y-auto rounded-2xl border border-line bg-elevated p-4 shadow-elev">
        <p className="font-semibold">{t.publicarTitulo}</p>
        <p className="mt-1 text-xs leading-relaxed text-muted">{t.publicarSub}</p>
        {!semBanco && <ListaChecagem t={t} achados={achados} corrigir={() => corrigir(achados)} />}
        {!semBanco && (
          <label className="mt-3 block">
            <span className="text-[11px] font-medium text-muted">{t.at.endereco}</span>
            <span className="mt-1 flex items-center rounded-lg border border-line bg-bg pl-2.5 font-mono text-xs focus-within:border-primary/60">
              <span className="text-muted">/s/</span>
              <input
                value={endereco}
                onChange={(e) => setEndereco(e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, "").slice(0, 41))}
                placeholder={t.at.enderecoDica}
                className="h-8 min-w-0 flex-1 bg-transparent px-0.5 outline-none"
              />
            </span>
          </label>
        )}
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
                {ocupado ? <Loader2 size={14} className="animate-spin" /> : <RefreshCw size={14} />} {graves.length ? t.at.publicarMesmoAssim : t.atualizarSite}
              </button>
              <button type="button" disabled={ocupado} onClick={() => chamar(false)} className="h-9 rounded-lg border border-line px-3 text-sm text-muted hover:text-red-500">
                {t.tirarDoAr}
              </button>
            </div>
          </>
        ) : (
          <button type="button" disabled={ocupado} onClick={() => chamar(true)} className="mt-4 inline-flex h-10 w-full items-center justify-center gap-2 rounded-lg bg-aura-gradient text-sm font-medium text-white shadow-glow disabled:opacity-50">
            {ocupado ? <Loader2 size={15} className="animate-spin" /> : <Globe size={15} />} {graves.length ? t.at.publicarMesmoAssim : t.publicarAgora}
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
  moldura, titulo, projetoId, arquivos, pagina, versao, className, mudarPagina, mudouDados,
}: {
  moldura: React.RefObject<HTMLIFrameElement | null>; titulo: string; projetoId: string; arquivos: Arquivos; pagina: string; versao: number; className: string;
  mudarPagina: (p: string) => void; mudouDados: () => void;
}) {
  const form = useRef<HTMLFormElement>(null);
  const nome = useMemo(() => `previa-${Math.random().toString(36).slice(2)}`, []);
  const json = useMemo(() => JSON.stringify(arquivos), [arquivos]);

  // Recarrega só quando a página ou a versão muda: edições pequenas (texto, cor) já aparecem ao vivo na prévia,
  // e recarregar a cada letra apagaria o que a pessoa está digitando.
  const jsonAtual = useRef(json);
  jsonAtual.current = json;
  useEffect(() => {
    const f = form.current;
    if (!f) return;
    (f.elements.namedItem("arquivos") as HTMLInputElement).value = jsonAtual.current;
    (f.elements.namedItem("pagina") as HTMLInputElement).value = pagina;
    f.submit();
  }, [pagina, versao]);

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
  }, [projetoId, mudarPagina, mudouDados, moldura]);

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
