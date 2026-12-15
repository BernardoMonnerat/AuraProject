import "server-only";
import { createAdminClient } from "@/lib/supabase/admin";
import { clientIp } from "@/lib/security";
import { log } from "@/lib/log";

/**
 * Marco Civil, art. 15: guarda IP, data e hora de cada entrada por 6 meses (tabela registros_acesso, só servidor).
 * Nunca impede o login: se a chave de serviço faltar ou a gravação falhar, só registra o erro.
 */
export async function registrarAcesso(request: Request, userId: string | undefined) {
  if (!userId) return;
  try {
    const admin = createAdminClient();
    if (!admin) return;
    const { error } = await admin.from("registros_acesso").insert({
      user_id: userId,
      ip: clientIp(request),
      navegador: request.headers.get("user-agent")?.slice(0, 300) ?? null,
    });
    if (error) log.error("registro_acesso_falhou", { message: error.message });
  } catch (err) {
    log.error("registro_acesso_falhou", { err });
  }
}
