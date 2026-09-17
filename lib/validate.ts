/**
 * Tiny schema helpers for API payloads (no dependency). Every rule is explicit and server-side.
 * Each helper returns a clean value or throws ValidationError with a message safe to show.
 */
export class ValidationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "ValidationError";
  }
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function isRecord(v: unknown): v is Record<string, unknown> {
  return typeof v === "object" && v !== null && !Array.isArray(v);
}

/** Strips NUL bytes and trims. */
export function cleanText(v: unknown): string {
  return String(v ?? "").replace(/\u0000/g, "").trim();
}

export function str(v: unknown, opts: { field: string; max: number; min?: number; optional?: boolean }): string {
  if (v === undefined || v === null || v === "") {
    if (opts.optional) return "";
    throw new ValidationError(`${opts.field} is required.`);
  }
  if (typeof v !== "string") throw new ValidationError(`${opts.field} must be text.`);
  const s = cleanText(v);
  if (opts.min && s.length < opts.min) throw new ValidationError(`${opts.field} is too short.`);
  if (s.length > opts.max) throw new ValidationError(`${opts.field} is too long (max ${opts.max} characters).`);
  return s;
}

export function oneOf<T extends string>(v: unknown, values: readonly T[], fallback: T): T {
  return typeof v === "string" && (values as readonly string[]).includes(v) ? (v as T) : fallback;
}

export function bool(v: unknown, fallback: boolean): boolean {
  return typeof v === "boolean" ? v : fallback;
}

export function uuidOrNull(v: unknown): string | null {
  return typeof v === "string" && UUID.test(v) ? v.toLowerCase() : null;
}

/** Rejects payloads carrying keys we don't know — a cheap tell for tampering scripts. */
export function rejectUnknownKeys(body: Record<string, unknown>, allowed: readonly string[]) {
  for (const k of Object.keys(body)) {
    if (!allowed.includes(k)) throw new ValidationError(`Unexpected field: ${k.slice(0, 40)}.`);
  }
}
