/**
 * Cancelar assinatura (Configurações). Só conta logada.
 *   GET  → o que está ativo e pago: plano do chat e/ou Studio, se renova no cartão, até quando vale e se já foi cancelado.
 *   POST → cancela a renovação de tudo que está ativo:
 *          cartão: cancela a assinatura no Mercado Pago (nenhuma cobrança nova) e a conta fica com o plano até a data da
 *          próxima cobrança, que já estava paga; Pix: não há renovação automática, só registra o cancelamento.
 *          Se o Mercado Pago falhar, nada muda aqui (nunca marca como cancelado algo que ainda vai cobrar).
 * O dinheiro de volta (garantia de 7 dias) é pedido por chamado na central de atendimento.
 */
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { buscarAssinatura, cancelarAssinatura } from "@/lib/mercadopago";
import { assinaturaVale } from "@/lib/plans";
import { hit } from "@/lib/ratelimit";
import { sameOrigin } from "@/lib/security";
import { log } from "@/lib/log";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type Tabela = "subscriptions" | "studio_assinaturas";
type Linha = { plano: string; status: string | null; current_period_end: string | null; provider_subscription_id: string | null; cancela_no_fim: boolean | null; updated_at: string };
export type ItemCancelar = { alvo: "chat" | "studio"; plano: string; cartao: boolean; ate: string | null; cancelado: boolean };

const semCache = { "Cache-Control": "no-store" };
const erro = (status: number, mensagem: string) => Response.json({ erro: mensagem }, { status, headers: semCache });

async function ler(admin: NonNullable<ReturnType<typeof createAdminClient>>, userId: string) {
  const [c, s] = await Promise.all([
    admin.from("subscriptions").select("plano:plan, status, current_period_end, provider_subscription_id, cancela_no_fim, updated_at").eq("user_id", userId).maybeSingle(),
    admin.from("studio_assinaturas").select("plano, status, current_period_end, provider_subscription_id, cancela_no_fim, updated_at").eq("user_id", userId).maybeSingle(),
  ]);
  if (c.error || s.error) throw new Error(c.error?.message ?? s.error?.message);
  const linhas: { tabela: Tabela; alvo: "chat" | "studio"; l: Linha }[] = [];
  const chat = c.data as Linha | null;
  const studio = s.data as Linha | null;
  if (chat && chat.plano !== "free" && assinaturaVale(chat)) linhas.push({ tabela: "subscriptions", alvo: "chat", l: chat });
  if (studio && assinaturaVale(studio)) linhas.push({ tabela: "studio_assinaturas", alvo: "studio", l: studio });
  return linhas;
}
const itens = (linhas: Awaited<ReturnType<typeof ler>>): ItemCancelar[] =>
  linhas.map(({ alvo, l }) => ({ alvo, plano: l.plano, cartao: Boolean(l.provider_subscription_id), ate: l.current_period_end, cancelado: Boolean(l.cancela_no_fim) }));

async function sessao() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser().catch(() => ({ data: { user: null } }));
  return user;
}

export async function GET() {
  const user = await sessao();
  if (!user) return erro(401, "login");
  const admin = createAdminClient();
  if (!admin) return erro(503, "indisponivel");
  try {
    return Response.json({ itens: itens(await ler(admin, user.id)) }, { headers: semCache });
  } catch (e) {
    log.warn("cancelar_ler_falhou", { err: (e as Error).message });
    return erro(500, "geral");
  }
}

export async function POST(req: Request) {
  if (!sameOrigin(req)) return erro(403, "forbidden");
  const user = await sessao();
  if (!user) return erro(401, "login");
  if (!hit(`cancelar:${user.id}`, 5, 600_000).ok) return erro(429, "limite");
  const admin = createAdminClient();
  if (!admin) return erro(503, "indisponivel");
  try {
    const linhas = (await ler(admin, user.id)).filter((x) => !x.l.cancela_no_fim);
    if (!linhas.length) return Response.json({ itens: itens(await ler(admin, user.id)) }, { headers: semCache });
    const agora = new Date().toISOString();
    // A mesma assinatura do cartão pode valer para o chat e o Studio (combinado): cancela uma vez só no MP.
    const fimNoMp = new Map<string, string | null>();
    for (const { l } of linhas) {
      const id = l.provider_subscription_id;
      if (!id || fimNoMp.has(id)) continue;
      const a = await buscarAssinatura(id).catch(() => null);
      const proxima = a?.next_payment_date && !Number.isNaN(new Date(a.next_payment_date).getTime()) ? new Date(a.next_payment_date).toISOString() : null;
      await cancelarAssinatura(id); // falhou: lança e nada é gravado
      fimNoMp.set(id, proxima);
      log.info("assinatura_cancelada_pela_pessoa", { user: user.id, assinatura: id });
    }
    for (const { tabela, l } of linhas) {
      const id = l.provider_subscription_id;
      const mudanca: Record<string, unknown> = { cancela_no_fim: true, cancelado_em: agora, updated_at: agora };
      if (id) {
        // Sem o id do cartão, o aviso "cancelled" do MP não derruba o plano na hora: ele vale até a data já paga.
        mudanca.provider_subscription_id = null;
        mudanca.current_period_end = fimNoMp.get(id) ?? l.current_period_end ?? agora;
      }
      const r = await admin.from(tabela).update(mudanca).eq("user_id", user.id).eq("updated_at", l.updated_at).select("user_id");
      if (r.error || !r.data?.length) log.alert("cancelar_gravar_falhou", { user: user.id, tabela, err: r.error?.message ?? "conta mudou ao mesmo tempo", assinatura: id });
    }
    return Response.json({ itens: itens(await ler(admin, user.id)) }, { headers: semCache });
  } catch (e) {
    log.warn("cancelar_falhou", { user: user.id, err: (e as Error).message });
    return erro(502, "mp");
  }
}
