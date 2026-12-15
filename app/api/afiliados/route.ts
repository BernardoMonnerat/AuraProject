import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { contaComIdentidadeRecente, pedirConfirmacao } from "@/lib/conta-segura";
import { sameOrigin, isJson, jsonComLimite } from "@/lib/security";
import { hit } from "@/lib/ratelimit";
import { log } from "@/lib/log";
import { siteUrl } from "@/lib/seo";
import { codigoLivre, limparPix } from "@/lib/afiliados";
import { ehAdmin, ligarAoAfiliado } from "@/lib/afiliados-servidor";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const resp = (b: unknown, status = 200) => Response.json(b, { status, headers: { "Cache-Control": "no-store" } });
type Admin = NonNullable<ReturnType<typeof createAdminClient>>;

async function situacao(admin: Admin, user: { id: string; email?: string | null }) {
  const dono = ehAdmin(user.email);
  const { data: a, error } = await admin.from("afiliados").select("codigo,status,pix_tipo,pix_chave,cliques").eq("user_id", user.id).maybeSingle();
  if (error) throw error;
  if (!a) return { participa: false, dono };
  const [{ count: cadastros }, { data: linhas, error: e2 }] = await Promise.all([
    admin.from("afiliado_indicacoes").select("indicado", { count: "exact", head: true }).eq("afiliado", user.id),
    admin.from("afiliado_comissoes").select("indicado,centavos,status,libera_em,created_at").eq("afiliado", user.id).order("created_at", { ascending: false }).limit(5_000),
  ]);
  if (e2) throw e2;
  const agora = Date.now();
  const soma = { aguardando: 0, liberado: 0, pago: 0 };
  const clientes = new Set<string>();
  for (const c of linhas ?? []) {
    if (c.status === "paga") soma.pago += c.centavos;
    else if (c.status === "pendente") soma[new Date(c.libera_em).getTime() <= agora ? "liberado" : "aguardando"] += c.centavos;
    if (c.status !== "cancelada" && c.centavos > 0 && c.indicado) clientes.add(c.indicado);
  }
  return {
    participa: true,
    dono,
    codigo: a.codigo,
    bloqueado: a.status !== "ativo",
    link: `${siteUrl()}/?ref=${a.codigo}`,
    // A tela mostra só o fim da chave: quem olha por cima do ombro não a copia.
    pix: a.pix_chave ? { tipo: a.pix_tipo, fim: a.pix_chave.slice(-4) } : null,
    cliques: a.cliques,
    cadastros: cadastros ?? 0,
    clientes: clientes.size,
    ...soma,
    // Sem nome nem e-mail de quem comprou: só data, valor e situação.
    ultimas: (linhas ?? []).slice(0, 30).map((c) => ({ data: c.created_at, centavos: c.centavos, status: c.status, liberaEm: c.libera_em })),
  };
}

async function conta() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser().catch(() => ({ data: { user: null } }));
  return user;
}

/** A situação de quem está logado no programa. */
export async function GET() {
  const user = await conta();
  if (!user) return resp({ erro: "conta" }, 401);
  const admin = createAdminClient();
  if (!admin) return resp({ erro: "banco" }, 503);
  try {
    return resp(await situacao(admin, user));
  } catch (err) {
    log.error("afiliados_leitura", { err });
    return resp({ erro: "banco" }, 502);
  }
}

/** acao: "entrar" (com o código escolhido) | "pix" (chave do repasse) | "ligar" (conta nova que chegou por um link). */
export async function POST(req: Request) {
  if (!sameOrigin(req) || !isJson(req)) return resp({ erro: "origem" }, 403);
  const lido = await jsonComLimite(req, 2_000);
  if (lido.grande) return resp({ erro: "pedido" }, 413);
  const raw = (lido.dados ?? {}) as { acao?: unknown; codigo?: unknown; aceito?: unknown; tipo?: unknown; chave?: unknown };
  const user = await conta();
  if (!user) return resp({ erro: "conta" }, 401);
  if (!hit(`afiliados:${user.id}`, 20, 10 * 60_000).ok) return resp({ erro: "limite" }, 429);
  const admin = createAdminClient();
  if (!admin) return resp({ erro: "banco" }, 503);

  try {
    if (raw.acao === "ligar") return resp({ ligado: await ligarAoAfiliado(admin, user) });

    if (raw.acao === "entrar") {
      const codigo = typeof raw.codigo === "string" ? raw.codigo.trim().toLowerCase() : "";
      if (raw.aceito !== true) return resp({ erro: "regras" }, 400);
      if (!codigoLivre(codigo)) return resp({ erro: "codigo" }, 400);
      const { error } = await admin.from("afiliados").insert({ user_id: user.id, codigo });
      if (error?.code === "23505") {
        const { data: ja } = await admin.from("afiliados").select("codigo").eq("user_id", user.id).maybeSingle();
        if (!ja) return resp({ erro: "em_uso" }, 409);
      } else if (error) throw error;
      else log.info("afiliado_entrou", { user: user.id });
      return resp(await situacao(admin, user));
    }

    if (raw.acao === "pix") {
      // Trocar a chave desvia dinheiro: pede para confirmar que é a própria pessoa.
      const { falta } = await contaComIdentidadeRecente();
      if (falta === "entrar") return resp({ erro: "conta" }, 401);
      if (falta) return pedirConfirmacao();
      const pix = limparPix(raw.tipo, raw.chave);
      if (!pix) return resp({ erro: "pix" }, 400);
      const { data, error } = await admin.from("afiliados").update({ pix_tipo: pix.tipo, pix_chave: pix.chave }).eq("user_id", user.id).select("user_id");
      if (error) throw error;
      if (!data?.length) return resp({ erro: "pedido" }, 404);
      log.security("afiliado_pix_trocado", { user: user.id });
      return resp(await situacao(admin, user));
    }
    return resp({ erro: "pedido" }, 400);
  } catch (err) {
    log.error("afiliados_falhou", { err });
    return resp({ erro: "banco" }, 502);
  }
}
