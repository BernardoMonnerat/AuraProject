import "server-only";
import { createClient } from "@/lib/supabase/server";
import { identidadeRecente } from "@/lib/segundo-fator";

/**
 * Para ações sensíveis: conta conectada e identidade confirmada há poucos minutos (código do app ou login recente).
 * Devolve "entrar" (sem conta), "confirmar" (pedir o código de novo) ou a conta.
 */
export async function contaComIdentidadeRecente() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { falta: "entrar" as const, user: null, supabase };
  const token = (await supabase.auth.getSession()).data.session?.access_token;
  if (!identidadeRecente(user, token)) return { falta: "confirmar" as const, user, supabase };
  return { falta: null, user, supabase };
}

/** Resposta padrão para o navegador abrir a janela "confirme que é você". */
export const pedirConfirmacao = () =>
  Response.json({ error: "Confirm it's you to continue.", codigo: "confirmar_identidade" }, { status: 403, headers: { "Cache-Control": "no-store" } });
