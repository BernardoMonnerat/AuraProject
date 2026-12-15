import { leitura } from "@/lib/admin-api/guarda";
import { listaDeEspera } from "@/lib/admin-api/leituras";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Lista de espera da landing, mais novos primeiro: ?pagina= (50 por página). */
export const GET = leitura((c) => listaDeEspera(c));
