import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { hit } from "@/lib/ratelimit";
import { sameOrigin, isJson, lerJson, clientIp } from "@/lib/security";
import { isRecord, uuidOrNull } from "@/lib/validate";
import { paginaInicial, type Arquivos } from "@/lib/code";
import { memoria, slugDe } from "@/lib/code-servidor";
import { log } from "@/lib/log";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const resp = (b: unknown, status = 200) => Response.json(b, { status, headers: { "Cache-Control": "no-store" } });

/**
 * Publicar o projeto ({ id, publicar: true }) ou tirar do ar ({ id, publicar: false }).
 * Publicar congela uma cópia dos arquivos (coluna publicado): o site no ar só muda quando publicar de novo.
 * O endereço (slug) é criado na primeira vez e não muda depois.
 */
export async function POST(req: Request) {
  if (!sameOrigin(req)) return resp({ erro: "origem" }, 403);
  if (!isJson(req)) return resp({ erro: "formato" }, 415);
  if (!hit(`code-publicar:${clientIp(req)}`, 10, 60_000).ok) return resp({ erro: "devagar" }, 429);
  const corpo = await lerJson(req, 2_000);
  if (!corpo.ok || !isRecord(corpo.dados)) return resp({ erro: "pedido" }, 400);
  const id = uuidOrNull(corpo.dados.id);
  const publicar = corpo.dados.publicar !== false;
  if (!id) return resp({ erro: "pedido" }, 400);
  const agora = new Date().toISOString();

  const admin = createAdminClient();
  if (!admin) {
    const l = memoria.get(id);
    if (!l) return resp({ erro: "nao_achado" }, 404);
    if (!publicar) Object.assign(l, { publicado: null, publicado_em: null });
    else {
      if (!paginaInicial(l.arquivos)) return resp({ erro: "sem_pagina" }, 400);
      Object.assign(l, { slug: l.slug ?? slugDe(l.nome), publicado: { ...l.arquivos }, publicado_em: agora });
    }
    return resp({ slug: l.slug, publicadoEm: l.publicado_em });
  }

  const sb = await createClient();
  const {
    data: { user },
  } = await sb.auth.getUser();
  if (!user) return resp({ erro: "conta" }, 401);
  const { data: p } = await admin.from("code_projetos").select("user_id, nome, arquivos, slug").eq("id", id).maybeSingle();
  if (!p || p.user_id !== user.id) return resp({ erro: "nao_achado" }, 404);

  if (!publicar) {
    const { error } = await admin.from("code_projetos").update({ publicado: null, publicado_em: null }).eq("id", id);
    return error ? resp({ erro: "banco" }, 500) : resp({ slug: p.slug, publicadoEm: null });
  }
  if (!paginaInicial(p.arquivos as Arquivos)) return resp({ erro: "sem_pagina" }, 400);
  // Slug novo só na primeira vez; tenta de novo se, por azar, já existir.
  for (let tentativa = 0; tentativa < 3; tentativa++) {
    const slug = p.slug ?? slugDe(p.nome);
    const { error } = await admin.from("code_projetos").update({ slug, publicado: p.arquivos, publicado_em: agora }).eq("id", id);
    if (!error) return resp({ slug, publicadoEm: agora });
    if (error.code !== "23505" || p.slug) {
      log.warn("code_publicar_falhou", { err: error });
      return resp({ erro: "banco" }, 500);
    }
  }
  return resp({ erro: "banco" }, 500);
}
