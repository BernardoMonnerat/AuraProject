import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { contaComIdentidadeRecente, pedirConfirmacao } from "@/lib/conta-segura";
import { sameOrigin, isJson, jsonComLimite } from "@/lib/security";
import { log } from "@/lib/log";
import { REPASSE_MINIMO } from "@/lib/afiliados";
import { ehAdmin } from "@/lib/afiliados-servidor";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 30;

const resp = (b: unknown, status = 200) => Response.json(b, { status, headers: { "Cache-Control": "no-store" } });
const UUID = /^[0-9a-f]{8}-([0-9a-f]{4}-){3}[0-9a-f]{12}$/i;

/** Painel do dono: quem são os afiliados, quanto cada um tem para receber e a chave Pix. */
export async function GET() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser().catch(() => ({ data: { user: null } }));
  if (!user || !ehAdmin(user.email)) return resp({ erro: "acesso" }, 403);
  const admin = createAdminClient();
  if (!admin) return resp({ erro: "banco" }, 503);
  const { data: afiliados, error } = await admin.from("afiliados").select("user_id,codigo,status,pix_tipo,pix_chave,cliques,created_at").order("created_at", { ascending: false }).limit(1_000);
  if (error) return resp({ erro: "banco" }, 502);

  type Soma = { aguardando: number; liberado: number; pago: number; clientes: Set<string> };
  const somas = new Map<string, Soma>();
  const agora = Date.now();
  // O PostgREST devolve no máximo 1.000 linhas por vez: lê em blocos até acabar, senão o total sairia menor.
  for (let de = 0; ; de += 1_000) {
    const { data, error: e } = await admin.from("afiliado_comissoes").select("afiliado,indicado,centavos,status,libera_em").order("id").range(de, de + 999);
    if (e) return resp({ erro: "banco" }, 502);
    for (const c of data ?? []) {
      const s = somas.get(c.afiliado) ?? { aguardando: 0, liberado: 0, pago: 0, clientes: new Set<string>() };
      if (c.status === "paga") s.pago += c.centavos;
      else if (c.status === "pendente") s[new Date(c.libera_em).getTime() <= agora ? "liberado" : "aguardando"] += c.centavos;
      if (c.status !== "cancelada" && c.centavos > 0 && c.indicado) s.clientes.add(c.indicado);
      somas.set(c.afiliado, s);
    }
    if ((data?.length ?? 0) < 1_000) break;
  }
  const comEmail = await Promise.all(
    (afiliados ?? []).map(async (a) => {
      const s = somas.get(a.user_id);
      // O e-mail só é buscado para quem já tem movimento (uma chamada por pessoa).
      const email = s ? (await admin.auth.admin.getUserById(a.user_id)).data.user?.email ?? null : null;
      return { id: a.user_id, codigo: a.codigo, status: a.status, email, pixTipo: a.pix_tipo, pixChave: a.pix_chave, cliques: a.cliques, clientes: s?.clientes.size ?? 0, aguardando: s?.aguardando ?? 0, liberado: s?.liberado ?? 0, pago: s?.pago ?? 0 };
    }),
  );
  return resp({ minimo: REPASSE_MINIMO, afiliados: comEmail.sort((a, b) => b.liberado - a.liberado) });
}

/** acao: "pago" (o Pix já foi feito fora daqui; marca as comissões) | "bloquear" | "liberar". */
export async function POST(req: Request) {
  if (!sameOrigin(req) || !isJson(req)) return resp({ erro: "origem" }, 403);
  const lido = await jsonComLimite(req, 2_000);
  if (lido.grande) return resp({ erro: "pedido" }, 413);
  const { falta, user } = await contaComIdentidadeRecente();
  if (!user || !ehAdmin(user.email)) return resp({ erro: "acesso" }, 403);
  if (falta) return pedirConfirmacao();
  const raw = (lido.dados ?? {}) as { acao?: unknown; id?: unknown; total?: unknown };
  if (typeof raw.id !== "string" || !UUID.test(raw.id)) return resp({ erro: "pedido" }, 400);
  const admin = createAdminClient();
  if (!admin) return resp({ erro: "banco" }, 503);

  if (raw.acao === "pago") {
    if (!Number.isInteger(raw.total)) return resp({ erro: "pedido" }, 400);
    const { data, error } = await admin.rpc("pagar_afiliado", { p_afiliado: raw.id, p_total: raw.total, p_minimo: REPASSE_MINIMO });
    if (error) return resp({ erro: "banco" }, 502);
    if (data !== "pago") return resp({ erro: data }, 409);
    log.security("afiliado_repasse", { por: user.id, afiliado: raw.id, centavos: raw.total });
    return resp({ ok: true });
  }
  if (raw.acao === "bloquear" || raw.acao === "liberar") {
    const { error } = await admin.from("afiliados").update({ status: raw.acao === "bloquear" ? "bloqueado" : "ativo" }).eq("user_id", raw.id);
    if (error) return resp({ erro: "banco" }, 502);
    log.security("afiliado_situacao", { por: user.id, afiliado: raw.id, acao: raw.acao });
    return resp({ ok: true });
  }
  return resp({ erro: "pedido" }, 400);
}
