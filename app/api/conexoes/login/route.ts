import { randomBytes } from "node:crypto";
import { hit } from "@/lib/ratelimit";
import { clientIp } from "@/lib/security";
import { servicoPorId } from "@/lib/conexoes";
import { cifrar, descobrirLogin, hashEstado, pkce, registrarApp, urlDeLogin } from "@/lib/conexoes-servidor";
import { validarUrl } from "@/lib/conector-servidor";
import { simulacaoAtiva } from "@/lib/simulacao";
import { log } from "@/lib/log";
import { contaEBanco, enderecoRetorno } from "../comum";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 30;

const voltar = (req: Request, extra: string) => Response.redirect(new URL(`/app/plugins?${extra}`, req.url), 303);

/**
 * Começa o login num serviço: GET /api/conexoes/login?servico=notion (ou servico=personalizado&url=...).
 * Descobre o servidor de login, cadastra a Aura como app (automático), guarda o verificador PKCE cifrado e manda a
 * pessoa para a tela de login do próprio serviço. Volta em /api/conexoes/retorno.
 */
export async function GET(req: Request) {
  // Só começa um login quando o pedido vem da própria Aura (ou foi digitado): outro site não dispara (auditoria L2).
  const origem = req.headers.get("sec-fetch-site");
  if (origem && origem !== "same-origin" && origem !== "none") return voltar(req, "conexao_erro=pedido");
  if (!hit(`conexoes-login:${clientIp(req)}`, 20, 10 * 60_000).ok) return voltar(req, "conexao_erro=devagar");
  const c = await contaEBanco();
  if ("erro" in c) return voltar(req, "conexao_erro=conta");
  const q = new URL(req.url).searchParams;
  const s = servicoPorId(q.get("servico") ?? "");
  let url = s?.url;
  if (s?.tipo === "personalizado") {
    try {
      const u = simulacaoAtiva() ? new URL(q.get("url") ?? "") : validarUrl(q.get("url") ?? "");
      if (!simulacaoAtiva() && u.protocol !== "https:") throw new Error();
      url = u.toString();
    } catch {
      return voltar(req, "conexao_erro=endereco");
    }
  } else if (!s || s.tipo !== "oauth") return voltar(req, "conexao_erro=pedido");
  try {
    const retorno = enderecoRetorno(req);
    const { meta, recurso, escopo } = await descobrirLogin(url!);
    const cliente = await registrarApp(meta, retorno);
    const { verificador, desafio } = pkce();
    const estado = randomBytes(24).toString("base64url");
    // Tentativas antigas que não terminaram somem.
    await c.admin.from("conexoes").delete().eq("user_id", c.user.id).eq("estado", "pendente");
    const { error } = await c.admin.from("conexoes").insert({
      user_id: c.user.id,
      servico: s.id,
      nome: s.tipo === "personalizado" ? new URL(url!).host : s.nome,
      url,
      estado: "pendente",
      estado_login: hashEstado(estado),
      segredo: cifrar({ cliente, meta, recurso, verificador, url }),
    });
    if (error) return voltar(req, "conexao_erro=banco");
    return Response.redirect(urlDeLogin(meta, cliente, retorno, estado, desafio, recurso, escopo), 303);
  } catch (e) {
    log.warn("conexao_login_falhou", { servico: s.id, message: (e as Error).message });
    return voltar(req, `conexao_erro=servico&servico=${s.id}`);
  }
}
