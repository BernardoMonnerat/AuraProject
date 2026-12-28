import { createAdminClient, semBancoPermitido } from "@/lib/supabase/admin";
import { hit } from "@/lib/ratelimit";
import { clientIp, sameOriginStrict } from "@/lib/security";
import { ajudanteEditor, numerar } from "@/lib/atelier";
import { arquivosValidos, CAMINHO_OK, ehImagem, ehMidia, lerMidia, extensao, injetarNoHead, LIMITES_CODE, tamanhoProjeto, TIPOS } from "@/lib/code";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * Prévia do Aura Code quando não há banco (vitrine na Vercel): o navegador guarda o projeto e manda os arquivos
 * por um formulário para dentro da moldura da prévia. Cada servidor da Vercel tem a própria memória, então guardar
 * o rascunho no servidor não funciona sem banco. Esta rota não guarda nada: devolve a página pedida com o CSS e o
 * JavaScript do projeto embutidos, e o Aura Dados conversa com o editor (que guarda os registros no navegador).
 *
 * Só aceita envio da própria Aura (senão viraria um jeito de hospedar qualquer página no domínio) e só existe sem banco.
 */
export async function POST(req: Request) {
  if (createAdminClient() || !semBancoPermitido()) return new Response("Não encontrado", { status: 404 });
  if (!sameOriginStrict(req)) return new Response("Origem não permitida", { status: 403 });
  if (!hit(`code-previa:${clientIp(req)}`, 120, 60_000).ok) return new Response("Muitos acessos. Tente em 1 minuto.", { status: 429 });
  if (Number(req.headers.get("content-length") ?? 0) > LIMITES_CODE.bytesProjeto * 2) return new Response("Projeto grande demais", { status: 413 });

  const form = await req.formData().catch(() => null);
  let arquivos: ReturnType<typeof arquivosValidos> = null;
  try {
    arquivos = arquivosValidos(JSON.parse(String(form?.get("arquivos") ?? "")));
  } catch {}
  const pagina = String(form?.get("pagina") ?? "");
  if (!arquivos || tamanhoProjeto(arquivos) > LIMITES_CODE.bytesProjeto || !CAMINHO_OK.test(pagina) || !pagina.endsWith(".html") || arquivos[pagina] === undefined)
    return new Response("<!doctype html><meta charset=utf-8><p style='font-family:system-ui;color:#556;padding:2rem'>Página não encontrada.</p>", { status: 404, headers: cabecalhos() });

  const pasta = pagina.includes("/") ? pagina.slice(0, pagina.lastIndexOf("/") + 1) : "";
  const resolver = (href: string) => {
    if (/^(https?:|data:|\/\/|#|mailto:|tel:)/i.test(href)) return null;
    const partes = (href.startsWith("/") ? href.slice(1) : pasta + href).split(/[?#]/)[0].split("/");
    const fim: string[] = [];
    for (const p of partes) p === ".." ? fim.pop() : p && p !== "." && fim.push(p);
    return fim.join("/");
  };
  const a = arquivos;
  // Fotos do projeto viram endereços data: (no HTML e no CSS).
  const foto = (c: string | null) => (c && ehImagem(c) && a[c] !== undefined ? `data:${TIPOS[extensao(c)]};base64,${a[c]}` : null);
  const fotosNoCss = (css: string, base: string) =>
    css.replace(/url\(\s*["']?([^"')]+\.(?:webp|png|jpg))["']?\s*\)/gi, (t, u: string) => {
      const partes: string[] = [];
      for (const p of (u.startsWith("/") ? u.slice(1) : base + u).split("/")) p === ".." ? partes.pop() : p && p !== "." && partes.push(p);
      const d = foto(partes.join("/"));
      return d ? `url("${d}")` : t;
    });
  let html = numerar(a[pagina]);
  // CSS e JS do projeto embutidos na página.
  html = html.replace(/<link\b[^>]*\bhref=["']([^"']+\.css)["'][^>]*>/gi, (tag, href: string) => {
    const c = resolver(href);
    return c && a[c] !== undefined && /stylesheet/i.test(tag) ? `<style>${fotosNoCss(a[c], c.includes("/") ? c.slice(0, c.lastIndexOf("/") + 1) : "").replace(/<\/style/gi, "<\\/style")}</style>` : tag;
  });
  // Scripts viram endereços data: com os mesmos atributos (defer, type="module"...), para rodar na mesma ordem e hora.
  html = html.replace(/<script\b([^>]*)\bsrc=["']([^"']+\.js)["']([^>]*)>/gi, (tag, antes: string, src: string, depois: string) => {
    const c = resolver(src);
    if (!c || a[c] === undefined) return tag;
    return `<script${antes}src="data:text/javascript;base64,${Buffer.from(a[c]).toString("base64")}"${depois}>`;
  });
  html = html.replace(/\b(src)=["']([^"']+\.svg)["']/gi, (tag, attr: string, src: string) => {
    const c = resolver(src);
    return c && a[c] !== undefined ? `${attr}="data:image/svg+xml;charset=utf-8,${encodeURIComponent(a[c])}"` : tag;
  });
  html = html.replace(/\b(src)=["']([^"']+\.(?:webp|png|jpg))["']/gi, (tag, attr: string, src: string) => {
    const d = foto(resolver(src));
    return d ? `${attr}="${d}"` : tag;
  });
  html = fotosNoCss(html, pasta);
  // Vídeos, áudios e documentos guardados no próprio projeto (modo sem banco) viram endereços data:.
  html = html.replace(/\b(src|href|poster)=["']([^"']*midia\/[^"']+)["']/gi, (tag, attr: string, src: string) => {
    const c = resolver(src);
    const m = c && ehMidia(c) && a[c] !== undefined ? lerMidia(a[c]) : null;
    return m?.onde === "local" ? `${attr}="data:${m.tipo};base64,${m.base64}"` : tag;
  });
  const paginas = Object.keys(a).filter((c) => c.endsWith(".html"));
  html = injetarNoHead(html, ajudanteEditor(pagina) + ajudanteLocal(pagina, paginas));
  return new Response(html, { headers: cabecalhos() });
}

/** Aura Dados e links entre páginas pela conversa com o editor (postMessage), porque a prévia não tem servidor. */
function ajudanteLocal(pagina: string, paginas: string[]) {
  const P = JSON.stringify({ pagina, paginas });
  return `<script>(function(){var C=${P},n=0,e={};addEventListener("message",function(m){var d=m.data;if(m.source!==parent||!d||!d.auraResposta)return;var f=e[d.n];if(!f)return;delete e[d.n];d.erro?f[1](new Error(d.erro)):f[0](d.valor)});function r(o){return new Promise(function(s,j){var i=++n;e[i]=[s,j];o.n=i;o.aura=1;parent.postMessage(o,"*")})}window.Aura={entrar:function(s){return r({op:"entrar",senha:String(s||"")})},dados:function(c){return{listar:function(){return r({op:"listar",c:c})},adicionar:function(d){return r({op:"adicionar",c:c,d:d})},atualizar:function(id,d){return r({op:"atualizar",c:c,id:id,d:d})},apagar:function(id){return r({op:"apagar",c:c,id:id})}}}};document.addEventListener("click",function(v){var a=v.target&&v.target.closest&&v.target.closest("a[href]");if(!a)return;var h=a.getAttribute("href");if(!h||/^(https?:|mailto:|tel:|#)/i.test(h))return;var b=C.pagina.indexOf("/")>=0?C.pagina.slice(0,C.pagina.lastIndexOf("/")+1):"",p=(h.charAt(0)=="/"?h.slice(1):b+h).split(/[?#]/)[0],q=[];p.split("/").forEach(function(x){x==".."?q.pop():x&&x!="."&&q.push(x)});p=q.join("/");if(C.paginas.indexOf(p)>=0){v.preventDefault();parent.postMessage({aura:1,op:"pagina",pagina:p},"*")}})})();</script>`;
}

function cabecalhos() {
  return {
    "Content-Type": "text/html; charset=utf-8",
    "Content-Security-Policy": [
      "sandbox allow-scripts allow-forms allow-popups allow-popups-to-escape-sandbox allow-modals allow-downloads",
      "default-src https: data: blob: 'unsafe-inline' 'unsafe-eval'",
      "connect-src https:",
      "frame-ancestors 'self'",
      "base-uri 'none'",
      "object-src 'none'",
    ].join("; "),
    "X-Content-Type-Options": "nosniff",
    "Referrer-Policy": "no-referrer",
    "Cache-Control": "no-store",
    "X-Robots-Tag": "noindex, nofollow",
  };
}
