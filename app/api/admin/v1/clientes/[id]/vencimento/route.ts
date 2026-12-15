import { acao } from "@/lib/admin-api/guarda";
import { estenderVencimento, validarVencimento } from "@/lib/admin-api/acoes";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Estende o vencimento do plano do chat ou do Studio (sem assinatura no cartão). Corpo: { produto, dias, motivo }. */
export const POST = acao("vencimento", validarVencimento, estenderVencimento);
