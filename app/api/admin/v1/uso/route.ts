import { leitura } from "@/lib/admin-api/guarda";
import { usoPorIa } from "@/lib/admin-api/leituras";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Uso e custo de IA por modelo, por tipo e por dia (?de=&ate=, AAAA-MM-DD, até 92 dias; padrão: os últimos 30). */
export const GET = leitura((c) => usoPorIa(c));
