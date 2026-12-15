import { createClient } from "@/lib/supabase/client";

/** Confere o código do aplicativo e sobe a sessão para a segunda etapa. Devolve null ou o motivo (chave de TEXTO_SEGURANCA.erros). */
export async function conferirCodigoDoApp(codigo: string, fatorId?: string): Promise<string | null> {
  try {
    const supabase = createClient();
    let id = fatorId;
    if (!id) {
      const { data, error } = await supabase.auth.mfa.listFactors();
      if (error) return "rede";
      id = data.totp[0]?.id;
      if (!id) return "indisponivel";
    }
    const { error } = await supabase.auth.mfa.challengeAndVerify({ factorId: id, code: codigo });
    if (!error) return null;
    if (error.status === 429) return "muitas";
    return error.status && error.status >= 400 && error.status < 500 ? "invalido" : "rede";
  } catch {
    return "rede";
  }
}

/** Confere o código do e-mail (login ou confirmação). Devolve o destino ou o motivo do erro. */
export async function conferirCodigoDoEmail(email: string, codigo: string, next: string): Promise<{ destino?: string; erro?: string }> {
  try {
    const r = await fetch("/auth/codigo", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ email, codigo, next }) });
    const j = (await r.json().catch(() => ({}))) as { destino?: string; erro?: string };
    return r.ok && j.destino ? { destino: j.destino } : { erro: j.erro ?? "rede" };
  } catch {
    return { erro: "rede" };
  }
}
