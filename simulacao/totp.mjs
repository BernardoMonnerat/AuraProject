/** Código de 6 dígitos do aplicativo autenticador (TOTP, RFC 6238), em Node puro: o mesmo cálculo do celular. */
import { createHmac, randomBytes } from "node:crypto";

const BASE32 = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";
export const segredoTotp = () => Array.from(randomBytes(32), (b) => BASE32[b & 31]).join("");

export function codigoTotp(segredo, quando = Date.now()) {
  let bits = "";
  for (const c of segredo) bits += BASE32.indexOf(c).toString(2).padStart(5, "0");
  const chave = Buffer.from((bits.match(/.{8}/g) ?? []).map((b) => parseInt(b, 2)));
  const passo = Buffer.alloc(8);
  passo.writeBigUInt64BE(BigInt(Math.floor(quando / 30_000)));
  const h = createHmac("sha1", chave).update(passo).digest();
  const i = h[19] & 15;
  return String((h.readUInt32BE(i) & 0x7fffffff) % 1_000_000).padStart(6, "0");
}
