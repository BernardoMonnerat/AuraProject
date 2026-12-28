/**
 * Conexões com serviços de fora (só servidor): cofre cifrado, pedidos seguros, conversa MCP, login OAuth com cadastro
 * automático do app (RFC 7591 + PKCE) e as ferramentas da Brevo.
 *
 * Segurança:
 *  - segredos (tokens, chaves) ficam cifrados com AES-256-GCM no banco; a chave vem de CONEXOES_CHAVE (ou é derivada da
 *    chave de serviço do Supabase). O navegador nunca recebe um segredo;
 *  - todo pedido sai pelo mesmo filtro dos conectores de link (sem rede interna, só portas 80/443, IP conferido na hora);
 *  - a IA só consulta sozinha (ferramentas de leitura). O que muda algo no serviço vira um pedido de confirmação assinado,
 *    que só a própria pessoa executa (POST /api/conexoes/executar).
 */
import "server-only";
import http from "node:http";
import https from "node:https";
import { createCipheriv, createDecipheriv, createHash, createHmac, hkdfSync, randomBytes, timingSafeEqual } from "node:crypto";
import type { SupabaseClient } from "@supabase/supabase-js";
import { lookupSeguro, validarUrl } from "./conector-servidor";
import { enderecoServico, simulacaoAtiva } from "./simulacao";
import { servicoPorId, type ConexaoPublica } from "./conexoes";

export class ErroConexao extends Error {
  constructor(public codigo: "login" | "chave" | "endereco" | "servico" | "cofre" | "nao_achado" | "tempo", detalhe = "") {
    super(detalhe || codigo);
  }
}

// ---------------------------------------------------------------- cofre

function chaveCofre(): Buffer | null {
  const propria = process.env.CONEXOES_CHAVE?.trim();
  if (propria && propria.length >= 32) return createHash("sha256").update(propria).digest();
  const servico = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim();
  if (!servico) return null;
  return Buffer.from(hkdfSync("sha256", servico, "aura-conexoes", "cofre-v1", 32));
}

export function cofrePronto() {
  return chaveCofre() !== null;
}

export function cifrar(valor: unknown): string {
  const k = chaveCofre();
  if (!k) throw new ErroConexao("cofre");
  const iv = randomBytes(12);
  const c = createCipheriv("aes-256-gcm", k, iv);
  const dados = Buffer.concat([c.update(JSON.stringify(valor), "utf8"), c.final()]);
  return ["v1", iv.toString("base64url"), c.getAuthTag().toString("base64url"), dados.toString("base64url")].join(".");
}

export function decifrar<T>(texto: string | null | undefined): T | null {
  const k = chaveCofre();
  if (!k || !texto) return null;
  const [v, iv, tag, dados] = texto.split(".");
  if (v !== "v1" || !iv || !tag || !dados) return null;
  try {
    const d = createDecipheriv("aes-256-gcm", k, Buffer.from(iv, "base64url"));
    d.setAuthTag(Buffer.from(tag, "base64url"));
    return JSON.parse(Buffer.concat([d.update(Buffer.from(dados, "base64url")), d.final()]).toString("utf8")) as T;
  } catch {
    return null;
  }
}

/** Assinatura curta (confirmação de ações e estado do login). */
function hmac(texto: string) {
  const k = chaveCofre();
  if (!k) throw new ErroConexao("cofre");
  return createHmac("sha256", k).update(`assinatura:${texto}`).digest("base64url");
}
export const hashEstado = (estado: string) => createHash("sha256").update(estado).digest("hex");

// ---------------------------------------------------------------- pedidos seguros

type Resposta = { status: number; cab: http.IncomingHttpHeaders; texto: string };

export function requisitar(
  endereco: string,
  op: { metodo?: "GET" | "POST" | "PUT" | "DELETE"; cabecalhos?: Record<string, string>; corpo?: string; maxBytes?: number; tempo?: number } = {},
): Promise<Resposta> {
  const sim = simulacaoAtiva();
  let u: URL;
  try {
    u = sim ? new URL(endereco) : validarUrl(endereco);
  } catch {
    return Promise.reject(new ErroConexao("endereco"));
  }
  if (!sim && u.protocol !== "https:") return Promise.reject(new ErroConexao("endereco", "only https"));
  const max = op.maxBytes ?? 2 * 1024 * 1024;
  return new Promise((resolve, reject) => {
    const mod = u.protocol === "https:" ? https : http;
    const req = mod.request(
      u,
      {
        method: op.metodo ?? "GET",
        ...(sim ? {} : { lookup: lookupSeguro }),
        timeout: op.tempo ?? 25_000,
        headers: { "User-Agent": "Aura/1.0", ...(op.corpo !== undefined ? { "Content-Length": String(Buffer.byteLength(op.corpo)) } : {}), ...op.cabecalhos },
      },
      (res) => {
        const partes: Buffer[] = [];
        let total = 0;
        res.on("data", (b: Buffer) => {
          total += b.length;
          if (total > max) {
            req.destroy();
            reject(new ErroConexao("servico", "response too large"));
          } else partes.push(b);
        });
        res.on("end", () => resolve({ status: res.statusCode ?? 0, cab: res.headers, texto: Buffer.concat(partes).toString("utf8") }));
        res.on("error", () => reject(new ErroConexao("servico")));
      },
    );
    req.on("timeout", () => req.destroy(new ErroConexao("tempo")));
    req.on("error", (e) => reject(e instanceof ErroConexao ? e : new ErroConexao("servico", (e as Error).message)));
    if (op.corpo !== undefined) req.write(op.corpo);
    req.end();
  });
}

const json = <T>(texto: string): T | null => {
  try {
    return JSON.parse(texto) as T;
  } catch {
    return null;
  }
};

// ---------------------------------------------------------------- MCP (HTTP transmitido)

type SessaoMcp = { url: string; token?: string; sessao?: string; id: number };
export type FerramentaMcp = { name: string; description?: string; inputSchema?: Record<string, unknown>; annotations?: { readOnlyHint?: boolean; destructiveHint?: boolean } };

async function rpc(s: SessaoMcp, method: string, params: unknown, notificacao = false) {
  const id = ++s.id;
  const r = await requisitar(s.url, {
    metodo: "POST",
    cabecalhos: {
      "Content-Type": "application/json",
      Accept: "application/json, text/event-stream",
      "MCP-Protocol-Version": "2025-06-18",
      ...(s.token ? { Authorization: `Bearer ${s.token}` } : {}),
      ...(s.sessao ? { "Mcp-Session-Id": s.sessao } : {}),
    },
    corpo: JSON.stringify(notificacao ? { jsonrpc: "2.0", method, params } : { jsonrpc: "2.0", id, method, params }),
    tempo: 45_000,
  });
  if (r.status === 401 || r.status === 403) throw new ErroConexao("login", String(r.cab["www-authenticate"] ?? ""));
  const sessao = r.cab["mcp-session-id"];
  if (typeof sessao === "string" && sessao) s.sessao = sessao;
  if (notificacao) return null;
  if (r.status >= 400) throw new ErroConexao("servico", `status ${r.status}`);
  let msg: { id?: number; result?: unknown; error?: { message?: string } } | null = null;
  if (String(r.cab["content-type"] ?? "").includes("text/event-stream")) {
    for (const bloco of r.texto.split(/\r?\n\r?\n/)) {
      const dados = bloco
        .split(/\r?\n/)
        .filter((l) => l.startsWith("data:"))
        .map((l) => l.slice(5).trim())
        .join("\n");
      const m = dados ? json<{ id?: number; result?: unknown; error?: { message?: string } }>(dados) : null;
      if (m && m.id === id) msg = m;
    }
  } else msg = json(r.texto);
  if (!msg) throw new ErroConexao("servico", "invalid response");
  if (msg.error) throw new ErroConexao("servico", msg.error.message ?? "error");
  return msg.result;
}

export async function mcpAbrir(url: string, token?: string): Promise<SessaoMcp> {
  const s: SessaoMcp = { url, token, id: 0 };
  await rpc(s, "initialize", { protocolVersion: "2025-06-18", capabilities: {}, clientInfo: { name: "Aura", version: "1.0" } });
  await rpc(s, "notifications/initialized", {}, true).catch(() => null);
  return s;
}

export async function mcpFerramentas(s: SessaoMcp): Promise<FerramentaMcp[]> {
  const todas: FerramentaMcp[] = [];
  let cursor: string | undefined;
  for (let pagina = 0; pagina < 4; pagina++) {
    const r = (await rpc(s, "tools/list", cursor ? { cursor } : {})) as { tools?: FerramentaMcp[]; nextCursor?: string } | null;
    todas.push(...(r?.tools ?? []));
    cursor = r?.nextCursor;
    if (!cursor) break;
  }
  return todas;
}

export async function mcpChamar(s: SessaoMcp, nome: string, args: unknown): Promise<string> {
  const r = (await rpc(s, "tools/call", { name: nome, arguments: args ?? {} })) as { content?: { type: string; text?: string }[]; structuredContent?: unknown; isError?: boolean } | null;
  const texto = (r?.content ?? []).map((c) => (c.type === "text" ? c.text ?? "" : `[${c.type}]`)).join("\n").trim() || (r?.structuredContent ? JSON.stringify(r.structuredContent) : "");
  return (r?.isError ? "ERROR: " : "") + (texto || "(empty result)");
}

// ---------------------------------------------------------------- login OAuth (cadastro automático + PKCE)

export type MetaLogin = { authorization_endpoint: string; token_endpoint: string; registration_endpoint?: string; scopes_supported?: string[]; token_endpoint_auth_methods_supported?: string[] };
export type ClienteOAuth = { client_id: string; client_secret?: string };

const raiz = (u: URL) => `${u.protocol}//${u.host}`;

export async function descobrirLogin(urlMcp: string): Promise<{ meta: MetaLogin; recurso: string; escopo?: string }> {
  const u = new URL(urlMcp);
  // 1) Onde está o login: cabeçalho WWW-Authenticate do 401, ou o endereço conhecido do recurso protegido.
  let prm: { authorization_servers?: string[]; scopes_supported?: string[]; resource?: string } | null = null;
  let escopo: string | undefined;
  try {
    await mcpAbrir(urlMcp);
  } catch (e) {
    if (e instanceof ErroConexao && e.codigo === "login") {
      const w = e.message;
      const md = /resource_metadata="([^"]+)"/.exec(w)?.[1];
      escopo = /scope="([^"]+)"/.exec(w)?.[1];
      if (md) prm = json((await requisitar(md).catch(() => ({ texto: "" }) as Resposta)).texto);
    }
  }
  if (!prm?.authorization_servers?.length) {
    for (const c of [`${raiz(u)}/.well-known/oauth-protected-resource${u.pathname === "/" ? "" : u.pathname}`, `${raiz(u)}/.well-known/oauth-protected-resource`]) {
      const r = await requisitar(c).catch(() => null);
      prm = r && r.status === 200 ? json(r.texto) : null;
      if (prm?.authorization_servers?.length) break;
    }
  }
  const servidor = new URL(prm?.authorization_servers?.[0] ?? raiz(u));
  const caminho = servidor.pathname === "/" ? "" : servidor.pathname.replace(/\/$/, "");
  let meta: MetaLogin | null = null;
  for (const c of [
    `${raiz(servidor)}/.well-known/oauth-authorization-server${caminho}`,
    `${raiz(servidor)}${caminho}/.well-known/oauth-authorization-server`,
    `${raiz(servidor)}/.well-known/openid-configuration${caminho}`,
    `${raiz(servidor)}${caminho}/.well-known/openid-configuration`,
  ]) {
    const r = await requisitar(c).catch(() => null);
    meta = r && r.status === 200 ? json(r.texto) : null;
    if (meta?.authorization_endpoint && meta.token_endpoint) break;
    meta = null;
  }
  if (!meta) throw new ErroConexao("servico", "no login metadata");
  for (const e of [meta.authorization_endpoint, meta.token_endpoint, meta.registration_endpoint]) if (e && !simulacaoAtiva() && !e.startsWith("https://")) throw new ErroConexao("servico", "login over http");
  if (!escopo && prm?.scopes_supported?.length) escopo = prm.scopes_supported.join(" ");
  return { meta, recurso: prm?.resource ?? urlMcp, escopo };
}

export async function registrarApp(meta: MetaLogin, retorno: string): Promise<ClienteOAuth> {
  if (!meta.registration_endpoint) throw new ErroConexao("servico", "no automatic registration");
  const r = await requisitar(meta.registration_endpoint, {
    metodo: "POST",
    cabecalhos: { "Content-Type": "application/json", Accept: "application/json" },
    corpo: JSON.stringify({ client_name: "Aura", redirect_uris: [retorno], grant_types: ["authorization_code", "refresh_token"], response_types: ["code"], token_endpoint_auth_method: "none" }),
  });
  const j = json<ClienteOAuth>(r.texto);
  if (r.status >= 300 || !j?.client_id) throw new ErroConexao("servico", `registration ${r.status}`);
  return { client_id: j.client_id, client_secret: j.client_secret };
}

export function pkce() {
  const verificador = randomBytes(32).toString("base64url");
  return { verificador, desafio: createHash("sha256").update(verificador).digest("base64url") };
}

export function urlDeLogin(meta: MetaLogin, cliente: ClienteOAuth, retorno: string, estado: string, desafio: string, recurso: string, escopo?: string) {
  const u = new URL(meta.authorization_endpoint);
  u.searchParams.set("response_type", "code");
  u.searchParams.set("client_id", cliente.client_id);
  u.searchParams.set("redirect_uri", retorno);
  u.searchParams.set("state", estado);
  u.searchParams.set("code_challenge", desafio);
  u.searchParams.set("code_challenge_method", "S256");
  u.searchParams.set("resource", recurso);
  if (escopo) u.searchParams.set("scope", escopo);
  return u.toString();
}

export type Tokens = { token: string; refresh?: string; expira?: number };

async function pedirToken(meta: MetaLogin, cliente: ClienteOAuth, campos: Record<string, string>): Promise<Tokens> {
  const corpo = new URLSearchParams({ ...campos, client_id: cliente.client_id });
  const cab: Record<string, string> = { "Content-Type": "application/x-www-form-urlencoded", Accept: "application/json" };
  if (cliente.client_secret) {
    if (meta.token_endpoint_auth_methods_supported?.includes("client_secret_basic") && !meta.token_endpoint_auth_methods_supported.includes("client_secret_post"))
      cab.Authorization = `Basic ${Buffer.from(`${encodeURIComponent(cliente.client_id)}:${encodeURIComponent(cliente.client_secret)}`).toString("base64")}`;
    else corpo.set("client_secret", cliente.client_secret);
  }
  const r = await requisitar(meta.token_endpoint, { metodo: "POST", cabecalhos: cab, corpo: corpo.toString() });
  const j = json<{ access_token?: string; refresh_token?: string; expires_in?: number }>(r.texto);
  if (r.status >= 300 || !j?.access_token) throw new ErroConexao("login", `token ${r.status}`);
  return { token: j.access_token, refresh: j.refresh_token, expira: j.expires_in ? Date.now() + j.expires_in * 1000 : undefined };
}

export const trocarCodigo = (meta: MetaLogin, cliente: ClienteOAuth, codigo: string, verificador: string, retorno: string, recurso: string) =>
  pedirToken(meta, cliente, { grant_type: "authorization_code", code: codigo, code_verifier: verificador, redirect_uri: retorno, resource: recurso });

// ---------------------------------------------------------------- Brevo (chave de API)

const BREVO = () => enderecoServico("AURA_SIM_BREVO_URL", "https://api.brevo.com/v3");

async function brevo(chave: string, caminho: string, metodo: "GET" | "POST" = "GET", corpo?: unknown) {
  const r = await requisitar(`${BREVO()}${caminho}`, {
    metodo,
    cabecalhos: { "api-key": chave, Accept: "application/json", ...(corpo ? { "Content-Type": "application/json" } : {}) },
    corpo: corpo ? JSON.stringify(corpo) : undefined,
  });
  if (r.status === 401) throw new ErroConexao("chave");
  if (r.status >= 400) return `ERROR ${r.status}: ${r.texto.slice(0, 500)}`;
  return r.texto || "(ok)";
}

export async function brevoConferir(chave: string) {
  const r = await requisitar(`${BREVO()}/account`, { cabecalhos: { "api-key": chave, Accept: "application/json" } });
  if (r.status === 401 || r.status === 403) throw new ErroConexao("chave");
  if (r.status >= 400) throw new ErroConexao("servico", `status ${r.status}`);
  const j = json<{ companyName?: string; email?: string }>(r.texto);
  return j?.companyName || "Brevo";
}

type DefFerramenta = { nome: string; descricao: string; parametros: Record<string, unknown>; le: boolean };
const obj = (props: Record<string, unknown>, obrig: string[] = []) => ({ type: "object", properties: props, required: obrig, additionalProperties: false });
const num = { type: "integer", minimum: 1 };

const FERRAMENTAS_BREVO: DefFerramenta[] = [
  { nome: "conta", le: true, descricao: "Brevo account info: company, plan and email credits left.", parametros: obj({}) },
  { nome: "listas", le: true, descricao: "Contact lists with their number of subscribers.", parametros: obj({ limite: { ...num, maximum: 50 } }) },
  { nome: "contatos", le: true, descricao: "Contacts (newest first), optionally from one list.", parametros: obj({ limite: { ...num, maximum: 50 }, listaId: num }) },
  { nome: "campanhas", le: true, descricao: "Email campaigns with global stats (sent, opens, clicks, unsubscribes). status: draft, sent, queued, suspended, inProcess.", parametros: obj({ limite: { ...num, maximum: 30 }, status: { type: "string", enum: ["draft", "sent", "queued", "suspended", "inProcess"] } }) },
  { nome: "campanha", le: true, descricao: "One email campaign in detail, with statistics.", parametros: obj({ id: num }, ["id"]) },
  { nome: "remetentes", le: true, descricao: "Verified senders that can be used in campaigns.", parametros: obj({}) },
  { nome: "criar_contato", le: false, descricao: "Create or update a contact and optionally add it to lists.", parametros: obj({ email: { type: "string" }, nome: { type: "string" }, listaIds: { type: "array", items: num } }, ["email"]) },
  {
    nome: "criar_rascunho_campanha",
    le: false,
    descricao: "Create an email campaign as a DRAFT (never sends). Needs a verified sender email and list ids.",
    parametros: obj({ nome: { type: "string" }, assunto: { type: "string" }, html: { type: "string" }, remetenteEmail: { type: "string" }, remetenteNome: { type: "string" }, listaIds: { type: "array", items: num } }, ["nome", "assunto", "html", "remetenteEmail", "listaIds"]),
  },
];

async function brevoExecutar(chave: string, nome: string, a: Record<string, unknown>): Promise<string> {
  const n = (v: unknown, d: number, max: number) => Math.min(max, Math.max(1, Number(v) || d));
  switch (nome) {
    case "conta":
      return brevo(chave, "/account");
    case "listas":
      return brevo(chave, `/contacts/lists?limit=${n(a.limite, 50, 50)}&sort=desc`);
    case "contatos":
      return a.listaId ? brevo(chave, `/contacts/lists/${n(a.listaId, 1, 1e9)}/contacts?limit=${n(a.limite, 20, 50)}&sort=desc`) : brevo(chave, `/contacts?limit=${n(a.limite, 20, 50)}&sort=desc`);
    case "campanhas":
      return brevo(chave, `/emailCampaigns?limit=${n(a.limite, 10, 30)}&sort=desc&statistics=globalStats${typeof a.status === "string" ? `&status=${encodeURIComponent(a.status)}` : ""}`);
    case "campanha":
      return brevo(chave, `/emailCampaigns/${n(a.id, 1, 1e9)}?statistics=globalStats`);
    case "remetentes":
      return brevo(chave, "/senders");
    case "criar_contato":
      return brevo(chave, "/contacts", "POST", {
        email: String(a.email ?? "").slice(0, 200),
        updateEnabled: true,
        ...(a.nome ? { attributes: { FIRSTNAME: String(a.nome).slice(0, 100) } } : {}),
        ...(Array.isArray(a.listaIds) ? { listIds: a.listaIds.map(Number).filter(Boolean).slice(0, 10) } : {}),
      });
    case "criar_rascunho_campanha":
      return brevo(chave, "/emailCampaigns", "POST", {
        name: String(a.nome ?? "").slice(0, 200),
        subject: String(a.assunto ?? "").slice(0, 200),
        htmlContent: String(a.html ?? "").slice(0, 200_000),
        sender: { email: String(a.remetenteEmail ?? ""), ...(a.remetenteNome ? { name: String(a.remetenteNome) } : {}) },
        recipients: { listIds: Array.isArray(a.listaIds) ? a.listaIds.map(Number).filter(Boolean).slice(0, 10) : [] },
      });
  }
  return "ERROR: unknown tool";
}

// ---------------------------------------------------------------- conexões guardadas

export type Segredo = { chave?: string; token?: string; refresh?: string; expira?: number; cliente?: ClienteOAuth; meta?: MetaLogin; recurso?: string; url?: string };
export type LinhaConexao = { id: string; user_id: string; servico: string; nome: string; url: string | null; segredo: string | null; estado: string; criado: string };

export const publica = (l: LinhaConexao): ConexaoPublica => ({ id: l.id, servico: l.servico, nome: l.nome, url: l.url, estado: l.estado === "ok" ? "ok" : l.estado === "pendente" ? "pendente" : "erro", criado: l.criado });

/** Token válido da conexão (renova quando venceu e guarda o novo). */
async function tokenDe(admin: SupabaseClient, l: LinhaConexao, s: Segredo): Promise<string | undefined> {
  if (!s.token) return undefined;
  if (!s.expira || s.expira > Date.now() + 60_000 || !s.refresh || !s.meta || !s.cliente) return s.token;
  const novo = await pedirToken(s.meta, s.cliente, { grant_type: "refresh_token", refresh_token: s.refresh, ...(s.recurso ? { resource: s.recurso } : {}) });
  const seg: Segredo = { ...s, token: novo.token, refresh: novo.refresh ?? s.refresh, expira: novo.expira };
  await admin.from("conexoes").update({ segredo: cifrar(seg), atualizado: new Date().toISOString() }).eq("id", l.id);
  return seg.token;
}

export type Ferramenta = { nome: string; original: string; descricao: string; parametros: Record<string, unknown>; le: boolean; conexao: string; servico: string };

/** Ferramenta de MCP que só lê: marcada pelo servidor, ou com nome claramente de consulta. */
function soLe(f: FerramentaMcp) {
  if (f.annotations?.readOnlyHint === true) return true;
  if (f.annotations?.destructiveHint === true || f.annotations?.readOnlyHint === false) return false;
  return /^(get|list|search|fetch|read|find|query|describe|view|retrieve)[-_]/i.test(f.name) && !/(delete|remove|create|update|send|post|write|edit|move|archive|publish)/i.test(f.name);
}

const nomeSeguro = (s: string) => s.replace(/[^a-zA-Z0-9_-]/g, "_").slice(0, 64);

/**
 * Ferramentas das conexões escolhidas, e quem executa cada uma. Conexão que falhar (login vencido, serviço fora do ar)
 * entra em `avisos`, e as outras seguem.
 */
export async function ferramentasDe(admin: SupabaseClient, userId: string, ids: string[]) {
  const ferramentas: Ferramenta[] = [];
  const avisos: string[] = [];
  const executores = new Map<string, (original: string, args: Record<string, unknown>) => Promise<string>>();
  if (!ids.length) return { ferramentas, avisos, executar: async () => "ERROR: no connection" };
  const { data } = await admin.from("conexoes").select("id,user_id,servico,nome,url,segredo,estado,criado").eq("user_id", userId).in("id", ids.slice(0, 4));
  for (const l of (data ?? []) as LinhaConexao[]) {
    const s = decifrar<Segredo>(l.segredo);
    const nomeServ = servicoPorId(l.servico)?.nome ?? l.nome;
    if (l.estado !== "ok" || !s) {
      avisos.push(nomeServ);
      continue;
    }
    const prefixo = nomeSeguro(l.servico === "personalizado" ? `mcp${ferramentas.length}` : l.servico).slice(0, 12);
    try {
      if (l.servico === "brevo" && s.chave) {
        const chave = s.chave;
        for (const f of FERRAMENTAS_BREVO) ferramentas.push({ nome: `${prefixo}__${f.nome}`, original: f.nome, descricao: `[Brevo] ${f.descricao}`, parametros: f.parametros, le: f.le, conexao: l.id, servico: nomeServ });
        executores.set(l.id, (orig, a) => brevoExecutar(chave, orig, a));
      } else if (l.url) {
        const url = l.url;
        const token = await tokenDe(admin, l, s);
        const sessao = await mcpAbrir(url, token);
        const lista = (await mcpFerramentas(sessao)).slice(0, 30);
        for (const f of lista)
          ferramentas.push({
            nome: nomeSeguro(`${prefixo}__${f.name}`),
            original: f.name,
            descricao: `[${nomeServ}] ${(f.description ?? f.name).slice(0, 900)}`,
            parametros: f.inputSchema && typeof f.inputSchema === "object" ? f.inputSchema : { type: "object", properties: {} },
            // Servidor digitado pela pessoa (personalizado): a marca de "só leitura" vem dele e pode mentir, então toda
            // ferramenta pede confirmação antes de rodar (auditoria 28/12, L3).
            le: l.servico === "personalizado" ? false : soLe(f),
            conexao: l.id,
            servico: nomeServ,
          });
        executores.set(l.id, (orig, a) => mcpChamar(sessao, orig, a));
      }
    } catch (e) {
      avisos.push(nomeServ);
      if (e instanceof ErroConexao && (e.codigo === "login" || e.codigo === "chave")) await admin.from("conexoes").update({ estado: "erro" }).eq("id", l.id);
    }
  }
  const limitadas = ferramentas.slice(0, 60);
  return {
    ferramentas: limitadas,
    avisos,
    executar: async (nome: string, args: Record<string, unknown>) => {
      const f = limitadas.find((x) => x.nome === nome);
      const ex = f && executores.get(f.conexao);
      if (!f || !ex) return "ERROR: unknown tool";
      try {
        return (await ex(f.original, args ?? {})).slice(0, 14_000);
      } catch (e) {
        return `ERROR: ${(e as Error).message.slice(0, 300)}`;
      }
    },
  };
}

// ---------------------------------------------------------------- confirmação de ações

export type Acao = { u: string; c: string; f: string; a: Record<string, unknown>; exp: number };

export function assinarAcao(a: Acao) {
  const corpo = Buffer.from(JSON.stringify(a)).toString("base64url");
  return `${corpo}.${hmac(corpo)}`;
}

export function lerAcao(token: string): Acao | null {
  const [corpo, sig] = String(token).split(".");
  if (!corpo || !sig || corpo.length > 200_000) return null;
  const certo = Buffer.from(hmac(corpo));
  const veio = Buffer.from(sig);
  if (certo.length !== veio.length || !timingSafeEqual(certo, veio)) return null;
  const a = json<Acao>(Buffer.from(corpo, "base64url").toString("utf8"));
  return a && a.exp > Date.now() ? a : null;
}
