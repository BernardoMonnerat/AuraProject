import { createClient } from "@/lib/supabase/server";
import { createAdminClient, semBancoPermitido } from "@/lib/supabase/admin";
import { hit } from "@/lib/ratelimit";
import { sameOrigin, isJson, lerJson, clientIp } from "@/lib/security";
import { isRecord, uuidOrNull } from "@/lib/validate";
import { paginaInicial, type Arquivos } from "@/lib/code";
import { memoria, slugDe } from "@/lib/code-servidor";
import { conferir } from "@/lib/atelier";

const ENDERECO = /^[a-z0-9][a-z0-9-]{2,40}$/;
const RESERVADO = /^(r_|previa|admin|aura|api|login|app|www|suporte|support|oficial|official|banco|bank|pix|gov|nubank|itau|bradesco|caixa|santander|mercadopago|paypal|google|apple|microsoft|facebook|instagram|whatsapp)/;
import { log } from "@/lib/log";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const resp = (b: unknown, status = 200) => Response.json(b, { status, headers: { "Cache-Control": "no-store" } });

/**
 * Publicar o projeto ({ id, publicar: true }) ou tirar do ar ({ id, publicar: false }).
 * Publicar congela uma cópia dos arquivos (coluna publicado): o site no ar só muda quando publicar de novo.
 * O endereço (slug) é criado na primeira vez; a pessoa pode escolher outro ({ endereco }), se estiver livre.
 * Publicar com algum problema grave da checagem (lib/atelier conferir) é bloqueado, a não ser que venha { mesmoAssim: true }.
 */
export async function POST(req: Request) {
  if (!sameOrigin(req)) return resp({ erro: "origem" }, 403);
  if (!isJson(req)) return resp({ erro: "formato" }, 415);
  if (!hit(`code-publicar:${clientIp(req)}`, 10, 60_000).ok) return resp({ erro: "devagar" }, 429);
  const corpo = await lerJson(req, 2_000);
  if (!corpo.ok || !isRecord(corpo.dados)) return resp({ erro: "pedido" }, 400);
  const id = uuidOrNull(corpo.dados.id);
  const publicar = corpo.dados.publicar !== false;
  const mesmoAssim = corpo.dados.mesmoAssim === true;
  const endereco = typeof corpo.dados.endereco === "string" && corpo.dados.endereco ? corpo.dados.endereco.toLowerCase() : null;
  if (endereco && (!ENDERECO.test(endereco) || RESERVADO.test(endereco))) return resp({ erro: "endereco_invalido" }, 400);
  // "dados_abertos" agora segura a publicação (auditoria 28/12, H2): coleção com cara de dado pessoal sem "privado-".
  const grave = (a: Arquivos) => conferir(a).filter((x) => x.grave && x.codigo !== "formulario");
  if (!id) return resp({ erro: "pedido" }, 400);
  const agora = new Date().toISOString();

  const admin = createAdminClient();
  if (!admin && !semBancoPermitido()) return resp({ erro: "servico" }, 503);
  if (!admin) {
    const l = memoria.get(id);
    if (!l) return resp({ erro: "nao_achado" }, 404);
    if (!publicar) Object.assign(l, { publicado: null, publicado_em: null });
    else {
      if (!paginaInicial(l.arquivos)) return resp({ erro: "sem_pagina" }, 400);
      if (!mesmoAssim && grave(l.arquivos).length) return resp({ erro: "checagem" }, 409);
      if (endereco && [...memoria.values()].some((x) => x.slug === endereco && x.id !== l.id)) return resp({ erro: "endereco_ocupado" }, 409);
      Object.assign(l, { slug: endereco ?? l.slug ?? slugDe(l.nome), publicado: { ...l.arquivos }, publicado_em: agora });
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
  if (!mesmoAssim && grave(p.arquivos as Arquivos).length) return resp({ erro: "checagem" }, 409);
  // Slug novo só na primeira vez (ou o que a pessoa escolheu); tenta de novo se, por azar, o sorteado já existir.
  for (let tentativa = 0; tentativa < 3; tentativa++) {
    const slug = endereco ?? p.slug ?? slugDe(p.nome);
    const { error } = await admin.from("code_projetos").update({ slug, publicado: p.arquivos, publicado_em: agora }).eq("id", id);
    if (!error) return resp({ slug, publicadoEm: agora });
    if (error.code === "23505" && endereco) return resp({ erro: "endereco_ocupado" }, 409);
    if (error.code !== "23505" || p.slug) {
      log.warn("code_publicar_falhou", { err: error });
      return resp({ erro: "banco" }, 500);
    }
  }
  return resp({ erro: "banco" }, 500);
}
