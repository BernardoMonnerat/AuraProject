import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import AuraMark from "@/components/brand/AuraMark";
import { createClient } from "@/lib/supabase/server";
import { safeNext } from "@/lib/auth";
import { TEXTO_APP } from "@/lib/app-texto";
import { idiomaServidor } from "@/lib/app-idioma-servidor";

export const dynamic = "force-dynamic";
// O endereço desta página carrega o token do link: nunca vai como Referer, nunca entra em busca.
export const metadata: Metadata = { title: "Entrar", robots: { index: false, follow: false }, referrer: "no-referrer" };

const OTP_TYPES = ["email", "magiclink", "signup", "invite", "recovery", "email_change"];
const TOKEN = /^[A-Za-z0-9_-]{8,512}$/;

/** a•••@dominio.com */
function mascarar(email: string): string {
  return email.replace(/^(.).*(@.*)$/, "$1•••$2");
}

/**
 * Link mágico, passo 2: o GET de /auth/callback não entra sozinho (um atacante poderia mandar à vítima o link do
 * PRÓPRIO e-mail e a vítima passaria a usar a conta dele, digitando ali os seus dados). Aqui a pessoa confirma com
 * um clique, que faz POST (mesma origem) para /auth/callback concluir a entrada. Se já houver alguém conectado,
 * a tela avisa que a conta vai ser trocada.
 */
export default async function ConfirmarEntradaPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const sp = await searchParams;
  const um = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? "";
  const tokenHash = um(sp.token_hash);
  const type = um(sp.type);
  const next = safeNext(um(sp.next));
  if (!TOKEN.test(tokenHash) || !OTP_TYPES.includes(type)) redirect("/login?error=invalid");

  let atual: string | null = null;
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    atual = user?.email ? mascarar(user.email) : null;
  } catch {
    atual = null; // sem sessão ou serviço fora: a tela segue igual, só sem o aviso de troca
  }

  const idioma = await idiomaServidor();
  const t = TEXTO_APP[idioma].login.confirmar;
  return (
    <main className="mesh relative flex min-h-dvh overflow-hidden items-center justify-center px-5">
      <div className="natal-luzes pointer-events-none !absolute inset-x-0 top-0 h-11" aria-hidden="true" />
      <div className="w-full max-w-md rounded-3xl border border-line bg-surface/70 p-7 text-center shadow-elev">
        <div className="flex justify-center">
          <AuraMark size={48} glow />
        </div>
        <h1 className="mt-5 text-xl font-semibold tracking-tightest">{t.titulo}</h1>
        <p className="mt-2 text-sm text-muted">{t.texto}</p>
        {atual && <p className="mt-4 rounded-xl border border-line bg-surface/60 p-3 text-sm text-text">{t.trocar(atual)}</p>}
        <form method="post" action="/auth/callback" className="mt-6">
          <input type="hidden" name="token_hash" value={tokenHash} />
          <input type="hidden" name="type" value={type} />
          <input type="hidden" name="next" value={next} />
          <button type="submit" className="inline-flex h-11 w-full items-center justify-center rounded-xl bg-aura-gradient text-sm font-medium text-white">
            {t.botao}
          </button>
        </form>
        <Link href={atual ? "/app" : "/"} className="mt-4 inline-block text-xs text-muted underline underline-offset-2 hover:text-text">
          {t.cancelar}
        </Link>
      </div>
    </main>
  );
}
