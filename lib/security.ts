/** Request-level guards shared by the API routes. Server only. */
import "server-only";
import { isIP } from "node:net";
import { siteUrlFromEnv } from "./env";

/** Valor usado quando não há IP confiável (fora da Vercel e sem AURA_CONFIAR_PROXY=1): todos dividem o mesmo balde. */
export const IP_SEM_PROXY = "sem-proxy";

function primeiroIp(v: string | null): string | null {
  const first = v?.split(",")[0]?.trim().slice(0, 64);
  return first && isIP(first) ? first : null;
}

/**
 * IP de quem chamou. Só serve para limite de uso, logs e o registro do Marco Civil; nunca para autorização.
 * - Na Vercel (process.env.VERCEL): só os cabeçalhos que a própria Vercel escreve (x-vercel-forwarded-for, x-real-ip).
 * - Fora dela: o x-forwarded-for só vale quando AURA_CONFIAR_PROXY=1 diz que há um proxy confiável na frente
 *   (que sobrescreve o cabeçalho, ex.: nginx `proxy_set_header X-Forwarded-For $remote_addr`). Sem isso, qualquer
 *   pessoa inventaria o próprio IP a cada pedido e fugiria dos limites; então usa um valor fixo.
 */
export function clientIp(req: Request): string {
  const h = req.headers;
  if (process.env.VERCEL) return primeiroIp(h.get("x-vercel-forwarded-for")) ?? primeiroIp(h.get("x-real-ip")) ?? "unknown";
  if (process.env.AURA_CONFIAR_PROXY === "1") return primeiroIp(h.get("x-real-ip")) ?? primeiroIp(h.get("x-forwarded-for")) ?? "unknown";
  return IP_SEM_PROXY;
}

/** Expande um IPv6 (com ::) para os 8 grupos. Devolve null se não for IPv6. */
function gruposIpv6(ip: string): string[] | null {
  if (isIP(ip) !== 6) return null;
  let s = ip.toLowerCase().split("%")[0];
  // IPv4 no fim (ex.: ::ffff:1.2.3.4) vira dois grupos hexadecimais.
  const v4 = s.match(/(\d+\.\d+\.\d+\.\d+)$/);
  if (v4) {
    const p = v4[1].split(".").map(Number);
    s = s.slice(0, -v4[1].length) + `${((p[0] << 8) | p[1]).toString(16)}:${((p[2] << 8) | p[3]).toString(16)}`;
  }
  const [esq, dir] = s.split("::");
  const a = esq ? esq.split(":") : [];
  const b = dir !== undefined && dir !== "" ? dir.split(":") : [];
  const faltam = 8 - a.length - b.length;
  const grupos = dir !== undefined ? [...a, ...Array(Math.max(0, faltam)).fill("0"), ...b] : a;
  return grupos.length === 8 ? grupos.map((g) => g.replace(/^0+(?=.)/, "")) : null;
}

/**
 * Chave de IP para limites: IPv4 inteiro; IPv6 agrupado por /64 (uma casa ou um servidor recebe um /64 inteiro,
 * então trocar o fim do endereço não pode render uma cota nova). IPv4 dentro de IPv6 (::ffff:a.b.c.d) vira o IPv4.
 */
export function ipParaLimite(ip: string): string {
  const g = gruposIpv6(ip);
  if (!g) return ip;
  if (g.slice(0, 5).every((x) => x === "0") && g[5] === "ffff") {
    const n = (parseInt(g[6], 16) << 16) | parseInt(g[7], 16);
    return [n >>> 24, (n >>> 16) & 255, (n >>> 8) & 255, n & 255].join(".");
  }
  return `${g.slice(0, 4).join(":")}::/64`;
}

/** Origins allowed to call mutating endpoints from a browser. */
export function allowedOrigins(): Set<string> {
  const set = new Set<string>([siteUrlFromEnv()]);
  if (process.env.NODE_ENV !== "production") set.add("http://localhost:3000");
  if (process.env.VERCEL_URL) set.add(`https://${process.env.VERCEL_URL}`);
  if (process.env.VERCEL_BRANCH_URL) set.add(`https://${process.env.VERCEL_BRANCH_URL}`);
  return set;
}

/**
 * CSRF defense in depth for cookie-authenticated mutations.
 * Supabase cookies are SameSite=Lax (cross-site POSTs don't carry them); this adds an explicit
 * Origin check for browsers that do send one. Requests without an Origin header (non-browser
 * clients, some same-origin cases) fall through to the session check.
 */
export function sameOrigin(req: Request): boolean {
  const origin = req.headers.get("origin");
  if (!origin) return true;
  if (allowedOrigins().has(origin)) return true;
  // The request's own host is always acceptable (covers preview deployments not listed in env).
  const host = req.headers.get("x-forwarded-host") ?? req.headers.get("host");
  try {
    return Boolean(host) && new URL(origin).host === host;
  } catch {
    return false;
  }
}

/**
 * Versão estrita para formulários que trocam a sessão (login): exige prova de que o pedido saiu desta origem.
 * Navegadores atuais mandam Origin em todo POST e Sec-Fetch-Site em todo pedido; sem nenhum dos dois, recusa.
 * Página com `referrer: no-referrer` (a de confirmar o link mágico) faz o Chrome mandar `Origin: null`: aí vale o
 * Sec-Fetch-Site, que nenhuma página consegue forjar (um formulário de outro site chega como `cross-site`).
 */
export function sameOriginStrict(req: Request): boolean {
  const site = req.headers.get("sec-fetch-site");
  if (site && site !== "same-origin") return false;
  const origin = req.headers.get("origin");
  if (!origin || origin === "null") return site === "same-origin";
  return sameOrigin(req);
}

/** JSON only: blocks form-encoded and text/plain bodies that a cross-site <form> could send. */
export function isJson(req: Request): boolean {
  const ct = req.headers.get("content-type") ?? "";
  return ct.toLowerCase().startsWith("application/json");
}

/**
 * Cheap size guard before parsing a body. Returns true when the declared size exceeds `maxBytes`.
 * Só olha o Content-Length (um corpo "chunked" passa): nas rotas novas use lerJson/lerCorpo, que medem de verdade.
 */
export function bodyTooLarge(req: Request, maxBytes: number): boolean {
  const len = Number(req.headers.get("content-length") ?? "0");
  return Number.isFinite(len) && len > maxBytes;
}

/**
 * Lê o corpo inteiro com limite real: conta os bytes enquanto chegam e para no primeiro que passar de `maxBytes`
 * (vale também para corpo sem Content-Length). Devolve null quando passa do limite ou a leitura falha.
 */
export async function lerCorpo(req: Request, maxBytes: number): Promise<Uint8Array<ArrayBuffer> | null> {
  if (bodyTooLarge(req, maxBytes)) return null;
  if (!req.body) return new Uint8Array(0);
  const reader = req.body.getReader();
  const partes: Uint8Array[] = [];
  let total = 0;
  try {
    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      total += value.byteLength;
      if (total > maxBytes) {
        await reader.cancel().catch(() => undefined);
        return null;
      }
      partes.push(value);
    }
  } catch {
    return null;
  }
  const tudo = new Uint8Array(total);
  let pos = 0;
  for (const p of partes) {
    tudo.set(p, pos);
    pos += p.byteLength;
  }
  return tudo;
}

export type LeituraJson = { ok: true; dados: unknown } | { ok: false; status: 400 | 413 };

/** JSON com limite real de tamanho (no lugar de bodyTooLarge + req.json()). 413 = grande demais; 400 = não é JSON. */
export async function lerJson(req: Request, maxBytes: number): Promise<LeituraJson> {
  if (bodyTooLarge(req, maxBytes)) return { ok: false, status: 413 };
  const bytes = await lerCorpo(req, maxBytes);
  if (!bytes) return { ok: false, status: 413 };
  try {
    return { ok: true, dados: JSON.parse(new TextDecoder("utf-8", { fatal: false }).decode(bytes)) as unknown };
  } catch {
    return { ok: false, status: 400 };
  }
}

/**
 * Para rotas que tratam JSON inválido como "sem corpo": devolve os dados (ou null) e se o corpo passou do limite.
 * Mede os bytes de verdade, como lerJson.
 */
export async function jsonComLimite(req: Request, maxBytes: number): Promise<{ grande: boolean; dados: unknown }> {
  const r = await lerJson(req, maxBytes);
  return r.ok ? { grande: false, dados: r.dados } : { grande: r.status === 413, dados: null };
}
