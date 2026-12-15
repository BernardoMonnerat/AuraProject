import "server-only";
import { createHash, randomBytes } from "node:crypto";

/** Códigos de recuperação: 16 letras/números (80 bits), sem caracteres parecidos. Só o resumo vai para o banco. */
const LETRAS = "abcdefghijkmnpqrstuvwxyz23456789"; // 32: sem l, o, 0 e 1
export const QTD_CODIGOS = 8;

export function novosCodigos(): string[] {
  return Array.from({ length: QTD_CODIGOS }, () =>
    Array.from(randomBytes(16), (b) => LETRAS[b & 31])
      .join("")
      .replace(/(.{4})(?=.)/g, "$1-"),
  );
}
export const limparCodigo = (c: string) => c.toLowerCase().replace(/[^a-z0-9]/g, "");
export const resumoCodigo = (userId: string, codigo: string) => createHash("sha256").update(`${userId}:${limparCodigo(codigo)}`).digest("hex");
