import "server-only";
import { createServerClient, type CookieOptions } from "@supabase/ssr";
import type { UserResponse } from "@supabase/supabase-js";
import { cookies } from "next/headers";
import { serverEnv } from "@/lib/env";
import { faltaSegundoFator } from "@/lib/segundo-fator";

/** Supabase ligado aos cookies da pessoa (a RLS vale), SEM exigir a segunda etapa: só para o próprio fluxo de login. */
export async function createClientDoLogin() {
  const env = serverEnv();
  const cookieStore = await cookies();
  return createServerClient(env.supabaseUrl, env.supabaseAnonKey, {
    // Cookie da sessão: só por https em produção e sem ir junto em pedidos de outros sites (auditoria L6).
    cookieOptions: { secure: process.env.NODE_ENV === "production" && !!process.env.VERCEL, sameSite: "lax", path: "/" },
    cookies: {
      getAll() {
        return cookieStore.getAll();
      },
      setAll(cookiesToSet: { name: string; value: string; options: CookieOptions }[]) {
        try {
          cookiesToSet.forEach(({ name, value, options }) => cookieStore.set(name, value, options));
        } catch {
          // Called from a Server Component: the middleware refreshes sessions instead.
        }
      },
    },
  });
}

/**
 * Server-side Supabase client bound to the current user's cookies (RLS applies).
 * Quem ligou a verificação em duas etapas e ainda não digitou o código conta como NÃO conectado: getUser() devolve
 * user = null. Fica aqui, e não em cada rota, para nenhuma rota (atual ou futura) esquecer a conferência.
 */
export async function createClient() {
  const supabase = await createClientDoLogin();
  const getUser = supabase.auth.getUser.bind(supabase.auth);
  supabase.auth.getUser = async (jwt?: string): Promise<UserResponse> => {
    const r = await getUser(jwt);
    if (r.error || !r.data.user?.factors?.length) return r;
    const token = jwt ?? (await supabase.auth.getSession()).data.session?.access_token;
    if (!faltaSegundoFator(r.data.user, token)) return r;
    return { data: { user: null }, error: null } as unknown as UserResponse;
  };
  return supabase;
}
