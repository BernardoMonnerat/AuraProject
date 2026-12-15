import { leitura } from "@/lib/admin-api/guarda";
import { indicacoes } from "@/lib/admin-api/leituras";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Indicações do Studio: quem indicou, quem foi indicado, se a indicação foi paga e os créditos dados. */
export const GET = leitura((c) => indicacoes(c));
