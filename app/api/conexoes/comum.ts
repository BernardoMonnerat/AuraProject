import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { serverEnv } from "@/lib/env";
import { simulacaoAtiva } from "@/lib/simulacao";
import { cofrePronto } from "@/lib/conexoes-servidor";

export const resp = (b: unknown, status = 200) => Response.json(b, { status, headers: { "Cache-Control": "no-store" } });

/** Conta e banco para as rotas de conexões. Sem banco ou sem cofre, as conexões ficam desligadas. */
export async function contaEBanco() {
  const admin = createAdminClient();
  if (!admin || !cofrePronto()) return { erro: resp({ erro: "sem_banco" }, 503) } as const;
  const sb = await createClient();
  const {
    data: { user },
  } = await sb.auth.getUser().catch(() => ({ data: { user: null } }));
  if (!user) return { erro: resp({ erro: "conta" }, 401) } as const;
  return { admin, user } as const;
}

/** Endereço de volta do login dos serviços. */
export function enderecoRetorno(req: Request) {
  let base: string;
  try {
    base = simulacaoAtiva() ? new URL(req.url).origin : serverEnv().siteUrl;
  } catch {
    base = new URL(req.url).origin;
  }
  return `${base.replace(/\/$/, "")}/api/conexoes/retorno`;
}
