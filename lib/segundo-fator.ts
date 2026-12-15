/**
 * Verificação em duas etapas (app autenticador, pelo MFA do Supabase): regras usadas no servidor e no middleware.
 * Nível da sessão (aal): "aal1" = só e-mail ou Google; "aal2" = também digitou o código do aplicativo.
 */
import type { User } from "@supabase/supabase-js";

/** Tela que pede o código depois do login. */
export const TELA_SEGUNDO_FATOR = "/login/verificar";
/** Ações sensíveis (apagar conta, baixar dados, novos códigos) pedem que a pessoa tenha se identificado há pouco. */
export const JANELA_IDENTIDADE_S = 10 * 60;

type Claims = { aal?: string; amr?: unknown };

/** Lê o conteúdo do token. Só use com um token que o servidor de login acabou de aceitar (depois de getUser). */
function claims(token: string | undefined): Claims {
  try {
    const meio = (token ?? "").split(".")[1].replace(/-/g, "+").replace(/_/g, "/");
    return JSON.parse(atob(meio)) as Claims;
  } catch {
    return {};
  }
}

export function temSegundoFator(user: Pick<User, "factors"> | null | undefined): boolean {
  return (user?.factors ?? []).some((f) => f.status === "verified");
}

/** A conta tem a segunda etapa ligada e esta sessão ainda não passou por ela? `user` precisa vir de getUser (servidor). */
export function faltaSegundoFator(user: Pick<User, "factors"> | null | undefined, token: string | undefined): boolean {
  return temSegundoFator(user) && claims(token).aal !== "aal2";
}

/**
 * A pessoa se identificou nos últimos minutos? Com a segunda etapa ligada, vale o código do app; sem ela, o último login.
 * Renovar a sessão não conta (o "amr" guarda a hora em que cada método foi usado de verdade).
 */
export function identidadeRecente(user: Pick<User, "factors"> | null | undefined, token: string | undefined, agora = Date.now()): boolean {
  const { amr } = claims(token);
  if (!Array.isArray(amr)) return false;
  const exigeApp = temSegundoFator(user);
  return amr.some((m: { method?: string; timestamp?: number }) => {
    if (typeof m?.timestamp !== "number" || m.method === "token_refresh") return false;
    if (exigeApp && m.method !== "totp" && m.method !== "mfa/totp") return false;
    return agora / 1000 - m.timestamp < JANELA_IDENTIDADE_S;
  });
}
