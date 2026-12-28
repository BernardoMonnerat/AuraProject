/**
 * Aura Atelier: peças da edição visual e da checagem antes de publicar. Sem IA e sem servidor: tudo aqui é conta
 * feita em cima do HTML do projeto, então não gasta nada da cota da pessoa.
 *
 * Como o clique na prévia vira mudança no código: antes de mostrar a página, cada etiqueta do <body> ganha um número
 * (data-aura-i, só na prévia). O clique devolve esse número e aqui achamos a mesma etiqueta no arquivo original.
 */
import { ARQUIVO_REGRAS, ehImagem, type Arquivos } from "./code";

// ---------------------------------------------------------------- HTML → elementos

export type Elemento = { i: number; nome: string; ini: number; abre: number; conteudoFim: number; fim: number; pai: number };

const SEM_FIM = new Set(["area", "base", "br", "col", "embed", "hr", "img", "input", "link", "meta", "source", "track", "wbr"]);
const ETIQUETA = /<!--[\s\S]*?-->|<(script|style|textarea|title)\b(?:"[^"]*"|'[^']*'|[^"'>])*>[\s\S]*?<\/\1\s*>|<(\/?)([a-zA-Z][\w-]*)((?:"[^"]*"|'[^']*'|[^"'>])*)>/gi;

/** Todos os elementos do <body>, na ordem em que abrem. */
export function elementos(html: string): Elemento[] {
  const inicio = html.search(/<body[\s>]/i);
  const lista: Elemento[] = [];
  const pilha: number[] = [];
  const re = new RegExp(ETIQUETA.source, "gi");
  re.lastIndex = Math.max(0, inicio);
  for (let m = re.exec(html); m; m = re.exec(html)) {
    if (m[0].startsWith("<!--") || m[1]) continue;
    const nome = m[3].toLowerCase();
    const ini = m.index;
    const fimTag = ini + m[0].length;
    if (m[2]) {
      const onde = pilha.findLastIndex((x) => lista[x].nome === nome);
      if (onde < 0) continue;
      // Etiquetas que ficaram sem fechar (p, li) terminam onde a de fora termina.
      for (const x of pilha.splice(onde)) {
        lista[x].conteudoFim = ini;
        lista[x].fim = lista[x].nome === nome ? fimTag : ini;
      }
      continue;
    }
    const i = lista.length;
    lista.push({ i, nome, ini, abre: fimTag, conteudoFim: fimTag, fim: fimTag, pai: pilha[pilha.length - 1] ?? -1 });
    if (!SEM_FIM.has(nome) && !/\/\s*>$/.test(m[0])) pilha.push(i);
  }
  for (const x of pilha) lista[x].conteudoFim = lista[x].fim = html.length;
  return lista;
}

/** A página com cada elemento numerado (só para a prévia). */
export function numerar(html: string): string {
  let out = html;
  for (const e of elementos(html).reverse()) {
    const p = e.ini + 1 + e.nome.length;
    out = out.slice(0, p) + ` data-aura-i="${e.i}"` + out.slice(p);
  }
  return out;
}

const escapar = (t: string) => t.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
const escaparAttr = (t: string) => t.replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;");
const ENTIDADES: Record<string, string> = { "&amp;": "&", "&lt;": "<", "&gt;": ">", "&quot;": '"', "&#39;": "'", "&nbsp;": " " };

/** Texto do elemento, quando dá para editar direto (só texto e quebras de linha dentro). Senão, null. */
export function textoEditavel(html: string, i: number): string | null {
  const els = elementos(html);
  const e = els[i];
  if (!e || SEM_FIM.has(e.nome) || e.nome === "body") return null;
  if (els.some((x) => x.pai === i && x.nome !== "br")) return null;
  const dentro = html.slice(e.abre, e.conteudoFim);
  if (/<!--|<(script|style|textarea)/i.test(dentro)) return null;
  const t = dentro.replace(/\s+/g, " ").replace(/\s*<br[^>]*>\s*/gi, "\n").replace(/&(amp|lt|gt|quot|#39|nbsp);/g, (x) => ENTIDADES[x] ?? x).trim();
  return t || null;
}

export function trocarTexto(html: string, i: number, texto: string): string {
  const e = elementos(html)[i];
  if (!e || textoEditavel(html, i) === null) return html;
  return html.slice(0, e.abre) + escapar(texto.trim()).replace(/\n/g, "<br>") + html.slice(e.conteudoFim);
}

const ATRIBUTO = (nome: string) => new RegExp(`(\\s)${nome}\\s*=\\s*("[^"]*"|'[^']*'|[^\\s"'>]+)`, "i");

export function lerAtributo(html: string, i: number, nome: string): string | null {
  const e = elementos(html)[i];
  const m = e && html.slice(e.ini, e.abre).match(ATRIBUTO(nome));
  return m ? m[2].replace(/^["']|["']$/g, "").replace(/&(amp|lt|gt|quot|#39);/g, (x) => ENTIDADES[x] ?? x) : null;
}

/** Muda (ou cria) um atributo. Só os da lista: nada de on... nem javascript:. */
export function mudarAtributo(html: string, i: number, nome: "href" | "src" | "alt" | "style", valor: string): string {
  const e = elementos(html)[i];
  if (!e || /^\s*(javascript|vbscript):/i.test(valor)) return html;
  const tag = html.slice(e.ini, e.abre);
  const novo = ` ${nome}="${escaparAttr(valor.trim())}"`;
  const p = 1 + e.nome.length;
  const nova = ATRIBUTO(nome).test(tag) ? tag.replace(ATRIBUTO(nome), () => novo) : tag.slice(0, p) + novo + tag.slice(p);
  return html.slice(0, e.ini) + nova + html.slice(e.abre);
}

export type Estilo = Partial<Record<"color" | "background-color" | "font-size" | "font-weight" | "text-align" | "border-radius" | "padding", string>>;

/** Aplica estilos no próprio elemento. Valor vazio tira o estilo. */
export function mudarEstilo(html: string, i: number, estilo: Estilo): string {
  const atual = new Map(
    (lerAtributo(html, i, "style") ?? "")
      .split(/;(?![^(]*\))/)
      .map((d) => d.trim())
      .filter(Boolean)
      .map((d) => [d.slice(0, d.indexOf(":")).trim(), d.slice(d.indexOf(":") + 1).trim()] as const),
  );
  for (const [k, v] of Object.entries(estilo)) {
    if (!v) atual.delete(k);
    else if (/^[#\w\s.%(),-]{1,60}$/.test(v)) atual.set(k, v);
  }
  return mudarAtributo(html, i, "style", [...atual].map(([k, v]) => `${k}: ${v}`).join("; "));
}

export function apagarElemento(html: string, i: number): string {
  const e = elementos(html)[i];
  if (!e || e.nome === "body") return html;
  return html.slice(0, e.ini).replace(/[ \t]+$/, "") + html.slice(e.fim).replace(/^[ \t]*\n/, "");
}

export function duplicarElemento(html: string, i: number): string {
  const e = elementos(html)[i];
  if (!e || e.nome === "body") return html;
  // A cópia não leva o id: dois elementos com o mesmo id quebram links e scripts.
  const copia = html.slice(e.ini, e.abre).replace(ATRIBUTO("id"), "") + html.slice(e.abre, e.fim);
  return html.slice(0, e.fim) + "\n" + copia + html.slice(e.fim);
}

/** Troca de lugar com o irmão de cima (-1) ou de baixo (1). */
export function moverElemento(html: string, i: number, lado: -1 | 1): string {
  const els = elementos(html);
  const e = els[i];
  if (!e) return html;
  const irmaos = els.filter((x) => x.pai === e.pai);
  const outro = irmaos[irmaos.indexOf(e) + lado];
  if (!outro) return html;
  const [a, b] = lado < 0 ? [outro, e] : [e, outro];
  return html.slice(0, a.ini) + html.slice(b.ini, b.fim) + html.slice(a.fim, b.ini) + html.slice(a.ini, a.fim) + html.slice(b.fim);
}

// ---------------------------------------------------------------- Cores do site

export type CorDoSite = { arquivo: string; nome: string; valor: string };

/** Cores definidas como variáveis no CSS (--cor: #e4572e): mudar uma muda o site inteiro. */
export function coresDoSite(a: Arquivos): CorDoSite[] {
  const out: CorDoSite[] = [];
  for (const [arquivo, c] of Object.entries(a)) {
    if (!/\.(css|html)$/.test(arquivo)) continue;
    const raiz = c.match(/:root\s*\{([^}]*)\}/)?.[1];
    if (!raiz) continue;
    for (const m of raiz.matchAll(/(--[\w-]+)\s*:\s*(#[0-9a-fA-F]{6}|#[0-9a-fA-F]{3})\s*(?:;|$)/g)) {
      const v = m[2].length === 4 ? "#" + [...m[2].slice(1)].map((x) => x + x).join("") : m[2];
      if (!out.some((x) => x.nome === m[1])) out.push({ arquivo, nome: m[1], valor: v.toLowerCase() });
    }
  }
  return out.slice(0, 16);
}

export function trocarCor(a: Arquivos, cor: CorDoSite, valor: string): Arquivos {
  if (!/^#[0-9a-f]{6}$/i.test(valor) || a[cor.arquivo] === undefined) return a;
  const nova = a[cor.arquivo].replace(/:root\s*\{[^}]*\}/, (bloco) => bloco.replace(new RegExp(`(${cor.nome}\\s*:\\s*)#[0-9a-fA-F]{3,6}`), `$1${valor}`));
  return { ...a, [cor.arquivo]: nova };
}

// ---------------------------------------------------------------- Checagem antes de publicar

export type CodigoChecagem =
  | "titulo" | "descricao" | "celular" | "h1" | "alt" | "link" | "exemplo" | "segredo" | "dados_abertos" | "formulario" | "compartilhar";
export type Achado = { codigo: CodigoChecagem; grave: boolean; onde: string; detalhe?: string };

const SEGREDO = /\b(sk-[A-Za-z0-9_-]{20,}|sk_live_[A-Za-z0-9]{10,}|AIza[0-9A-Za-z_-]{30,}|ghp_[A-Za-z0-9]{30,}|APP_USR-[\w-]{20,}|AKIA[0-9A-Z]{16}|eyJ[\w-]{20,}\.eyJ[\w-]{20,}\.[\w-]{10,})\b/;
const EXEMPLO = /lorem ipsum|(seu|sua) (endereço|telefone|foto|e-?mail|texto|logo)( aqui)?\b|your (address|phone|photo|email|text|logo) here|https:\/\/wa\.me\/(?=["'\s?])|wa\.me\/(55)?(0{6,}|9{8,}|119{6,}|11999999999)|\(00\)|exemplo@|example@/i;
/** Coleções que costumam guardar dados de pessoas. */
export const PESSOAL = /^(?!privado-).*(contato|lead|cadastro|cliente|agenda|reserva|pedido|inscri|interessad|orcament|mensage|contact|customer|client|booking|appointment|order|signup|subscriber|message|quote|waitlist)/;

export const colecoesDe = (a: Arquivos) =>
  [...new Set(Object.entries(a).filter(([c]) => !ehImagem(c)).flatMap(([, v]) => [...v.matchAll(/Aura\.dados\(\s*["'`]([a-z0-9_-]{1,40})["'`]/g)].map((m) => m[1])))].sort();

/** Confere o site como um revisor faria: o que quebra, o que expõe dados e o que atrapalha aparecer no Google. */
export function conferir(a: Arquivos): Achado[] {
  const out: Achado[] = [];
  const por = (codigo: CodigoChecagem, grave: boolean, onde: string, detalhe?: string) => {
    if (!out.some((x) => x.codigo === codigo && x.onde === onde && x.detalhe === detalhe)) out.push({ codigo, grave, onde, detalhe });
  };
  for (const [c, v] of Object.entries(a)) {
    if (ehImagem(c) || c === ARQUIVO_REGRAS) continue;
    if (SEGREDO.test(v)) por("segredo", true, c);
    if (/\.(html|js)$/.test(c)) {
      const ex = v.match(EXEMPLO);
      if (ex) por("exemplo", false, c, ex[0].slice(0, 40));
    }
    if (!c.endsWith(".html")) continue;
    const titulo = v.match(/<title[^>]*>([\s\S]*?)<\/title>/i)?.[1].trim();
    if (!titulo) por("titulo", false, c);
    if (!/<meta[^>]+name=["']description["'][^>]+content=["'][^"']{20,}|<meta[^>]+content=["'][^"']{20,}["'][^>]+name=["']description["']/i.test(v)) por("descricao", false, c);
    if (!/<meta[^>]+name=["']viewport["']/i.test(v)) por("celular", true, c);
    if (!/<h1[\s>]/i.test(v)) por("h1", false, c);
    if (!/property=["']og:title["']/i.test(v)) por("compartilhar", false, c);
    if ([...v.matchAll(/<img\b[^>]*>/gi)].some((m) => !/\balt\s*=/i.test(m[0]))) por("alt", false, c);
    const pasta = c.includes("/") ? c.slice(0, c.lastIndexOf("/") + 1) : "";
    for (const m of v.matchAll(/\b(?:href|src)=["']([^"'#?]+)[^"']*["']/gi)) {
      const h = m[1];
      if (/^([a-z]+:|\/\/)/i.test(h) || h.includes("${")) continue;
      const partes: string[] = [];
      for (const p of (h.startsWith("/") ? h.slice(1) : pasta + h).split("/")) if (p === "..") partes.pop(); else if (p && p !== ".") partes.push(p);
      const alvo = partes.join("/");
      if (alvo && a[alvo] === undefined) por("link", true, c, h);
    }
    if (/<form\b/i.test(v) && !/<form\b[^>]*\baction=["']https?:/i.test(v) && !Object.values(a).some((x) => /addEventListener\(\s*["']submit|onsubmit/i.test(x))) por("formulario", true, c);
  }
  for (const c of colecoesDe(a)) if (PESSOAL.test(c)) por("dados_abertos", true, c);
  return out.sort((x, y) => Number(y.grave) - Number(x.grave));
}

// ---------------------------------------------------------------- Conversa da prévia com o editor

/**
 * Script posto na prévia (nunca no site publicado): avisa erros da página e, com a edição ligada, devolve o elemento
 * clicado. Só obedece à janela de cima (o editor).
 */
export function ajudanteEditor(pagina: string) {
  return `<script>(function(){if(parent===window)return;var P=${JSON.stringify(pagina)},on=false,at=null,n=0;
function m(o){o.atelier=1;o.pagina=P;parent.postMessage(o,"*")}
function erro(t,d){if(n++<5)m({op:"erro",texto:String(t).slice(0,300),onde:String(d||"").slice(0,120)})}
addEventListener("error",function(e){if(e.target&&e.target!==window&&e.target.tagName){var u=e.target.src||e.target.href;if(u&&!/^data:/.test(u))erro("Arquivo não carregou: "+u.split("?")[0].slice(-100),e.target.tagName);return}erro(e.message,(String(e.filename||"").indexOf("data:")===0?"":String(e.filename||"").split("/").pop())+":"+(e.lineno||0))},true);
addEventListener("unhandledrejection",function(e){erro(e.reason&&e.reason.message||e.reason,"promessa")});
var st=document.createElement("style");st.textContent="[data-aura-hover]{outline:2px dashed #38bdf8!important;outline-offset:2px!important;cursor:pointer!important}[data-aura-sel]{outline:2px solid #2563eb!important;outline-offset:2px!important}";
function limpa(a){document.querySelectorAll("["+a+"]").forEach(function(x){x.removeAttribute(a)})}
function hex(c){var r=/rgba?\\((\\d+), ?(\\d+), ?(\\d+)(?:, ?([\\d.]+))?\\)/.exec(c);if(!r||r[4]==="0")return"";return"#"+[1,2,3].map(function(i){return("0"+(+r[i]).toString(16)).slice(-2)}).join("")}
function manda(x){var b=x.closest("[data-aura-i]"),c=getComputedStyle(x),k=x.cloneNode(false);k.removeAttribute("data-aura-i");k.removeAttribute("data-aura-sel");k.removeAttribute("data-aura-hover");
m({op:"sel",i:b?+b.getAttribute("data-aura-i"):-1,direto:b===x,tag:x.tagName.toLowerCase(),texto:(x.innerText||x.alt||"").trim().slice(0,200),html:k.outerHTML.slice(0,300),css:{cor:hex(c.color),fundo:hex(c.backgroundColor),tamanho:Math.round(parseFloat(c.fontSize)),alinhar:c.textAlign,negrito:+c.fontWeight>=600,canto:Math.round(parseFloat(c.borderTopLeftRadius))||0}})}
addEventListener("mouseover",function(e){if(!on)return;limpa("data-aura-hover");if(e.target.setAttribute&&e.target!==document.body)e.target.setAttribute("data-aura-hover","")},true);
addEventListener("dblclick",function(e){if(!on)return;var x=e.target,b=x.closest&&x.closest("[data-aura-i]");if(!b||b!==x||[].some.call(x.children,function(c){return c.tagName!=="BR"})||/^(BODY|HTML|IMG|INPUT|TEXTAREA|SELECT)$/.test(x.tagName))return;e.preventDefault();x.contentEditable="true";x.focus();
function fim(){x.removeEventListener("blur",fim);x.removeEventListener("keydown",tecla);x.removeAttribute("contenteditable");m({op:"textoNovo",i:+x.getAttribute("data-aura-i"),v:x.innerText})}
function tecla(k){if(k.key==="Enter"&&!k.shiftKey){k.preventDefault();x.blur()}if(k.key==="Escape")x.blur()}
x.addEventListener("blur",fim);x.addEventListener("keydown",tecla)},true);
["click","submit"].forEach(function(t){addEventListener(t,function(e){if(!on)return;if(e.target.isContentEditable)return;e.preventDefault();e.stopPropagation();if(t!=="click")return;limpa("data-aura-sel");limpa("data-aura-hover");at=e.target;at.setAttribute("data-aura-sel","");manda(at)},true)});
var espera;addEventListener("scroll",function(){clearTimeout(espera);espera=setTimeout(function(){m({op:"rolou",y:Math.round(scrollY)})},120)},{passive:true});
addEventListener("message",function(e){var d=e.data;if(e.source!==parent||!d||d.atelierEditor!==1)return;
if(d.op==="ligar"){on=!!d.on;if(on&&!st.parentNode)document.head.appendChild(st);if(!on){limpa("data-aura-hover");limpa("data-aura-sel");at=null}}
if(d.op==="rolar")scrollTo({top:+d.y||0,behavior:"instant"});
if(d.op==="cor"&&/^--[\\w-]+$/.test(d.nome))document.documentElement.style.setProperty(d.nome,d.v);
var x=d.i>=0?document.querySelector('[data-aura-i="'+(+d.i)+'"]'):null;if(!x)return;
if(d.op==="marcar"){limpa("data-aura-sel");x.setAttribute("data-aura-sel","")}
if(d.op==="subir"){var p=x.parentElement&&x.parentElement.closest("[data-aura-i]");if(p&&p!==document.body){limpa("data-aura-sel");p.setAttribute("data-aura-sel","");manda(p)}}
if(d.op==="texto")x.innerText=d.v;
if(d.op==="estilo")for(var k in d.v)x.style.setProperty(k,d.v[k]);});
addEventListener("DOMContentLoaded",function(){m({op:"pronto"})})})();</script>`;
}

/** IAs que o Atelier aceita quando a pessoa escolhe (as boas em código), por nível. */
export const IA_CODIGO = {
  leve: ["claude-haiku", "gpt-mini"],
  medio: ["claude-medio", "gpt-medio", "gemini-medio", "grok"],
  top: ["claude-sonnet", "gpt", "gemini-pro"],
} as const satisfies Record<"leve" | "medio" | "top", readonly string[]>;

/** Direções visuais para começar: entram no pedido e dão personalidade ao site. */
export const ESTILOS = [
  { id: "limpo", cores: ["#ffffff", "#0f172a", "#2563eb"], pt: "Limpo e moderno", en: "Clean & modern", ia: "clean and modern: generous white space, crisp sans-serif type, one strong accent color, subtle shadows" },
  { id: "elegante", cores: ["#f6f1e7", "#2b2118", "#a9794a"], pt: "Elegante", en: "Elegant", ia: "elegant and refined: serif display headings, warm neutral palette, thin lines, editorial layout" },
  { id: "vibrante", cores: ["#ffd23f", "#ee4266", "#3b1f8f"], pt: "Vibrante", en: "Vibrant", ia: "vibrant and playful: bold saturated colors, big rounded shapes, oversized type, energetic sections" },
  { id: "escuro", cores: ["#070b18", "#38bdf8", "#e2e8f0"], pt: "Escuro e tecnológico", en: "Dark & techy", ia: "dark and technological: near-black background, glowing accents, glassy cards, precise grid" },
  { id: "natural", cores: ["#eef3e6", "#3f5e3a", "#d9a441"], pt: "Natural", en: "Natural", ia: "natural and calm: earthy greens, organic shapes, soft textures made with CSS, friendly type" },
  { id: "negrito", cores: ["#ffffff", "#000000", "#ff4d00"], pt: "Impactante", en: "Bold", ia: "bold and graphic: black and white with one hot accent, huge headlines, strong contrast, asymmetric blocks" },
] as const;
export type EstiloId = (typeof ESTILOS)[number]["id"];
