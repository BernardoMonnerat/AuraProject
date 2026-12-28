import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";

/**
 * A equipe de quem está usando (como dono ou membro ativo), ou null se a pessoa não está em equipe.
 * Serve para tarefas compartilhadas e para as instruções da empresa no chat. Usa a chave de serviço.
 */
/**
 * Equipe da pessoa. `emailConvite` é o e-mail do convite (gravado só pelo servidor): é ele que trava a unidade do
 * franqueado, e não o e-mail da conta, que a pessoa pode trocar (auditoria 28/12, H1).
 */
export async function equipeDaPessoa(admin: SupabaseClient, userId: string): Promise<{ id: string; nome: string; instrucoes: string | null; gestor: boolean; emailConvite: string | null } | null> {
  const { data: dono } = await admin.from("equipes").select("id, nome, instrucoes").eq("dono", userId).maybeSingle();
  if (dono) return { id: dono.id, nome: dono.nome, instrucoes: dono.instrucoes ?? null, gestor: true, emailConvite: null };
  const { data: m } = await admin.from("equipe_membros").select("equipe_id, papel, email").eq("user_id", userId).eq("status", "ativo").maybeSingle();
  if (!m) return null;
  const { data: eq } = await admin.from("equipes").select("id, nome, instrucoes").eq("id", m.equipe_id).maybeSingle();
  return eq ? { id: eq.id, nome: eq.nome, instrucoes: eq.instrucoes ?? null, gestor: m.papel === "gestor", emailConvite: typeof m.email === "string" ? m.email.toLowerCase() : null } : null;
}

/** Texto que vai no fim das instruções do chat quando a empresa definiu as dela. */
export function blocoInstrucoesEmpresa(nome: string, instrucoes: string | null): string {
  const t = (instrucoes ?? "").trim();
  if (!t) return "";
  return `\n\nCompany instructions from "${nome}" (the person works there; follow them unless the person asks otherwise in this conversation):\n${t.slice(0, 4000)}`;
}

/** Unidade impossível: quem cai nela não vê nem grava nada da rede (franquia ainda não liberada pelo gestor). */
export const SEM_UNIDADE = "\u0000sem-unidade";

/**
 * Unidade em que a pessoa está travada (null = vê tudo). Usa o e-mail do convite, que só o servidor grava, e não o
 * e-mail da conta (a pessoa poderia trocar). Valor "*" = todas as unidades. Em rede de franquias, quem não está na
 * lista fica sem acesso até o gestor liberar (fechado por padrão; auditoria 28/12, H1).
 */
export async function unidadeTravada(
  admin: SupabaseClient,
  eq: { id: string; gestor: boolean; emailConvite: string | null },
): Promise<string | null> {
  if (eq.gestor) return null;
  const { data: cfg } = await admin.from("empresa_config").select("restricoes, perfil").eq("equipe_id", eq.id).maybeSingle();
  const r = (cfg?.restricoes ?? {}) as Record<string, string>;
  const v = eq.emailConvite ? r[eq.emailConvite] : undefined;
  if (v === "*") return null;
  if (v) return v;
  return cfg?.perfil === "franquias" ? SEM_UNIDADE : null;
}
