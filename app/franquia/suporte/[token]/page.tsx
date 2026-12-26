import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { AuraWordmark } from "@/components/brand/AuraMark";
import { createAdminClient } from "@/lib/supabase/admin";
import { TOKEN } from "@/lib/empresa-relatorios";
import SuporteRede from "./SuporteRede";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Suporte da rede", robots: { index: false, follow: false } };

/** Link de suporte da rede (2.21.0): o franqueado pergunta; a Aura responde pela base ou abre chamado. */
export default async function Pagina({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const admin = createAdminClient();
  if (!admin || !TOKEN.test(token)) notFound();
  const { data: cfg } = await admin.from("empresa_config").select("equipe_id, dono, setores").eq("suporte_token", token).maybeSingle();
  if (!cfg || !(cfg.setores as string[]).includes("suporte_rede")) notFound();
  const q = admin.from("empresa_registros").select("dados").eq("setor", "unidades").eq("tipo", "unidade").limit(500);
  const { data: uns } = cfg.equipe_id ? await q.eq("equipe_id", cfg.equipe_id) : await q.eq("dono", cfg.dono).is("equipe_id", null);
  const unidades = [...new Set((uns ?? []).map((u) => String((u.dados as Record<string, unknown>).nome ?? "").trim()).filter(Boolean))].sort((a, b) => a.localeCompare(b, "pt-BR"));
  let rede: string | null = null;
  if (cfg.equipe_id) rede = ((await admin.from("equipes").select("nome").eq("id", cfg.equipe_id).maybeSingle()).data?.nome as string) ?? null;
  return (
    <main className="min-h-screen bg-bg px-5 py-10 text-text sm:py-14">
      <div className="mx-auto max-w-2xl">
        <header className="flex items-center justify-between gap-4">
          <AuraWordmark size={12} />
          <span className="text-xs text-muted">{rede ?? "Suporte da rede"}</span>
        </header>
        <h1 className="mt-10 text-3xl font-semibold tracking-tight sm:text-4xl">Suporte aos franqueados</h1>
        <p className="mt-3 text-muted">
          Escreva sua dúvida. A Aura responde na hora com as orientações da franqueadora. Se a resposta não estiver lá, sua pergunta vira um chamado para a equipe da franqueadora.
        </p>
        <SuporteRede token={token} unidades={unidades} />
      </div>
    </main>
  );
}
