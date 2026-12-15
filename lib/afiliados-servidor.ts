import "server-only";
import { cookies } from "next/headers";
import type { User } from "@supabase/supabase-js";
import type { createAdminClient } from "./supabase/admin";
import { COOKIE_REF, codigoValido } from "./afiliados";
import { log } from "./log";

type Admin = NonNullable<ReturnType<typeof createAdminClient>>;

/** Só conta nova pode ser ligada a um afiliado. */
const CONTA_NOVA_DIAS = 30;

/**
 * Liga a conta ao afiliado do cookie (link /?ref=codigo). Vale uma vez só e nunca para quem já era cliente: conta antiga
 * ou com pagamento aprovado não vira "indicada". Nunca lança: uma falha aqui não pode impedir a compra.
 */
export async function ligarAoAfiliado(admin: Admin, user: User): Promise<boolean> {
  try {
    const codigo = (await cookies()).get(COOKIE_REF)?.value?.toLowerCase();
    if (!codigoValido(codigo)) return false;
    if (Date.now() - new Date(user.created_at).getTime() > CONTA_NOVA_DIAS * 86_400_000) return false;
    const { data: a } = await admin.from("afiliados").select("user_id").eq("codigo", codigo).eq("status", "ativo").maybeSingle();
    if (!a || a.user_id === user.id) return false;
    const { data: pago } = await admin.from("pagamentos_mp").select("payment_id").eq("user_id", user.id).eq("status", "approved").limit(1);
    if (pago?.length) return false;
    const { error } = await admin.from("afiliado_indicacoes").upsert({ indicado: user.id, afiliado: a.user_id }, { onConflict: "indicado", ignoreDuplicates: true });
    if (error) throw error;
    return true;
  } catch (err) {
    log.warn("afiliado_nao_ligado", { user: user.id, err });
    return false;
  }
}

/** E-mails do dono da Aura (STUDIO_ADMINS, separados por vírgula): veem os painéis internos. */
export function ehAdmin(email: string | undefined | null): boolean {
  const lista = (process.env.STUDIO_ADMINS ?? "").split(",").map((e) => e.trim().toLowerCase()).filter(Boolean);
  return !!email && lista.includes(email.toLowerCase());
}
