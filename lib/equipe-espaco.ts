import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";

/**
 * A equipe de quem está usando (como dono ou membro ativo), ou null se a pessoa não está em equipe.
 * Serve para tarefas compartilhadas e para as instruções da empresa no chat. Usa a chave de serviço.
 */
export async function equipeDaPessoa(admin: SupabaseClient, userId: string): Promise<{ id: string; nome: string; instrucoes: string | null; gestor: boolean } | null> {
  const { data: dono } = await admin.from("equipes").select("id, nome, instrucoes").eq("dono", userId).maybeSingle();
  if (dono) return { id: dono.id, nome: dono.nome, instrucoes: dono.instrucoes ?? null, gestor: true };
  const { data: m } = await admin.from("equipe_membros").select("equipe_id, papel").eq("user_id", userId).eq("status", "ativo").maybeSingle();
  if (!m) return null;
  const { data: eq } = await admin.from("equipes").select("id, nome, instrucoes").eq("id", m.equipe_id).maybeSingle();
  return eq ? { id: eq.id, nome: eq.nome, instrucoes: eq.instrucoes ?? null, gestor: m.papel === "gestor" } : null;
}

/** Texto que vai no fim das instruções do chat quando a empresa definiu as dela. */
export function blocoInstrucoesEmpresa(nome: string, instrucoes: string | null): string {
  const t = (instrucoes ?? "").trim();
  if (!t) return "";
  return `\n\nCompany instructions from "${nome}" (the person works there; follow them unless the person asks otherwise in this conversation):\n${t.slice(0, 4000)}`;
}
