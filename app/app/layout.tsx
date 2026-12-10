import { createClient } from "@/lib/supabase/server";
import AppShell from "@/components/app/AppShell";
import { ProvedorIdioma } from "@/components/app/Idioma";
import { ProvedorPlano } from "@/components/app/Plano";
import { idiomaServidor } from "@/lib/app-idioma-servidor";

export const dynamic = "force-dynamic";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  // Sem conta: a Aura abre como visitante (plano "visitante": IAs rápidas, limite diário, nada salvo).
  const meta = (user?.user_metadata ?? {}) as { full_name?: string; name?: string; avatar_url?: string };
  const idioma = await idiomaServidor();
  return (
    <ProvedorIdioma idioma={idioma}>
      <ProvedorPlano logado={Boolean(user)}>
        <AppShell
          user={
            user
              ? {
                  id: user.id,
                  email: user.email ?? null,
                  name: (meta.full_name ?? meta.name ?? null)?.toString().slice(0, 80) ?? null,
                  avatarUrl: typeof meta.avatar_url === "string" && /^https:\/\//.test(meta.avatar_url) ? meta.avatar_url.slice(0, 500) : null,
                }
              : null
          }
        >
          {children}
        </AppShell>
      </ProvedorPlano>
    </ProvedorIdioma>
  );
}
