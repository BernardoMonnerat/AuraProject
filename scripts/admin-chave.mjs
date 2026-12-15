/**
 * Gera uma chave nova da API administrativa (app/api/admin/v1). Não grava nada: só imprime.
 *
 *   node scripts/admin-chave.mjs              id padrão: koda-AAAA-MM (mês atual)
 *   node scripts/admin-chave.mjs koda-reserva
 *
 * A chave em claro vai só para o .env do servidor da admin da Koda. Na Aura (Vercel) entra só a linha
 * AURA_ADMIN_CHAVES=<id>:<sha256> (na rotação, somada às que já existem, separadas por vírgula).
 */
import { createHash, randomBytes } from "node:crypto";

const agora = new Date();
const id = process.argv[2] ?? `koda-${agora.getUTCFullYear()}-${String(agora.getUTCMonth() + 1).padStart(2, "0")}`;
if (!/^[a-z0-9-]{1,40}$/.test(id)) {
  console.error("O id só pode ter letras minúsculas, números e hífen (até 40). Ex.: koda-2026-12");
  process.exit(1);
}

const chave = "aak_" + randomBytes(24).toString("hex");
const hash = createHash("sha256").update(chave, "utf8").digest("hex");

console.log(`Chave (só no .env da admin da Koda; não cole em conversa nem em print):
${chave}

SHA-256 da chave:
${hash}

Na Aura (variáveis da Vercel), somada às chaves que já valem:
AURA_ADMIN_CHAVES=${id}:${hash}`);
