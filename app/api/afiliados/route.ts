import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { contaComIdentidadeRecente, pedirConfirmacao } from "@/lib/conta-segura";
import { sameOrigin, isJson, jsonComLimite } from "@/lib/security";
import { hit } from "@/lib/ratelimit";
import { log } from "@/lib/log";
import { siteUrl } from "@/lib/seo";
import { MODELOS, REGRAS_PADRAO, codigoLivre, limparCupom, limparPix, type Modelo, type PlanoComissao } from "@/lib/afiliados";
import { aparelhoDe, ehAdmin, ligarAoAfiliado } from "@/lib/afiliados-servidor";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const resp = (b: unknown, status = 200) => Response.json(b, { status, headers: { "Cache-Control": "no-store" } });
type Admin = NonNullable<ReturnType<typeof createAdminClient>>;

async function situacao(admin: Admin, user: { id: string; email?: string | null }) {
  const dono = ehAdmin(user.email);
  const { data: a, error } = await admin.from("afiliados").select("codigo,status,pix_tipo,pix_chave,cliques,modelo,hibrido_aprovado,cupom,cpa_centavos,revshare_pct").eq("user_id", user.id).maybeSingle();
  if (error) throw error;
  if (!a) return { participa: false, dono };
  const hoje = new Date();
  const inicioMes = new Date(hoje.getFullYear(), hoje.getMonth(), 1);
  const fimMes = new Date(hoje.getFullYear(), hoje.getMonth() + 1, 1);
  const [{ count: cadastros }, { data: linhas, error: e2 }, { data: regrasLidas }, { data: ranking }] = await Promise.all([
    admin.from("afiliado_indicacoes").select("indicado", { count: "exact", head: true }).eq("afiliado", user.id),
    admin.from("afiliado_comissoes").select("indicado,centavos,status,libera_em,created_at,tipo").eq("afiliado", user.id).order("created_at", { ascending: false }).limit(5_000),
    admin.from("afiliado_regras").select("plano,cpa_centavos,revshare_pct,revshare_meses,hibrido_cpa_fracao,hibrido_pct"),
    admin.rpc("afiliado_ranking", { p_inicio: inicioMes.toISOString(), p_fim: fimMes.toISOString(), p_limite: 10 }),
  ]);
  // Valores que valem para esta pessoa (os próprios, se o painel definiu, senão os da tabela).
  const regras = Object.fromEntries(
    (Object.keys(REGRAS_PADRAO) as PlanoComissao[]).map((pl) => {
      const r = regrasLidas?.find((x) => x.plano === pl);
      const base = r ? { cpa: r.cpa_centavos, pct: Number(r.revshare_pct), meses: r.revshare_meses, hibFracao: Number(r.hibrido_cpa_fracao), hibPct: Number(r.hibrido_pct) }
        : { cpa: REGRAS_PADRAO[pl].cpa_centavos, pct: REGRAS_PADRAO[pl].revshare_pct, meses: REGRAS_PADRAO[pl].revshare_meses, hibFracao: REGRAS_PADRAO[pl].hibrido_cpa_fracao, hibPct: REGRAS_PADRAO[pl].hibrido_pct };
      return [pl, { ...base, cpa: a.cpa_centavos ?? base.cpa, pct: a.revshare_pct === null ? base.pct : Number(a.revshare_pct) }];
    }),
  );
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
    modelo: a.modelo as Modelo,
    hibridoAprovado: a.hibrido_aprovado,
    cupom: a.cupom ?? a.codigo.toUpperCase(),
    regras,
    ranking: (ranking ?? []).map((r: { codigo: string; assinantes: number }) => ({ codigo: r.codigo, assinantes: Number(r.assinantes), eu: r.codigo === a.codigo })),
    cadastros: cadastros ?? 0,
    clientes: clientes.size,
    ...soma,
    // Sem nome nem e-mail de quem comprou: só data, valor e situação.
    ultimas: (linhas ?? []).slice(0, 30).map((c) => ({ data: c.created_at, centavos: c.centavos, status: c.status, liberaEm: c.libera_em, tipo: c.tipo })),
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
export async function GET(req: Request) {
  const user = await conta();
  if (!user) return resp({ erro: "conta" }, 401);
  const admin = createAdminClient();
  if (!admin) return resp({ erro: "banco" }, 503);
  try {
    // Quem entrou antes da 2.12.0 ainda não tem o aparelho guardado (serve para barrar autoindicação).
    const aparelho = aparelhoDe(req);
    if (aparelho) void admin.from("afiliados").update({ aparelho }).eq("user_id", user.id).is("aparelho", null).then(() => {});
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
  const raw = (lido.dados ?? {}) as { acao?: unknown; codigo?: unknown; aceito?: unknown; tipo?: unknown; chave?: unknown; modelo?: unknown; cupom?: unknown };
  const user = await conta();
  if (!user) return resp({ erro: "conta" }, 401);
  if (!hit(`afiliados:${user.id}`, 20, 10 * 60_000).ok) return resp({ erro: "limite" }, 429);
  const admin = createAdminClient();
  if (!admin) return resp({ erro: "banco" }, 503);

  try {
    if (raw.acao === "ligar") return resp({ ligado: (await ligarAoAfiliado(admin, user, { aparelho: aparelhoDe(req) })) === "ligado" });

    if (raw.acao === "entrar") {
      const codigo = typeof raw.codigo === "string" ? raw.codigo.trim().toLowerCase() : "";
      if (raw.aceito !== true) return resp({ erro: "regras" }, 400);
      if (!codigoLivre(codigo)) return resp({ erro: "codigo" }, 400);
      const { error } = await admin.from("afiliados").insert({ user_id: user.id, codigo, aparelho: aparelhoDe(req) });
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
    if (raw.acao === "modelo") {
      const modelo = MODELOS.includes(raw.modelo as Modelo) ? (raw.modelo as Modelo) : null;
      if (!modelo) return resp({ erro: "pedido" }, 400);
      const { data: a } = await admin.from("afiliados").select("hibrido_aprovado").eq("user_id", user.id).maybeSingle();
      if (!a) return resp({ erro: "pedido" }, 404);
      if (modelo === "hibrido" && !a.hibrido_aprovado) return resp({ erro: "hibrido" }, 403);
      const { error } = await admin.from("afiliados").update({ modelo }).eq("user_id", user.id);
      if (error) throw error;
      log.info("afiliado_modelo", { user: user.id, modelo });
      return resp(await situacao(admin, user));
    }

    if (raw.acao === "cupom") {
      const cupom = limparCupom(raw.cupom);
      if (!cupom) return resp({ erro: "cupom" }, 400);
      // O cupom não pode ser o código de outra pessoa.
      const { data: dono } = await admin.from("afiliados").select("user_id").eq("codigo", cupom.toLowerCase()).maybeSingle();
      if (dono && dono.user_id !== user.id) return resp({ erro: "em_uso" }, 409);
      const { data, error } = await admin.from("afiliados").update({ cupom }).eq("user_id", user.id).select("user_id");
      if (error?.code === "23505") return resp({ erro: "em_uso" }, 409);
      if (error) throw error;
      if (!data?.length) return resp({ erro: "pedido" }, 404);
      return resp(await situacao(admin, user));
    }
    return resp({ erro: "pedido" }, 400);
  } catch (err) {
    log.error("afiliados_falhou", { err });
    return resp({ erro: "banco" }, 502);
  }
}
