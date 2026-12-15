import { leitura } from "@/lib/admin-api/guarda";
import { listarClientes } from "@/lib/admin-api/leituras";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Lista de clientes: ?busca= (2+ caracteres, e-mail e nome), ?plano=free|pro|business, ?pagina= (50 por página). */
export const GET = leitura((c) => listarClientes(c));
