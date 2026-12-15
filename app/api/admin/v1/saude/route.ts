import { leitura } from "@/lib/admin-api/guarda";
import pacote from "@/package.json";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Saúde da API administrativa: a admin da Koda confere a chave, a versão da Aura e o contrato antes de usar o resto. */
export const GET = leitura(async (c) => ({ ok: true as const, versao: pacote.version, contrato: 1 as const, chave: c.chaveId }));
