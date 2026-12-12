/**
 * In-memory sliding-window rate limiter (per server instance).
 *
 * Honest scope: on Vercel each warm instance keeps its own counters, so this is burst protection,
 * not a global limit. The durable limits live in the database (per-minute, in-flight, daily) and
 * at the edge (Vercel WAF rate limiting — see SECURITY-CHECKLIST.md). Defense in depth, three layers.
 *
 * Memória: no máximo MAX_KEYS chaves. Quando enche, sai primeiro o que já venceu e depois as chaves usadas
 * há mais tempo; nunca zera tudo (zerar devolveria a cota de quem está no limite justo na hora do ataque).
 * Chaves com IPv6 são agrupadas por /64 (ver ipParaLimite), senão cada endereço do bloco viraria uma chave nova.
 */
import "server-only";
import { isIP } from "node:net";
import { ipParaLimite } from "./security";

interface Bucket {
  hits: number[];
  windowMs: number;
}

const buckets = new Map<string, Bucket>(); // ordem = uso mais antigo primeiro (cada hit move a chave para o fim)
const MAX_KEYS = 20_000;
let lastSweep = Date.now();

function sweep(now: number) {
  if (now - lastSweep < 60_000 && buckets.size < MAX_KEYS) return;
  lastSweep = now;
  for (const [key, b] of buckets) {
    b.hits = b.hits.filter((t) => now - t < b.windowMs);
    if (b.hits.length === 0) buckets.delete(key);
  }
  // Ainda cheio: descarta as chaves usadas há mais tempo até sobrar folga (10%).
  if (buckets.size >= MAX_KEYS) {
    let sobra = buckets.size - Math.floor(MAX_KEYS * 0.9);
    for (const key of buckets.keys()) {
      if (sobra-- <= 0) break;
      buckets.delete(key);
    }
  }
}

/** "prefixo:IP" com IPv6 vira "prefixo:<rede /64>"; outras chaves (ids de conta etc.) ficam como estão. */
function normalizarChave(key: string): string {
  const i = key.indexOf(":");
  if (i < 0) return key;
  const resto = key.slice(i + 1);
  return isIP(resto) === 6 ? `${key.slice(0, i)}:${ipParaLimite(resto)}` : key;
}

export interface LimitResult {
  ok: boolean;
  remaining: number;
  retryAfterSec: number;
}

/** Records one hit for `key` and tells whether it is within `limit` per `windowMs`. */
export function hit(key: string, limit: number, windowMs: number): LimitResult {
  const now = Date.now();
  sweep(now);
  const k = normalizarChave(key);
  const b = buckets.get(k) ?? { hits: [], windowMs };
  b.windowMs = Math.max(b.windowMs, windowMs);
  b.hits = b.hits.filter((t) => now - t < windowMs);
  buckets.delete(k); // reinsere no fim: vira a chave usada mais recentemente
  if (b.hits.length >= limit) {
    const retryAfterSec = Math.max(1, Math.ceil((b.hits[0] + windowMs - now) / 1000));
    buckets.set(k, b);
    return { ok: false, remaining: 0, retryAfterSec };
  }
  b.hits.push(now);
  buckets.set(k, b);
  return { ok: true, remaining: limit - b.hits.length, retryAfterSec: 0 };
}
