import { hit } from "@/lib/ratelimit";
import { clientIp } from "@/lib/security";
import { cifrar, decifrar, hashEstado, trocarCodigo, type Segredo } from "@/lib/conexoes-servidor";
import { log } from "@/lib/log";
import { contaEBanco, enderecoRetorno } from "../comum";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 30;

const voltar = (req: Request, extra: string) => Response.redirect(new URL(`/app/plugins?${extra}`, req.url), 303);

/**
 * Volta do login do serviço: confere o estado (mesma conta, até 15 minutos), troca o código pelo token com o verificador
 * PKCE e guarda tudo cifrado.
 */
export async function GET(req: Request) {
  if (!hit(`conexoes-retorno:${clientIp(req)}`, 30, 10 * 60_000).ok) return voltar(req, "conexao_erro=devagar");
  const c = await contaEBanco();
  if ("erro" in c) return voltar(req, "conexao_erro=conta");
  const q = new URL(req.url).searchParams;
  const estado = q.get("state") ?? "";
  if (!estado || estado.length > 200) return voltar(req, "conexao_erro=pedido");
  const { data: l } = await c.admin.from("conexoes").select("id,user_id,servico,segredo,atualizado").eq("estado_login", hashEstado(estado)).eq("estado", "pendente").maybeSingle();
  if (!l || l.user_id !== c.user.id || Date.now() - new Date(l.atualizado).getTime() > 15 * 60_000) return voltar(req, "conexao_erro=expirou");
  const s = decifrar<Segredo & { verificador: string }>(l.segredo);
  const codigo = q.get("code");
  if (!s?.meta || !s.cliente || !codigo) {
    await c.admin.from("conexoes").delete().eq("id", l.id);
    return voltar(req, `conexao_erro=${q.get("error") === "access_denied" ? "negado" : "servico"}&servico=${l.servico}`);
  }
  try {
    const t = await trocarCodigo(s.meta, s.cliente, codigo.slice(0, 4_000), s.verificador, enderecoRetorno(req), s.recurso ?? s.url ?? "");
    const seg: Segredo = { token: t.token, refresh: t.refresh, expira: t.expira, cliente: s.cliente, meta: s.meta, recurso: s.recurso, url: s.url };
    // Uma conexão por serviço (o personalizado pode ter várias).
    if (l.servico !== "personalizado") await c.admin.from("conexoes").delete().eq("user_id", c.user.id).eq("servico", l.servico).neq("id", l.id);
    await c.admin.from("conexoes").update({ segredo: cifrar(seg), estado: "ok", estado_login: null, atualizado: new Date().toISOString() }).eq("id", l.id);
    return voltar(req, `conectado=${l.servico}`);
  } catch (e) {
    log.warn("conexao_retorno_falhou", { servico: l.servico, message: (e as Error).message });
    await c.admin.from("conexoes").delete().eq("id", l.id);
    return voltar(req, `conexao_erro=servico&servico=${l.servico}`);
  }
}
