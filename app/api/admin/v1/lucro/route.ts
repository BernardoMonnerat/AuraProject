import { leitura } from "@/lib/admin-api/guarda";
import { lucroPorPlano } from "@/lib/admin-api/leituras";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Lucro por plano no mês (?mes=AAAA-MM; padrão: o mês corrente, UTC). Receita do chat estimada; a do Studio, real. */
export const GET = leitura((c) => lucroPorPlano(c));
