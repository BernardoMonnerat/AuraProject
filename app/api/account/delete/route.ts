import { contaComIdentidadeRecente, pedirConfirmacao } from "@/lib/conta-segura";
import { createAdminClient } from "@/lib/supabase/admin";
import { apagarMidiaDoProjeto } from "@/lib/code-midia";
import { EnvError } from "@/lib/env";
import { log } from "@/lib/log";
import { hit } from "@/lib/ratelimit";
import { sameOrigin, clientIp } from "@/lib/security";
import { cancelarAssinatura } from "@/lib/mercadopago";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type Admin = NonNullable<ReturnType<typeof createAdminClient>>;

/** Lista todos os arquivos sob `pasta` no armazenamento "studio", descendo nas subpastas (páginas de 1000). */
async function listarTudo(admin: Admin, pasta: string, saida: string[], profundidade = 0): Promise<void> {
  if (profundidade > 8 || saida.length >= 50_000) return; // trava contra árvore anormal
  for (let offset = 0; ; offset += 1000) {
    const { data, error } = await admin.storage.from("studio").list(pasta, { limit: 1000, offset, sortBy: { column: "name", order: "asc" } });
    if (error) throw error;
    for (const f of data ?? []) {
      // Subpasta vem sem id (editor/, exportados/, videos/, ...): desce nela.
      if (f.id) saida.push(`${pasta}/${f.name}`);
      else await listarTudo(admin, `${pasta}/${f.name}`, saida, profundidade + 1);
    }
    if (!data || data.length < 1000) return;
  }
}

/**
 * Remove tudo em studio/<id>/, em qualquer subpasta (fotos e logos na raiz, videos/, editor/, exportados/ e o que vier
 * depois): o armazenamento não apaga em cascata com a conta. Lista tudo antes e apaga em lotes, para a paginação não
 * pular arquivos enquanto a pasta encolhe.
 */
async function apagarArquivosStudio(admin: Admin, userId: string) {
  try {
    const arquivos: string[] = [];
    await listarTudo(admin, userId, arquivos);
    for (let i = 0; i < arquivos.length; i += 1000) {
      const { error } = await admin.storage.from("studio").remove(arquivos.slice(i, i + 1000));
      if (error) throw error;
    }
    if (arquivos.length) log.info("account_delete_storage", { userId, total: arquivos.length });
  } catch (err) {
    log.error("account_delete_storage_failed", { userId, err });
  }
}

/**
 * Cancela no Mercado Pago toda assinatura no cartão da conta (chat, Studio e as ainda pendentes), para ninguém
 * continuar sendo cobrado sem conta. Devolve false se alguma não pôde ser cancelada.
 */
async function cancelarAssinaturas(admin: Admin, userId: string): Promise<boolean> {
  const [chat, studio, todas] = await Promise.all([
    admin.from("subscriptions").select("provider_subscription_id").eq("user_id", userId).maybeSingle(),
    admin.from("studio_assinaturas").select("provider_subscription_id").eq("user_id", userId).maybeSingle(),
    admin.from("assinaturas_mp").select("preapproval_id").eq("user_id", userId).neq("status", "cancelled"),
  ]);
  // Sem conseguir ler as tabelas não dá para saber se há assinatura: melhor não apagar.
  // assinaturas_mp ausente (migração 2026-12-17 ainda não aplicada) não trava: seguem as duas colunas acima.
  const semTabela = todas.error && ["42P01", "PGRST205"].includes(todas.error.code);
  if (chat.error || studio.error || (todas.error && !semTabela)) {
    log.error("account_delete_subscriptions_read_failed", { userId, err: chat.error ?? studio.error ?? todas.error });
    return false;
  }
  const ids = new Set(
    [chat.data?.provider_subscription_id, studio.data?.provider_subscription_id, ...(todas.data ?? []).map((r) => r.preapproval_id)].filter(
      (x): x is string => typeof x === "string" && x.length > 0,
    ),
  );
  for (const id of ids) {
    try {
      await cancelarAssinatura(id);
      await admin.from("assinaturas_mp").update({ status: "cancelled", updated_at: new Date().toISOString() }).eq("preapproval_id", id);
    } catch (err) {
      log.error("account_delete_cancel_subscription_failed", { userId, assinatura: id, err });
      return false;
    }
  }
  if (ids.size) log.info("account_delete_subscriptions_cancelled", { userId, total: ids.size });
  return true;
}

function reply(body: Record<string, unknown>, status = 200) {
  return Response.json(body, { status, headers: { "Cache-Control": "no-store" } });
}

/**
 * LGPD/GDPR: deletes the signed-in user only. The id comes from the session cookie, never from the
 * request, so no user can delete another. Every table cascades on user_id (see supabase/schema.sql).
 * Requires SUPABASE_SERVICE_ROLE_KEY on the server; the key never leaves this file.
 */
export async function POST(req: Request) {
  try {
    if (!sameOrigin(req)) {
      log.security("origin_mismatch", { route: "/api/account/delete", origin: req.headers.get("origin"), ip: clientIp(req) });
      return reply({ error: "Cross-site requests are not allowed." }, 403);
    }

    // Sessão esquecida aberta não apaga a conta: a pessoa precisa ter se identificado nos últimos minutos.
    const { falta, user } = await contaComIdentidadeRecente();
    if (falta === "entrar") return reply({ error: "Unauthorized" }, 401);
    if (falta) return pedirConfirmacao();

    const limit = hit(`delete:${user.id}`, 3, 60 * 60_000);
    if (!limit.ok) return reply({ error: "Too many attempts. Try again later." }, 429);

    const admin = createAdminClient();
    if (!admin) {
      log.alert("account_delete_unavailable", { reason: "SUPABASE_SERVICE_ROLE_KEY not set" });
      return reply({ error: "Account deletion is not enabled on this deployment yet. Ask support to delete your account." }, 501);
    }

    // Assinatura no cartão (Mercado Pago) é cancelada antes: sem isso a pessoa seguiria sendo cobrada sem ter conta.
    // Se o cancelamento falhar, a conta NÃO é apagada.
    if (!(await cancelarAssinaturas(admin, user.id))) {
      return reply(
        {
          error: "We could not cancel your card subscription with Mercado Pago, so your account was not deleted (you would keep being charged). Try again in a few minutes or contact support.",
          erro: "Não conseguimos cancelar sua assinatura no cartão no Mercado Pago, então a conta não foi apagada (você continuaria sendo cobrado). Tente de novo em alguns minutos ou fale com o suporte.",
        },
        502,
      );
    }

    // Arquivos do Studio (fotos enviadas, logos e vídeos gerados) ficam no armazenamento, fora das tabelas:
    // apagamos antes da conta. Se falhar, segue e registra, para não travar o pedido do titular.
    await apagarArquivosStudio(admin, user.id);
    // Vídeos e documentos dos sites do Aura Code (armazenamento "code", uma pasta por projeto).
    const { data: projetos } = await admin.from("code_projetos").select("id").eq("user_id", user.id);
    for (const p of projetos ?? []) if (!(await apagarMidiaDoProjeto(admin, p.id))) log.error("account_delete_code_midia_failed", { userId: user.id, projeto: p.id });

    const { error } = await admin.auth.admin.deleteUser(user.id);
    if (error) {
      log.error("account_delete_failed", { userId: user.id, message: error.message });
      return reply({ error: "Could not delete the account. Try again later." }, 500);
    }
    log.info("account_deleted", { userId: user.id });
    return reply({ ok: true });
  } catch (err) {
    if (err instanceof EnvError) {
      log.alert("env_missing", { route: "/api/account/delete", missing: err.missing });
      return reply({ error: "Service unavailable. Try again later." }, 503);
    }
    log.error("account_delete_crash", { err });
    return reply({ error: "Something went wrong. Try again later." }, 500);
  }
}
