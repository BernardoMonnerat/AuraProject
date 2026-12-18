import "server-only";
import http from "node:http";
import https from "node:https";
import dns from "node:dns";
import net from "node:net";
import { MAX_CHARS } from "./arquivos";

/**
 * Busca de conteúdo para os conectores "Planilha Google (link)" e "Página da internet".
 * Segurança (a Aura busca a pedido da pessoa, então o servidor não pode virar porta para a rede interna):
 * - só http/https nas portas 80 e 443, sem usuário e senha no endereço;
 * - o IP é conferido na hora da conexão (lookup próprio), então um DNS que troca de endereço não passa;
 * - redirecionamentos seguidos à mão (no máximo 3), cada um conferido de novo;
 * - no máximo 3 MB e 12 segundos; só texto, HTML, CSV ou JSON.
 */

export class ConectorErro extends Error {
  constructor(public codigo: "endereco" | "bloqueado" | "privada" | "grande" | "tipo" | "falhou" | "vazio") {
    super(codigo);
  }
}

const MAX_BYTES = 3 * 1024 * 1024;
const TEMPO_MS = 12_000;

const proibidos = new net.BlockList();
for (const [rede, bits] of [
  ["0.0.0.0", 8], ["10.0.0.0", 8], ["100.64.0.0", 10], ["127.0.0.0", 8], ["169.254.0.0", 16], ["172.16.0.0", 12],
  ["192.0.0.0", 24], ["192.0.2.0", 24], ["192.168.0.0", 16], ["198.18.0.0", 15], ["198.51.100.0", 24], ["203.0.113.0", 24], ["224.0.0.0", 3],
] as const) proibidos.addSubnet(rede, bits, "ipv4");
for (const [rede, bits] of [["::", 128], ["::1", 128], ["fc00::", 7], ["fe80::", 10], ["ff00::", 8], ["64:ff9b::", 96], ["2001:db8::", 32]] as const) proibidos.addSubnet(rede, bits, "ipv6");

function ipProibido(ip: string): boolean {
  const v4 = ip.startsWith("::ffff:") ? ip.slice(7) : ip;
  if (net.isIPv4(v4)) return proibidos.check(v4, "ipv4");
  if (net.isIPv6(ip)) return proibidos.check(ip, "ipv6");
  return true;
}

export const lookupSeguro: net.LookupFunction = (host, opts, cb) => {
  dns.lookup(host, { ...opts, all: true }, (err, enderecos) => {
    if (err) return cb(err, "", 4);
    const lista = (enderecos as unknown as dns.LookupAddress[]) ?? [];
    const bom = lista.find((a) => !ipProibido(a.address));
    if (!bom || lista.some((a) => ipProibido(a.address))) return cb(new ConectorErro("bloqueado"), "", 4);
    if ((opts as { all?: boolean }).all) return (cb as unknown as (e: null, a: dns.LookupAddress[]) => void)(null, [bom]);
    cb(null, bom.address, bom.family);
  });
};

export function validarUrl(bruto: string): URL {
  let u: URL;
  try {
    u = new URL(bruto.trim());
  } catch {
    throw new ConectorErro("endereco");
  }
  if (u.protocol !== "https:" && u.protocol !== "http:") throw new ConectorErro("endereco");
  if (u.username || u.password) throw new ConectorErro("endereco");
  if (u.port && u.port !== "80" && u.port !== "443") throw new ConectorErro("bloqueado");
  const host = u.hostname.replace(/^\[|\]$/g, "");
  if (net.isIP(host) && ipProibido(host)) throw new ConectorErro("bloqueado");
  if (host === "localhost" || host.endsWith(".localhost") || host.endsWith(".internal") || host.endsWith(".local")) throw new ConectorErro("bloqueado");
  return u;
}

type Resposta = { tipo: string; corpo: string; url: URL };

function pedir(u: URL): Promise<{ status: number; local?: string; tipo: string; corpo: Buffer }> {
  return new Promise((resolve, reject) => {
    const mod = u.protocol === "https:" ? https : http;
    const req = mod.request(
      u,
      { method: "GET", lookup: lookupSeguro, timeout: TEMPO_MS, headers: { "User-Agent": "AuraBot/1.0 (+leitura a pedido do usuario)", Accept: "text/html,text/plain,text/csv,application/json;q=0.9,*/*;q=0.1" } },
      (res) => {
        const status = res.statusCode ?? 0;
        if (status >= 300 && status < 400) {
          res.resume();
          return resolve({ status, local: res.headers.location, tipo: "", corpo: Buffer.alloc(0) });
        }
        const partes: Buffer[] = [];
        let total = 0;
        res.on("data", (p: Buffer) => {
          total += p.length;
          if (total > MAX_BYTES) {
            req.destroy();
            reject(new ConectorErro("grande"));
            return;
          }
          partes.push(p);
        });
        res.on("end", () => resolve({ status, tipo: String(res.headers["content-type"] ?? ""), corpo: Buffer.concat(partes) }));
        res.on("error", () => reject(new ConectorErro("falhou")));
      },
    );
    req.on("timeout", () => req.destroy(new ConectorErro("falhou")));
    req.on("error", (e) => reject(e instanceof ConectorErro ? e : new ConectorErro("falhou")));
    req.end();
  });
}

async function buscar(inicio: URL): Promise<Resposta> {
  let u = inicio;
  for (let i = 0; i <= 3; i++) {
    const r = await pedir(u);
    if (r.local) {
      u = validarUrl(new URL(r.local, u).toString());
      continue;
    }
    if (r.status === 401 || r.status === 403) throw new ConectorErro("privada");
    if (r.status < 200 || r.status >= 300) throw new ConectorErro("falhou");
    const tipo = r.tipo.toLowerCase();
    if (!/text\/|application\/(json|xhtml\+xml|csv)/.test(tipo)) throw new ConectorErro("tipo");
    return { tipo, corpo: r.corpo.toString("utf8"), url: u };
  }
  throw new ConectorErro("falhou");
}

const ENTIDADES: Record<string, string> = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " " };
function decodificar(s: string) {
  return s.replace(/&(#x?[0-9a-f]+|[a-z]+);/gi, (m, e: string) => {
    if (e[0] === "#") {
      const n = e[1]?.toLowerCase() === "x" ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10);
      return Number.isFinite(n) && n > 0 && n < 0x110000 ? String.fromCodePoint(n) : m;
    }
    return ENTIDADES[e.toLowerCase()] ?? m;
  });
}

/** HTML → texto simples (sem scripts, estilos e menus de navegação). */
export function htmlParaTexto(html: string): { titulo: string; texto: string } {
  const titulo = decodificar(html.match(/<title[^>]*>([\s\S]*?)<\/title>/i)?.[1]?.trim() ?? "").slice(0, 120);
  const corpo = html
    .replace(/<(script|style|noscript|svg|template|iframe|nav|footer|head)[\s\S]*?<\/\1>/gi, " ")
    .replace(/<!--[\s\S]*?-->/g, " ")
    .replace(/<(br|\/p|\/div|\/li|\/h[1-6]|\/tr|\/section|\/article)[^>]*>/gi, "\n")
    .replace(/<li[^>]*>/gi, "\n• ")
    .replace(/<[^>]+>/g, " ");
  const texto = decodificar(corpo)
    .replace(/[ \t\f\v ]+/g, " ")
    .replace(/ *\n */g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
  return { titulo, texto };
}

function cortar(t: string) {
  return t.length > MAX_CHARS ? { texto: t.slice(0, MAX_CHARS), cortado: true } : { texto: t, cortado: false };
}

export async function lerPagina(endereco: string): Promise<{ nome: string; texto: string; cortado: boolean }> {
  const r = await buscar(validarUrl(endereco));
  let titulo = r.url.hostname;
  let texto = r.corpo;
  if (r.tipo.includes("html")) {
    const h = htmlParaTexto(r.corpo);
    titulo = h.titulo || titulo;
    texto = h.texto;
  }
  if (texto.trim().length < 20) throw new ConectorErro("vazio");
  return { nome: `${titulo} (${r.url.hostname})`.slice(0, 120), ...cortar(`Fonte: ${r.url.toString()}\n\n${texto}`) };
}

/** Aceita o link normal da planilha (…/spreadsheets/d/ID/edit#gid=0) e lê a aba como CSV. */
export async function lerPlanilha(endereco: string): Promise<{ nome: string; texto: string; cortado: boolean }> {
  let u: URL;
  try {
    u = new URL(endereco.trim());
  } catch {
    throw new ConectorErro("endereco");
  }
  const id = u.hostname === "docs.google.com" ? u.pathname.match(/\/spreadsheets\/d\/([a-zA-Z0-9_-]{20,})/)?.[1] : undefined;
  if (!id) throw new ConectorErro("endereco");
  const gid = (u.hash.match(/gid=(\d+)/) ?? u.search.match(/gid=(\d+)/))?.[1] ?? "0";
  const r = await buscar(new URL(`https://docs.google.com/spreadsheets/d/${id}/export?format=csv&gid=${gid}`));
  // Planilha fechada: o Google devolve a página de login em HTML em vez do CSV.
  if (r.tipo.includes("html")) throw new ConectorErro("privada");
  if (!r.corpo.trim()) throw new ConectorErro("vazio");
  const linhas = r.corpo.split(/\r?\n/).length;
  return { nome: `Planilha Google (${linhas} linhas)`, ...cortar(`Planilha Google, aba ${gid}, em CSV:\n\n${r.corpo}`) };
}
