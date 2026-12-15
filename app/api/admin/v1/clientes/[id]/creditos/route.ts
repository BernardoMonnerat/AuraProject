import { acao } from "@/lib/admin-api/guarda";
import { ajustarCreditos, validarCreditos } from "@/lib/admin-api/acoes";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Soma ou tira créditos do Studio (o saldo nunca fica negativo). Corpo: { delta, motivo }. */
export const POST = acao("creditos", validarCreditos, ajustarCreditos);
