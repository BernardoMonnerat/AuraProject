import { leitura } from "@/lib/admin-api/guarda";
import { equipes } from "@/lib/admin-api/leituras";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Equipes do Business: lugares, lugares usados, se vale, membros e papéis. Sem instruções da empresa nem token de convite. */
export const GET = leitura((c) => equipes(c));
