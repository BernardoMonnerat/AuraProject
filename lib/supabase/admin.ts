/**
 * Service-role client. Bypasses RLS — use only for operations the user's own session cannot do
 * safely (deleting the auth user, the request ledger). Every query MUST filter by user id explicitly.
 * Never import from client code (server-only guard), never send its results to the browser unfiltered.
 */
import "server-only";
import { createClient as createSupabaseClient, type SupabaseClient } from "@supabase/supabase-js";
import { serverEnv } from "@/lib/env";

let cached: SupabaseClient | null | undefined;

/** Returns the admin client, or null when SUPABASE_SERVICE_ROLE_KEY is not configured. */
export function createAdminClient(): SupabaseClient | null {
  if (cached !== undefined) return cached;
  const env = serverEnv();
  if (!env.supabaseServiceRoleKey) {
    cached = null;
    return cached;
  }
  cached = createSupabaseClient(env.supabaseUrl, env.supabaseServiceRoleKey, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  });
  return cached;
}

/**
 * O Code pode rodar "sem banco" (projetos na memória/navegador) só como vitrine: no computador de quem desenvolve ou
 * na Vercel enquanto não há Supabase de verdade. Com um Supabase real configurado e sem a chave de serviço, seria
 * um erro de configuração que deixaria projetos abertos a qualquer um: aí as rotas do Code devolvem 503
 * (auditoria 28/12, M5).
 */
export function semBancoPermitido(): boolean {
  if (!process.env.VERCEL) return true;
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
  const real = /^https:\/\/[a-z0-9]{12,}\.supabase\.co\/?$/.test(url);
  return !real;
}
