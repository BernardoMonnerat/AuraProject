import { acao } from "@/lib/admin-api/guarda";
import { cancelarCartao, validarCancelarCartao } from "@/lib/admin-api/acoes";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Cancela no Mercado Pago a assinatura no cartão do chat ou do Studio. Corpo: { produto, motivo }. */
export const POST = acao("cancelar-cartao", validarCancelarCartao, cancelarCartao);
