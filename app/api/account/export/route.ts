import { contaComIdentidadeRecente, pedirConfirmacao } from "@/lib/conta-segura";
import { createAdminClient } from "@/lib/supabase/admin";
import { EnvError } from "@/lib/env";
import { log } from "@/lib/log";
import { hit } from "@/lib/ratelimit";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** LGPD/GDPR: everything Aura stores about the signed-in user, as a JSON download. RLS scopes every query. */
export async function GET() {
  try {
    const { falta, user, supabase } = await contaComIdentidadeRecente();
    if (falta === "entrar") return Response.json({ error: "Unauthorized" }, { status: 401, headers: { "Cache-Control": "no-store" } });
    if (falta) return pedirConfirmacao();

    const limit = hit(`export:${user.id}`, 5, 60 * 60_000);
    if (!limit.ok) return Response.json({ error: "Too many exports. Try again later." }, { status: 429, headers: { "Cache-Control": "no-store" } });

    const doUsuario = (tabela: string, coluna = "user_id") =>
      supabase.from(tabela).select("*").eq(coluna, user.id).then((r) => r.data ?? []);
    // Tudo o que a Aura guarda da pessoa (RLS limita cada consulta às linhas dela).
    const tabelas: [string, string?][] = [
      ["profiles", "id"], ["subscriptions"], ["chats"], ["messages"], ["model_requests"], ["feedback"], ["usage"],
      ["pacotes_extras"], ["whatsapp_vinculos"], ["equipe_membros"],
      ["studio_assinaturas"], ["studio_creditos"], ["studio_perfil"], ["studio_marcas"],
      ["studio_projetos"], ["studio_edicoes"],
    ];
    const dados = await Promise.all(tabelas.map(([t, c]) => doUsuario(t, c)));

    const payload: Record<string, unknown> = {
      exported_at: new Date().toISOString(),
      user: { id: user.id, email: user.email, created_at: user.created_at, last_sign_in_at: user.last_sign_in_at },
    };
    tabelas.forEach(([t], i) => (payload[t] = dados[i]));
    // Registros de pagamento e assinaturas do Mercado Pago: só o servidor lê (sem RLS de leitura), sempre filtrando pela conta da sessão.
    const admin = createAdminClient();
    if (admin) {
      const [pg, as] = await Promise.all([
        admin.from("pagamentos_mp").select("payment_id, status, produto, created_at").eq("user_id", user.id),
        admin.from("assinaturas_mp").select("preapproval_id, produto, status, created_at, updated_at").eq("user_id", user.id),
      ]);
      payload.pagamentos_mp = pg.data ?? [];
      // Vídeos do Studio: a conta não lê mais as colunas internas (custo, prompt da fila, endereços do fal),
      // então vêm pelo servidor, com as colunas que são da pessoa.
      const { data: videos } = await admin
        .from("studio_videos")
        .select("id,tipo,modelo,pedido,com_imagem,duracao,formato,som,creditos,status,video_url,erro,projeto_id,passo,grupo,origem_id,imagem_path,arquivo_path,marca_aura,marca_id,lang,created_at,updated_at")
        .eq("user_id", user.id);
      payload.studio_videos = videos ?? [];
      payload.assinaturas_mp = as.data ?? [];
      // Programa de afiliados: o cadastro e as comissões da pessoa, sem dizer quem são os indicados.
      const [af, co] = await Promise.all([
        admin.from("afiliados").select("codigo, status, pix_tipo, pix_chave, cliques, regras_aceitas_em, created_at").eq("user_id", user.id),
        admin.from("afiliado_comissoes").select("pago_centavos, centavos, status, libera_em, paga_em, created_at").eq("afiliado", user.id),
      ]);
      payload.afiliados = af.data ?? [];
      payload.afiliado_comissoes = co.data ?? [];
    }

    const date = String(payload.exported_at).slice(0, 10);
    return new Response(JSON.stringify(payload, null, 2), {
      headers: {
        "Content-Type": "application/json; charset=utf-8",
        "Content-Disposition": `attachment; filename="aura-export-${date}.json"`,
        "Cache-Control": "private, no-store",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch (err) {
    if (err instanceof EnvError) {
      log.alert("env_missing", { route: "/api/account/export", missing: err.missing });
      return Response.json({ error: "Service unavailable." }, { status: 503 });
    }
    log.error("account_export_crash", { err });
    return Response.json({ error: "Something went wrong." }, { status: 500 });
  }
}
