import { hit } from "@/lib/ratelimit";
import { sameOrigin, isJson, lerJson, clientIp } from "@/lib/security";
import { isRecord, uuidOrNull } from "@/lib/validate";
import { MAX_CONEXOES, servicoPorId } from "@/lib/conexoes";
import { brevoConferir, cifrar, ErroConexao, mcpAbrir, mcpFerramentas, publica, type LinhaConexao } from "@/lib/conexoes-servidor";
import { validarUrl } from "@/lib/conector-servidor";
import { simulacaoAtiva } from "@/lib/simulacao";
import { contaEBanco, resp } from "./comum";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 30;

const CAMPOS = "id,user_id,servico,nome,url,segredo,estado,criado";

/** Lista as conexões da conta (sem segredos). */
export async function GET() {
  const c = await contaEBanco();
  if ("erro" in c) return c.erro;
  const { data } = await c.admin.from("conexoes").select(CAMPOS).eq("user_id", c.user.id).neq("estado", "pendente").order("criado");
  return resp({ conexoes: ((data ?? []) as LinhaConexao[]).map(publica) });
}

/**
 * Conecta com chave: { servico: "brevo", chave } ou { servico: "personalizado", url, token? }.
 * Serviço com login (Notion, Canva...) não passa aqui: vai por /api/conexoes/login.
 * Personalizado sem token que pede login devolve { login: true } (o navegador abre /api/conexoes/login).
 */
export async function POST(req: Request) {
  if (!sameOrigin(req)) return resp({ erro: "origem" }, 403);
  if (!isJson(req)) return resp({ erro: "pedido" }, 415);
  if (!hit(`conexoes:${clientIp(req)}`, 20, 10 * 60_000).ok) return resp({ erro: "devagar" }, 429);
  const c = await contaEBanco();
  if ("erro" in c) return c.erro;
  const lido = await lerJson(req, 6_000);
  if (!lido.ok || !isRecord(lido.dados)) return resp({ erro: "pedido" }, 400);
  const { servico, chave, url, token } = lido.dados as Record<string, unknown>;
  const s = typeof servico === "string" ? servicoPorId(servico) : undefined;
  if (!s || (s.tipo !== "chave" && s.tipo !== "personalizado")) return resp({ erro: "pedido" }, 400);
  const { count } = await c.admin.from("conexoes").select("id", { count: "exact", head: true }).eq("user_id", c.user.id);
  if ((count ?? 0) >= MAX_CONEXOES) return resp({ erro: "limite" }, 409);

  try {
    if (s.id === "brevo") {
      if (typeof chave !== "string" || !/^[\w-]{20,200}$/.test(chave.trim())) return resp({ erro: "chave" }, 400);
      const nome = await brevoConferir(chave.trim());
      await c.admin.from("conexoes").delete().eq("user_id", c.user.id).eq("servico", "brevo");
      const { data, error } = await c.admin.from("conexoes").insert({ user_id: c.user.id, servico: "brevo", nome, segredo: cifrar({ chave: chave.trim() }), estado: "ok" }).select(CAMPOS).single();
      if (error || !data) return resp({ erro: "banco" }, 500);
      return resp({ conexao: publica(data as LinhaConexao) });
    }
    // Personalizado: servidor MCP pelo endereço.
    if (typeof url !== "string" || url.length > 500) return resp({ erro: "endereco" }, 400);
    let u: URL;
    try {
      u = simulacaoAtiva() ? new URL(url) : validarUrl(url);
      if (!simulacaoAtiva() && u.protocol !== "https:") throw new Error();
    } catch {
      return resp({ erro: "endereco" }, 400);
    }
    const tk = typeof token === "string" && token.trim() ? token.trim().slice(0, 4_000) : undefined;
    try {
      const sessao = await mcpAbrir(u.toString(), tk);
      await mcpFerramentas(sessao);
    } catch (e) {
      if (e instanceof ErroConexao && e.codigo === "login") return tk ? resp({ erro: "chave" }, 400) : resp({ login: true });
      throw e;
    }
    const { data, error } = await c.admin.from("conexoes").insert({ user_id: c.user.id, servico: "personalizado", nome: u.host, url: u.toString(), segredo: cifrar({ token: tk }), estado: "ok" }).select(CAMPOS).single();
    if (error || !data) return resp({ erro: "banco" }, 500);
    return resp({ conexao: publica(data as LinhaConexao) });
  } catch (e) {
    if (e instanceof ErroConexao) return resp({ erro: e.codigo === "chave" ? "chave" : e.codigo === "endereco" ? "endereco" : "servico" }, 400);
    return resp({ erro: "servico" }, 400);
  }
}

/** Desconecta: ?id=<uuid>. */
export async function DELETE(req: Request) {
  if (!sameOrigin(req)) return resp({ erro: "origem" }, 403);
  const c = await contaEBanco();
  if ("erro" in c) return c.erro;
  const id = uuidOrNull(new URL(req.url).searchParams.get("id"));
  if (!id) return resp({ erro: "pedido" }, 400);
  const { error } = await c.admin.from("conexoes").delete().eq("id", id).eq("user_id", c.user.id);
  return error ? resp({ erro: "banco" }, 500) : resp({ ok: true });
}
