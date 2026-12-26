import { timingSafeEqual } from "node:crypto";
import { createAdminClient } from "@/lib/supabase/admin";
import { gerarRelatorios, mesFechado } from "@/lib/empresa-relatorios";
import { log } from "@/lib/log";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

function autorizado(req: Request) {
  const segredo = process.env.CRON_SECRET;
  if (!segredo) return false;
  const a = Buffer.from(req.headers.get("authorization") ?? "");
  const b = Buffer.from(`Bearer ${segredo}`);
  return a.length === b.length && timingSafeEqual(a, b);
}

/**
 * Rotina diária da central da empresa (Vercel Cron, vercel.json; precisa de CRON_SECRET).
 * Do dia 1 ao dia 5 de cada mês, para quem ligou o relatório automático: gera o relatório de tráfego do mês que
 * fechou, um por unidade, com o link de cada franqueado. Rodar de novo no mesmo mês só atualiza os números
 * (quem lançou resultado atrasado no dia 3 ainda entra), e o link continua o mesmo.
 */
export async function GET(req: Request) {
  if (!autorizado(req)) return new Response(null, { status: 401 });
  const admin = createAdminClient();
  if (!admin) return new Response(null, { status: 500 });
  const hoje = new Date(Date.now() - 3 * 3600_000).getUTCDate();
  if (hoje > 5) return Response.json({ ok: true, pulou: "fora_do_inicio_do_mes" });
  const mes = mesFechado();
  const { data: configs, error } = await admin.from("empresa_config").select("equipe_id, dono, setores").eq("relatorio_auto", true).limit(1000);
  if (error) {
    log.error("empresa_rotina_ler_falhou", { err: error.message });
    return new Response(null, { status: 500 });
  }
  const r = { espacos: 0, relatorios: 0 };
  const fim = Date.now() + 50_000;
  for (const c of configs ?? []) {
    if (Date.now() > fim) break; // o que sobrou entra amanhã (até o dia 5)
    if (!(c.setores as string[]).includes("trafego")) continue;
    try {
      const g = await gerarRelatorios(admin, { equipe_id: c.equipe_id, dono: c.dono }, mes, true);
      r.espacos++;
      r.relatorios += g.prontos;
    } catch (err) {
      log.warn("empresa_rotina_espaco_falhou", { err: String(err) });
    }
  }
  log.info("empresa_rotina", { mes, ...r });
  return Response.json({ ok: true, mes, ...r });
}
