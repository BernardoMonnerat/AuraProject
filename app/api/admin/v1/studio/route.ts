import { leitura } from "@/lib/admin-api/guarda";
import { painelDoStudio } from "@/lib/admin-api/leituras";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** O Studio de todas as contas nos últimos 6 meses: o painel do dono, com a receita e o custo corrigidos. */
export const GET = leitura((c) => painelDoStudio(c));
