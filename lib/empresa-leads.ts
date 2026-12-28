import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { equipeDaPessoa } from "./equipe-espaco";
import { log } from "./log";
import { consumirCota } from "./visitante";

/** Teto de contatos que um site manda por dia para a central (auditoria 28/12, M7: formulário não vira enxurrada). */
const MAX_LEADS_DIA = 150;
/** Campo escondido que só robô preenche (o Aura Code põe nos formulários). */
export const CAMPO_ARMADILHA = "_site_extra";

/**
 * Formulário de site do Aura Code → cliente novo no funil de Vendas da central da empresa (2.18.0).
 * Só para sites publicados, só se a central do dono tem o setor Vendas ligado, e só quando o envio
 * traz um nome ou um contato (e-mail ou telefone). Nunca derruba o envio do formulário: erro só vai para o log.
 */
const NOME = /^(nome|name|nome_completo|nomecompleto|cliente|full_?name)$/i;
const CONTATO = /(e-?mail|telefone|fone|whats|celular|phone|contato)/i;

export async function contatoDoSite(admin: SupabaseClient, projetoId: string, colecao: string, dados: Record<string, unknown>) {
  try {
    if (colecao.startsWith("privado-")) return;
    if (String(dados[CAMPO_ARMADILHA] ?? "").trim()) return; // robô: guarda no site, mas não vira cliente
    const entradas = Object.entries(dados).filter(([, v]) => typeof v === "string" || typeof v === "number");
    const nome = String(entradas.find(([k]) => NOME.test(k.replace(/\s+/g, "_")))?.[1] ?? "").trim().slice(0, 200);
    const contato = entradas.filter(([k]) => CONTATO.test(k)).map(([, v]) => String(v).trim()).filter(Boolean).join(" · ").slice(0, 200);
    if (!nome && !contato) return;
    const { data: p } = await admin.from("code_projetos").select("user_id, nome, publicado").eq("id", projetoId).maybeSingle();
    if (!p?.publicado) return;
    const eq = await equipeDaPessoa(admin, p.user_id);
    const cfgQ = admin.from("empresa_config").select("setores");
    const { data: cfg } = eq ? await cfgQ.eq("equipe_id", eq.id).maybeSingle() : await cfgQ.eq("dono", p.user_id).is("equipe_id", null).maybeSingle();
    if (!cfg?.setores?.includes("vendas")) return;
    if (!(await consumirCota(`lead-site:${projetoId}`, MAX_LEADS_DIA))) return;
    const contaQ = admin.from("empresa_registros").select("id", { count: "exact", head: true });
    const { count } = eq ? await contaQ.eq("equipe_id", eq.id) : await contaQ.eq("dono", p.user_id).is("equipe_id", null);
    if ((count ?? 0) >= 5000) return;
    const obs = entradas
      .filter(([k]) => k !== CAMPO_ARMADILHA && !NOME.test(k.replace(/\s+/g, "_")) && !CONTATO.test(k))
      .map(([k, v]) => `${k}: ${String(v).slice(0, 400)}`)
      .join("\n")
      .slice(0, 3000);
    const hoje = new Date().toISOString().slice(0, 10);
    await admin.from("empresa_registros").insert({
      equipe_id: eq?.id ?? null,
      dono: p.user_id,
      setor: "vendas",
      tipo: "contato",
      dados: { nome: nome || contato, empresa: null, etapa: "Novo", valor: null, proximo_contato: hoje, telefone: contato || null, origem: `Site ${p.nome} (${colecao})`.slice(0, 200), unidade: null, obs: obs || null },
      unidade: null,
    });
  } catch (err) {
    log.warn("empresa_lead_site_falhou", { err: String(err) });
  }
}
