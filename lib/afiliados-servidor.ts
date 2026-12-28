import "server-only";
import { cookies } from "next/headers";
import type { User } from "@supabase/supabase-js";
import type { createAdminClient } from "./supabase/admin";
import { createHmac } from "node:crypto";
import { COOKIE_REF, codigoValido, limparCupom } from "./afiliados";
import { IP_SEM_PROXY, clientIp, ipParaLimite } from "./security";
import { log } from "./log";

type Admin = NonNullable<ReturnType<typeof createAdminClient>>;

/** Só conta nova pode ser ligada a um afiliado. */
const CONTA_NOVA_DIAS = 30;
/** Mais contas que isso do mesmo aparelho, para o mesmo afiliado, em 24 horas: as próximas não contam e ele vira suspeito. */
const MAX_CONTAS_APARELHO_DIA = 3;

/**
 * Resumo do aparelho de quem fez o pedido: IP + navegador, passados por um hash com segredo. O IP em si nunca é guardado.
 * Sem IP confiável (simulação, servidor sem proxy) devolve null e a proteção por aparelho fica de fora.
 */
export function aparelhoDe(req: Request): string | null {
  const ip = clientIp(req);
  if (!ip || ip === IP_SEM_PROXY || ip === "unknown") return null;
  const segredo = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!segredo) return null; // sem segredo, um resumo "fixo" seria fácil de forjar: fica sem proteção por aparelho
  return createHmac("sha256", segredo).update(`${ipParaLimite(ip)}|${req.headers.get("user-agent") ?? ""}`).digest("hex").slice(0, 32);
}

export type ResultadoLigar = "ligado" | "nao" | "cupom_invalido" | "ja_indicado" | "autoindicacao";

/**
 * Liga a conta a um afiliado: pelo cookie do link (/?ref=codigo) ou por um cupom digitado na compra. Vale uma vez só e
 * nunca para quem já era cliente: conta antiga ou com pagamento aprovado não vira "indicada". Nunca lança: uma falha aqui
 * não pode impedir a compra.
 */
export async function ligarAoAfiliado(admin: Admin, user: User, opcoes: { cupom?: string; aparelho?: string | null } = {}): Promise<ResultadoLigar> {
  try {
    let filtro: { coluna: "codigo" | "cupom"; valor: string };
    if (opcoes.cupom !== undefined) {
      const cupom = limparCupom(opcoes.cupom);
      if (!cupom) return "cupom_invalido";
      // O cupom pode ser o escolhido pelo afiliado ou o próprio código dele em maiúsculas.
      filtro = codigoValido(cupom.toLowerCase()) ? { coluna: "codigo", valor: cupom.toLowerCase() } : { coluna: "cupom", valor: cupom };
      const { data: porCupom } = await admin.from("afiliados").select("codigo").eq("cupom", cupom).eq("status", "ativo").maybeSingle();
      if (porCupom) filtro = { coluna: "cupom", valor: cupom };
    } else {
      const codigo = (await cookies()).get(COOKIE_REF)?.value?.toLowerCase();
      if (!codigoValido(codigo)) return "nao";
      filtro = { coluna: "codigo", valor: codigo };
    }
    const { data: a } = await admin.from("afiliados").select("user_id,aparelho").eq(filtro.coluna, filtro.valor).eq("status", "ativo").maybeSingle();
    if (!a) return opcoes.cupom !== undefined ? "cupom_invalido" : "nao";
    if (a.user_id === user.id) return "autoindicacao";
    if (Date.now() - new Date(user.created_at).getTime() > CONTA_NOVA_DIAS * 86_400_000) return "nao";
    const { data: ja } = await admin.from("afiliado_indicacoes").select("afiliado").eq("indicado", user.id).maybeSingle();
    if (ja) return ja.afiliado === a.user_id ? "ligado" : "ja_indicado";
    const { data: pago } = await admin.from("pagamentos_mp").select("payment_id").eq("user_id", user.id).eq("status", "approved").limit(1);
    if (pago?.length) return "nao";

    // Antifraude por aparelho: o mesmo aparelho do afiliado não conta, e muitas contas novas do mesmo aparelho também não.
    const aparelho = opcoes.aparelho ?? null;
    if (aparelho) {
      if (a.aparelho === aparelho) {
        log.security("afiliado_autoindicacao_aparelho", { afiliado: a.user_id, indicado: user.id });
        return "autoindicacao";
      }
      const { count } = await admin.from("afiliado_indicacoes").select("indicado", { count: "exact", head: true })
        .eq("afiliado", a.user_id).eq("aparelho", aparelho).gt("created_at", new Date(Date.now() - 86_400_000).toISOString());
      if ((count ?? 0) >= MAX_CONTAS_APARELHO_DIA) {
        log.security("afiliado_contas_mesmo_aparelho", { afiliado: a.user_id, contas: count });
        await admin.from("afiliados").update({ suspeito: true, motivo_suspeita: "Muitas contas novas do mesmo aparelho em 24 horas" }).eq("user_id", a.user_id);
        return "nao";
      }
    }
    const via = opcoes.cupom !== undefined ? "cupom" : "link";
    const { error } = await admin.from("afiliado_indicacoes").upsert({ indicado: user.id, afiliado: a.user_id, via, aparelho }, { onConflict: "indicado", ignoreDuplicates: true });
    if (error) throw error;
    return "ligado";
  } catch (err) {
    log.warn("afiliado_nao_ligado", { user: user.id, err });
    return "nao";
  }
}

/** E-mails do dono da Aura (STUDIO_ADMINS, separados por vírgula): veem os painéis internos. */
/**
 * Administrador da Aura: e-mail na lista STUDIO_ADMINS e já confirmado (auditoria 28/12, M3: sem a confirmação,
 * alguém poderia criar conta com um e-mail da lista que ainda não existe). Também aceita ids em STUDIO_ADMIN_IDS.
 */
export function ehAdmin(user: { id?: string; email?: string | null; email_confirmed_at?: string | null } | null | undefined): boolean {
  if (!user) return false;
  const ids = (process.env.STUDIO_ADMIN_IDS ?? "").split(",").map((e) => e.trim()).filter(Boolean);
  if (user.id && ids.includes(user.id)) return true;
  const lista = (process.env.STUDIO_ADMINS ?? "").split(",").map((e) => e.trim().toLowerCase()).filter(Boolean);
  return !!user.email && !!user.email_confirmed_at && lista.includes(user.email.toLowerCase());
}
