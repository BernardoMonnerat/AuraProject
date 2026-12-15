import { leitura } from "@/lib/admin-api/guarda";
import { fichaDoCliente } from "@/lib/admin-api/leituras";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Ficha de uma conta: chat, Studio, cartão, pagamentos, uso, equipe, indicação e ações da admin. Sem conteúdo de conversa. */
export const GET = leitura((c, p) => fichaDoCliente(c, p.id));
