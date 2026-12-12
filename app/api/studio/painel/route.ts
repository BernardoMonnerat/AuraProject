import { createClient } from "@/lib/supabase/server";
import { assinaturaVale } from "@/lib/plans";
import { createAdminClient } from "@/lib/supabase/admin";
import { PLANOS_STUDIO } from "@/lib/studio";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 30;

/** Quem pode ver o painel: e-mails em STUDIO_ADMINS (separados por vírgula). */
function ehAdmin(email: string | undefined | null) {
  const lista = (process.env.STUDIO_ADMINS ?? "").split(",").map((e) => e.trim().toLowerCase()).filter(Boolean);
  return !!email && lista.includes(email.toLowerCase());
}

/**
 * Painel de custos do Studio (só para o dono): por mês, quanto entrou, quanto a IA custou e o lucro estimado.
 * Custo em reais = US$ × dólar (DOLAR_REAIS, padrão 5,78) × 1,14 (folga + IOF). Taxas e impostos: 10,99% do que entrou.
 */
export async function GET() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser().catch(() => ({ data: { user: null } }));
  if (!user || !ehAdmin(user.email)) return Response.json({ erro: "acesso" }, { status: 403 });
  const admin = createAdminClient();
  if (!admin) return Response.json({ erro: "banco" }, { status: 500 });

  const dolar = Number(process.env.DOLAR_REAIS) || 5.78;
  const inicio = new Date();
  inicio.setMonth(inicio.getMonth() - 5, 1);
  inicio.setHours(0, 0, 0, 0);
  const desde = inicio.toISOString();

  const [{ data: creditos }, { data: trabalhos }, { data: assinaturas }] = await Promise.all([
    admin.from("studio_creditos").select("delta,motivo,valor_centavos,created_at").gte("created_at", desde).limit(50_000),
    admin.from("studio_videos").select("tipo,modelo,status,custo_usd,created_at").gte("created_at", desde).limit(50_000),
    admin.from("studio_assinaturas").select("plano,status,ciclo,combo,current_period_end,provider_subscription_id"),
  ]);

  type Mes = { mes: string; receitaCentavos: number; custoUsd: number; vendidos: number; usados: number; vencidos: number; videos: number; falhas: number };
  const meses = new Map<string, Mes>();
  const mes = (iso: string) => {
    const k = iso.slice(0, 7);
    if (!meses.has(k)) meses.set(k, { mes: k, receitaCentavos: 0, custoUsd: 0, vendidos: 0, usados: 0, vencidos: 0, videos: 0, falhas: 0 });
    return meses.get(k)!;
  };
  for (const c of creditos ?? []) {
    const m = mes(c.created_at);
    if (c.valor_centavos) m.receitaCentavos += c.valor_centavos;
    if (c.motivo === "plano" || c.motivo === "pacote") m.vendidos += c.delta;
    if (c.motivo === "video") m.usados += -c.delta;
    if (c.motivo === "devolucao") m.usados -= c.delta;
    if (c.motivo === "vencido") m.vencidos += -c.delta;
  }
  const porModelo = new Map<string, number>();
  for (const t of trabalhos ?? []) {
    const m = mes(t.created_at);
    if (t.status === "pronto") m.custoUsd += Number(t.custo_usd ?? 0.01);
    if (t.tipo === "clipe") {
      m.videos++;
      if (t.status === "erro") m.falhas++;
      if (t.status === "pronto") porModelo.set(t.modelo, (porModelo.get(t.modelo) ?? 0) + 1);
    }
  }
  const lista = [...meses.values()].sort((a, b) => b.mes.localeCompare(a.mes)).map((m) => {
    const custoReais = Math.round(m.custoUsd * dolar * 1.14 * 100);
    const taxas = Math.round(m.receitaCentavos * 0.1099);
    return { ...m, custoCentavos: custoReais, taxasCentavos: taxas, lucroCentavos: m.receitaCentavos - taxas - custoReais };
  });
  const agora = new Date();
  const ativas = (assinaturas ?? []).filter((a) => assinaturaVale(a, agora));
  return Response.json({
    dolar,
    meses: lista,
    assinantes: PLANOS_STUDIO.map((p) => ({ plano: p.nome, mensal: ativas.filter((a) => a.plano === p.id && a.ciclo !== "anual" && !a.combo).length, anual: ativas.filter((a) => a.plano === p.id && a.ciclo === "anual").length, combo: ativas.filter((a) => a.plano === p.id && a.combo).length })),
    porModelo: [...porModelo.entries()].map(([modelo, videos]) => ({ modelo, videos })).sort((a, b) => b.videos - a.videos),
  });
}
