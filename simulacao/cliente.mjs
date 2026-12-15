/**
 * Ajudantes para testes em Node contra a simulação (app em http://localhost:3200 + simulação no ar).
 *
 *   import * as sim from "./simulacao/cliente.mjs";
 *   const u = await sim.criarUsuario();                       // conta nova, já logada
 *   const r = await sim.pedirApp("/app/settings", { usuario: u, ip: sim.novoIp() });
 *   const p = await sim.aprovarPagamento(id);                 // MP falso aprova e avisa o app (assinado)
 *   const linhas = await sim.sql("select plan from subscriptions where user_id = $1", [u.id]);
 *
 * Os cookies seguem o formato do @supabase/ssr instalado: nome sb-<ref>-auth-token (ref = primeiro pedaço do host
 * do Supabase, aqui "127"), valor "base64-" + base64url(JSON da sessão), em pedaços .0/.1/... acima de 3180 caracteres.
 */
import { randomBytes } from "node:crypto";
import { BANCO, CHAVE_ANON, CHAVE_SERVICO, HOST, PORTAS, URL_APP, URL_SERVICOS, URL_SUPABASE, esperar } from "./comum.mjs";
import { criarPool } from "./pg.mjs";

export { URL_APP, URL_SERVICOS, URL_SUPABASE, CHAVE_ANON, CHAVE_SERVICO };

// ---------------------------------------------------------------- banco

let pool = null;
/** SQL direto no banco da simulação (como superusuário: ignora a RLS). Devolve as linhas. */
export async function sql(texto, params = []) {
  pool ??= criarPool({ host: HOST, port: PORTAS.postgres, user: "postgres", database: BANCO }, 3);
  return (await pool.query(texto, params)).rows;
}
export function fecharBanco() {
  pool?.fechar();
  pool = null;
}

// ---------------------------------------------------------------- IPs (o app roda com AURA_CONFIAR_PROXY=1)

let ipSeq = 0;
const ipBase = randomBytes(2);
/** Um IP diferente por chamada (10.x.y.z): cada teste fica com os próprios limites de uso por IP. */
export function novoIp() {
  ipSeq += 1;
  return `10.${ipBase[0]}.${(ipBase[1] + Math.floor(ipSeq / 250)) % 256}.${(ipSeq % 250) + 1}`;
}

// ---------------------------------------------------------------- Auth

async function auth(caminho, { metodo = "POST", corpo, chave = CHAVE_ANON, jwt } = {}) {
  const r = await fetch(`${URL_SUPABASE}/auth/v1${caminho}`, {
    method: metodo,
    headers: { apikey: chave, Authorization: `Bearer ${jwt ?? chave}`, "Content-Type": "application/json", "X-Supabase-Api-Version": "2024-01-01" },
    body: corpo ? JSON.stringify(corpo) : undefined,
  });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(`auth ${caminho}: ${r.status} ${j.msg ?? JSON.stringify(j)}`);
  return j;
}

/** Nome do cookie de sessão (igual ao supabase-js: sb-<primeiro pedaço do host>-auth-token). */
export const NOME_COOKIE = `sb-${new URL(URL_SUPABASE).hostname.split(".")[0]}-auth-token`;

/** Cookies da sessão no formato do @supabase/ssr (base64url com prefixo, em pedaços de até 3180). */
export function cookiesDaSessao(sessao, nome = NOME_COOKIE) {
  const valor = "base64-" + Buffer.from(JSON.stringify(sessao), "utf8").toString("base64url");
  if (encodeURIComponent(valor).length <= 3180) return [{ name: nome, value: valor }];
  const pedacos = [];
  for (let i = 0; i < valor.length; i += 3180) pedacos.push({ name: `${nome}.${pedacos.length}`, value: valor.slice(i, i + 3180) });
  return pedacos;
}

export const cabecalhoCookie = (cookies) => cookies.map((c) => `${c.name}=${c.value}`).join("; ");

/** Entra com e-mail e senha (grant_type=password) e devolve a sessão. */
export const entrar = (email, senha) => auth("/token?grant_type=password", { corpo: { email, password: senha } });

/**
 * Cria uma conta (com a chave de serviço, e-mail já confirmado: dispara os gatilhos do schema, como handle_new_user)
 * e entra nela. Devolve { id, email, senha, sessao, cookies, cookie } — `cookie` é o cabeçalho pronto.
 */
export async function criarUsuario({ email, nome = "Pessoa de Teste", senha } = {}) {
  const e = (email ?? `teste-${Date.now()}-${randomBytes(3).toString("hex")}@simulacao.local`).toLowerCase();
  const s = senha ?? `Senha-${randomBytes(6).toString("hex")}`;
  const u = await auth("/admin/users", { chave: CHAVE_SERVICO, corpo: { email: e, password: s, email_confirm: true, user_metadata: { full_name: nome } } });
  const sessao = await entrar(e, s);
  const cookies = cookiesDaSessao(sessao);
  return { id: u.id, email: e, senha: s, sessao, cookies, cookie: cabecalhoCookie(cookies) };
}

/** Apaga a conta (admin), como o painel do Supabase. */
export const apagarUsuario = (id) => auth(`/admin/users/${id}`, { metodo: "DELETE", chave: CHAVE_SERVICO });

// ---------------------------------------------------------------- app

/**
 * Requisição ao app com a sessão (cookies), Origin do próprio site e um IP (x-forwarded-for).
 * Opções: metodo, json (corpo JSON), corpo (bruto), usuario ({cookie}) ou cookie, ip, cabecalhos, origem (false = sem Origin),
 * redirecionar ("manual" por padrão, para os testes verem 307/303).
 */
export async function pedirApp(caminho, opcoes = {}) {
  const { metodo, json, corpo, usuario, cookie, ip, cabecalhos = {}, origem = true, redirecionar = "manual", sinal } = opcoes;
  const h = { ...cabecalhos };
  const c = cookie ?? usuario?.cookie;
  if (c) h.Cookie = c;
  if (ip) h["x-forwarded-for"] = ip;
  if (origem && (metodo ?? (json || corpo ? "POST" : "GET")) !== "GET") h.Origin = URL_APP;
  if (json !== undefined) h["Content-Type"] = "application/json";
  return fetch(new URL(caminho, URL_APP), {
    method: metodo ?? (json !== undefined || corpo !== undefined ? "POST" : "GET"),
    headers: h,
    body: json !== undefined ? JSON.stringify(json) : corpo,
    redirect: redirecionar,
    signal: sinal,
  });
}

/** Lê uma resposta NDJSON (o streaming do /api/chat) e devolve a lista de eventos. */
export async function lerNdjson(res) {
  const texto = await res.text();
  return texto
    .split("\n")
    .filter((l) => l.trim())
    .map((l) => {
      try {
        return JSON.parse(l);
      } catch {
        return { bruto: l };
      }
    });
}

// ---------------------------------------------------------------- controle das imitações

async function controleEm(base, caminho, corpo, metodo) {
  const r = await fetch(`${base}/_controle${caminho}`, {
    method: metodo ?? (corpo !== undefined ? "POST" : "GET"),
    headers: { "Content-Type": "application/json" },
    body: corpo !== undefined ? JSON.stringify(corpo) : undefined,
  });
  const j = await r.json().catch(() => null);
  if (!r.ok) throw new Error(`controle ${caminho}: ${r.status} ${JSON.stringify(j)}`);
  return j;
}
/** Controle dos serviços falsos (porta 54400): controle("/mp/pagamentos"), controle("/fal/modo", { modo: "manual" }) ... */
export const controle = (caminho, corpo, metodo) => controleEm(URL_SERVICOS, caminho, corpo, metodo);
/** Controle do Supabase falso (porta 54321): caixa de e-mail e ajustes do Auth. */
export const controleSupabase = (caminho, corpo, metodo) => controleEm(URL_SUPABASE, caminho, corpo, metodo);

/** E-mails que o "GoTrue" mandou (mais novo primeiro). */
export const emails = (para) => controleSupabase(`/emails${para ? `?para=${encodeURIComponent(para)}` : ""}`);
/** Espera o e-mail (link mágico) chegar na caixa falsa. */
export async function ultimoEmail(para, ms = 10_000) {
  return esperarAte(async () => (await emails(para))[0] ?? null, { ms });
}

/**
 * O aviso do MP só entra na fila e responde; o efeito vem logo depois. Espera a fila esvaziar (itens agendados para daqui a
 * mais de 1 s são novas tentativas de algo que falhou: não espera por eles).
 */
export const esperarFila = (ms = 20_000) =>
  esperarAte(async () => (await sql("select count(*)::int n from fila_pagamentos where estado = 'processando' or (estado = 'pendente' and proxima_em < now() + interval '1 second')"))[0].n === 0, { ms, intervalo: 60 });
const comFila = async (p) => {
  const r = await p;
  await esperarFila();
  return r;
};
export const aprovarPagamento = (id, opcoes = {}) => comFila(controle(`/mp/pagamentos/${id}/aprovar`, opcoes));
export const mudarPagamento = (id, acao, opcoes = {}) => comFila(controle(`/mp/pagamentos/${id}/${acao}`, opcoes)); // recusar|estornar|chargeback|cancelar|mediacao
export const mudarAssinatura = (id, acao, opcoes = {}) => comFila(controle(`/mp/assinaturas/${id}/${acao}`, opcoes)); // autorizar|pausar|cancelar|cobrar
export const repetirAviso = (n) => comFila(controle(`/mp/avisos/${n}/repetir`, {}));
/** Aviso avulso do MP (assinatura: "certa" | "errada" | "sem"). */
export const avisoMp = (opcoes) => comFila(controle("/mp/aviso", opcoes));
export const modoOpenRouter = (opcoes) => controle("/openrouter/modo", opcoes);
export const chamadasOpenRouter = () => controle("/openrouter/chamadas");
export const modoFal = (modo, segundos) => controle("/fal/modo", { modo, segundos });
export const terminarFal = (requestId) => controle("/fal/terminar", requestId ? { request_id: requestId } : {});
export const falharFal = (requestId) => controle("/fal/falhar", requestId ? { request_id: requestId } : {});
export const contagemFal = () => controle("/fal/contagem");
export const receberWhatsapp = (opcoes) => controle("/whatsapp/receber", opcoes);
export const mensagensWhatsapp = () => controle("/whatsapp/mensagens");
export const emailsResend = () => controle("/resend/emails");
export const zerarServicos = () => controle("/zerar", {});
/** Faz a API do MP falso falhar: falhasMp({ "PUT /preapproval": 500 }); falhasMp({}) desliga. */
export const falhasMp = (mapa) => controle("/mp/falhas", mapa);

// ---------------------------------------------------------------- PostgREST direto (como o navegador faria com a chave pública)

/**
 * Pedido ao /rest/v1 do Supabase falso (PostgREST de verdade), com a chave anon e, se vier, o JWT da conta
 * (u.sessao.access_token): a RLS e os privilégios valem como no Supabase. Devolve { status, dados, texto }.
 *   await sim.rest("/profiles?select=*", { jwt });  await sim.rest("/rpc/saldo_studio", { jwt, json: { p_user: id } })
 */
export async function rest(caminho, { jwt, metodo, json, cabecalhos = {} } = {}) {
  const r = await fetch(`${URL_SUPABASE}/rest/v1${caminho}`, {
    method: metodo ?? (json !== undefined ? "POST" : "GET"),
    headers: { apikey: CHAVE_ANON, Authorization: `Bearer ${jwt ?? CHAVE_ANON}`, "Content-Type": "application/json", ...cabecalhos },
    body: json !== undefined ? JSON.stringify(json) : undefined,
  });
  const texto = await r.text();
  let dados = null;
  try {
    dados = texto ? JSON.parse(texto) : null;
  } catch {
    dados = null;
  }
  return { status: r.status, dados, texto };
}

/** Repete `fn` até devolver algo verdadeiro (ou estourar o tempo). */
export async function esperarAte(fn, { ms = 20_000, intervalo = 250 } = {}) {
  const fim = Date.now() + ms;
  let ultimo;
  while (Date.now() < fim) {
    ultimo = await fn();
    if (ultimo) return ultimo;
    await esperar(intervalo);
  }
  throw new Error(`tempo esgotado (${ms} ms) esperando a condição`);
}
