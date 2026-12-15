/**
 * Supabase falso da simulação (porta 54321 = NEXT_PUBLIC_SUPABASE_URL).
 *  - /rest/v1/*    → repassa para o PostgREST de verdade (porta 54322), com os cabeçalhos do supabase-js.
 *  - /auth/v1/*    → imita o GoTrue no que o @supabase/supabase-js / @supabase/ssr usam (link mágico, sessão, admin).
 *  - /storage/v1/* → imita o Storage (upload, links assinados, envio assinado, list, remove), com arquivos em
 *                    simulacao/.dados/storage e metadados em storage.objects; respeita tipo e tamanho do bucket.
 *  - /_controle/*  → caixa de e-mail falsa e ajustes do Auth (para os testes).
 * Rodar: node simulacao/supabase-falso.mjs   (o subir.mjs já faz isso)
 */
import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import { createHash, randomBytes, randomUUID, randomInt } from "node:crypto";
import { codigoTotp, segredoTotp } from "./totp.mjs";
import {
  CHAVE_ANON, CHAVE_SERVICO, HOST, PASTA_STORAGE, PORTAS, URL_APP, URL_POSTGREST, URL_SUPABASE,
  assinarJwt, lerCorpo, lerJson, lerJwt, registrar, responderJson,
} from "./comum.mjs";
import { poolBanco } from "./banco.mjs";

const db = poolBanco(6);
const SERVICO = "supabase";

/** Ajustes do Auth (mudam por /_controle/auth/config). */
const config = {
  /** Validade do access token (s). O padrão do Supabase é 3600. */
  validadeJwt: 3600,
  /** Validade do link mágico (s). O padrão do Supabase é 3600. */
  validadeOtp: 3600,
  /** Intervalo mínimo entre dois links para o mesmo e-mail (s). O padrão do Supabase é 60. */
  intervaloOtp: 60,
  /** Endereço do site e os de retorno permitidos (Auth > URL Configuration). */
  siteUrl: process.env.AURA_SIM_SITE_URL || URL_APP,
  retornosPermitidos: [URL_APP, "http://localhost:3000", `http://127.0.0.1:${PORTAS.app}`],
};

/** Caixa de e-mail falsa: tudo o que o "GoTrue" mandaria por e-mail. */
const caixa = [];
/** Desafios PKCE do link mágico (token_hash → { desafio, metodo }) e códigos de troca (auth_code → ...). */
const desafiosPkce = new Map();
/** Desafios da segunda etapa (challenge_id → { fator, em }). */
const desafiosMfa = new Map();
const codigosPkce = new Map();

// ---------------------------------------------------------------- utilidades

const iso = (v) => {
  if (!v) return null;
  const d = v instanceof Date ? v : new Date(String(v).replace(" ", "T").replace(/([+-]\d\d)$/, "$1:00"));
  return Number.isNaN(d.getTime()) ? null : d.toISOString();
};

function cors(req, res) {
  const origem = req.headers.origin;
  res.setHeader("Access-Control-Allow-Origin", origem || "*");
  if (origem) res.setHeader("Vary", "Origin");
  res.setHeader("Access-Control-Allow-Credentials", "true");
  res.setHeader("Access-Control-Allow-Methods", "GET, POST, PUT, PATCH, DELETE, HEAD, OPTIONS");
  res.setHeader(
    "Access-Control-Allow-Headers",
    req.headers["access-control-request-headers"] ||
      "authorization, apikey, content-type, x-client-info, x-supabase-api-version, prefer, range, accept-profile, content-profile, x-upsert, cache-control, x-metadata",
  );
  res.setHeader("Access-Control-Expose-Headers", "content-range, content-length, content-type, etag, x-total-count, link, x-supabase-api-version, range, accept-ranges");
  res.setHeader("Access-Control-Max-Age", "600");
}

function portador(req) {
  const a = req.headers.authorization ?? "";
  return a.toLowerCase().startsWith("bearer ") ? a.slice(7).trim() : null;
}

/** apikey obrigatória em tudo (como o gateway do Supabase): anon ou service_role válidas. */
function apikeyValida(req, url) {
  const k = req.headers.apikey ?? url.searchParams.get("apikey");
  if (!k) return false;
  const c = lerJwt(k);
  return !!c && (c.role === "anon" || c.role === "service_role");
}

function erroAuth(res, status, code, msg) {
  responderJson(res, status, { code: status, error_code: code, msg }, { "X-Supabase-Api-Version": "2024-01-01" });
}

// ---------------------------------------------------------------- /rest/v1 → PostgREST

const SEM_REPASSE = new Set(["host", "connection", "content-length", "transfer-encoding", "keep-alive", "upgrade", "proxy-connection", "origin"]);

function repassarRest(req, res, url) {
  const destino = new URL(URL_POSTGREST);
  const cabecalhos = {};
  for (const [k, v] of Object.entries(req.headers)) if (!SEM_REPASSE.has(k)) cabecalhos[k] = v;
  if (!cabecalhos.authorization) cabecalhos.authorization = `Bearer ${req.headers.apikey ?? url.searchParams.get("apikey")}`;
  const caminho = url.pathname.slice("/rest/v1".length) || "/";
  url.searchParams.delete("apikey");
  const qs = url.searchParams.toString();
  const pedido = http.request(
    { host: destino.hostname, port: destino.port, method: req.method, path: caminho + (qs ? `?${qs}` : ""), headers: cabecalhos },
    (resp) => {
      const saida = {};
      for (const [k, v] of Object.entries(resp.headers)) {
        if (k.startsWith("access-control-") || k === "connection" || k === "keep-alive") continue;
        saida[k] = v;
      }
      res.writeHead(resp.statusCode ?? 502, saida);
      resp.pipe(res);
    },
  );
  pedido.on("error", (err) => {
    if (!res.headersSent) responderJson(res, 502, { message: `PostgREST fora do ar: ${err.message}` });
    else res.destroy();
  });
  req.pipe(pedido);
}

// ---------------------------------------------------------------- /auth/v1 (GoTrue)

const CAMPOS_USUARIO =
  "id, aud, role, email, phone, email_confirmed_at, phone_confirmed_at, confirmed_at, confirmation_sent_at, last_sign_in_at, raw_app_meta_data, raw_user_meta_data, created_at, updated_at, is_anonymous, banned_until";

function usuarioPublico(u, identidades = [], fatores = []) {
  return {
    ...(fatores.length ? { factors: fatores.map((f) => ({ id: f.id, friendly_name: f.friendly_name ?? undefined, factor_type: f.factor_type, status: f.status, created_at: iso(f.created_at), updated_at: iso(f.updated_at) })) } : {}),
    id: u.id,
    aud: u.aud ?? "authenticated",
    role: u.role ?? "authenticated",
    email: u.email ?? "",
    email_confirmed_at: iso(u.email_confirmed_at) ?? undefined,
    phone: u.phone ?? "",
    confirmation_sent_at: iso(u.confirmation_sent_at) ?? undefined,
    confirmed_at: iso(u.confirmed_at) ?? undefined,
    last_sign_in_at: iso(u.last_sign_in_at) ?? undefined,
    app_metadata: u.raw_app_meta_data ?? {},
    user_metadata: u.raw_user_meta_data ?? {},
    identities: identidades.map((i) => ({
      identity_id: i.id,
      id: i.provider_id,
      user_id: i.user_id,
      identity_data: i.identity_data,
      provider: i.provider,
      last_sign_in_at: iso(i.last_sign_in_at),
      created_at: iso(i.created_at),
      updated_at: iso(i.updated_at),
      email: i.email,
    })),
    created_at: iso(u.created_at),
    updated_at: iso(u.updated_at),
    is_anonymous: !!u.is_anonymous,
  };
}

async function buscarUsuario(id) {
  if (!/^[0-9a-f-]{36}$/i.test(String(id))) return null;
  const { rows } = await db.query(`select ${CAMPOS_USUARIO} from auth.users where id = $1`, [id]);
  if (!rows[0]) return null;
  const { rows: ids } = await db.query("select * from auth.identities where user_id = $1 order by created_at", [id]);
  const { rows: fatores } = await db.query("select id, friendly_name, factor_type, status::text as status, created_at, updated_at from auth.mfa_factors where user_id = $1 order by created_at", [id]);
  return usuarioPublico(rows[0], ids, fatores);
}

async function usuarioPorEmail(email) {
  const { rows } = await db.query(`select ${CAMPOS_USUARIO} from auth.users where lower(email) = lower($1)`, [email]);
  return rows[0] ?? null;
}

/** Cria o usuário em auth.users (dispara os gatilhos do schema, como handle_new_user) e a identidade "email". */
async function criarUsuario({ email, senha = null, confirmado = false, metadados = {}, appMetadados = null, telefone = null }) {
  const app = appMetadados ?? { provider: "email", providers: ["email"] };
  const { rows } = await db.query(
    `insert into auth.users (email, encrypted_password, email_confirmed_at, raw_user_meta_data, raw_app_meta_data, phone, confirmation_sent_at)
     values (lower($1), case when $2::text is null then null else public.crypt($2::text, public.gen_salt('bf')) end,
             case when $3::boolean then now() else null end, $4::jsonb, $5::jsonb, $6, case when $3::boolean then null else now() end)
     returning id`,
    [email, senha, confirmado, metadados ?? {}, app, telefone],
  );
  const id = rows[0].id;
  await db.query(
    "insert into auth.identities (provider_id, user_id, identity_data, provider) values ($1::text, $2::uuid, $3::jsonb, 'email')",
    [id, id, { sub: id, email: email.toLowerCase(), email_verified: confirmado, phone_verified: false }],
  );
  return id;
}

/** Sessão nova: linha em auth.sessions, refresh token e o access token (JWT HS256 como o do Supabase). */
async function novaSessao(userId, metodo = "otp", sessaoId = null, aal = null) {
  const u = await buscarUsuario(userId);
  if (!u) throw new Error("usuario_sumiu");
  let sid = sessaoId;
  if (!sid) {
    const { rows } = await db.query("insert into auth.sessions (user_id) values ($1) returning id", [userId]);
    sid = rows[0].id;
  } else {
    await db.query("update auth.sessions set updated_at = now() where id = $1", [sid]);
  }
  const refresh = randomBytes(9).toString("base64url");
  await db.query("insert into auth.refresh_tokens (token, user_id, session_id) values ($1, $2, $3)", [refresh, userId, sid]);
  const agora = Math.floor(Date.now() / 1000);
  const exp = agora + config.validadeJwt;
  // Métodos usados na sessão (amr): cada um guarda a hora em que foi usado; renovar o token não muda nenhuma.
  const { rows: atual } = await db.query("select aal, amr from auth.sessions where id = $1", [sid]);
  const amr = metodo === "token_refresh" ? atual[0].amr : [{ method: metodo, timestamp: agora }, ...atual[0].amr.filter((m) => m.method !== metodo)];
  const nivel = aal ?? atual[0].aal;
  await db.query("update auth.sessions set aal = $2, amr = $3::jsonb where id = $1", [sid, nivel, JSON.stringify(amr)]);
  const access = assinarJwt({
    aud: "authenticated",
    exp,
    iat: agora,
    iss: `${URL_SUPABASE}/auth/v1`,
    sub: userId,
    email: u.email,
    phone: u.phone,
    app_metadata: u.app_metadata,
    user_metadata: u.user_metadata,
    role: "authenticated",
    aal: nivel,
    amr,
    session_id: sid,
    is_anonymous: false,
  });
  return { access_token: access, token_type: "bearer", expires_in: config.validadeJwt, expires_at: exp, refresh_token: refresh, user: u };
}

/** Usuário e sessão do access token (como o GET /user do GoTrue confere). */
async function usuarioDoToken(token) {
  const c = lerJwt(token);
  if (!c) return { erro: [403, "bad_jwt", "invalid JWT: unable to parse or verify signature, token has invalid claims: token is expired"] };
  if (c.role !== "authenticated" || !c.sub) return { erro: [403, "bad_jwt", "invalid claim: missing sub claim"] };
  if (c.session_id) {
    const { rows } = await db.query("select 1 from auth.sessions where id = $1", [c.session_id]);
    if (!rows[0]) return { erro: [403, "session_not_found", "Session from session_id claim in JWT does not exist"] };
  }
  const u = await buscarUsuario(c.sub);
  if (!u) return { erro: [403, "user_not_found", "User from sub claim in JWT does not exist"] };
  return { usuario: u, claims: c };
}

function ehServico(req) {
  const c = lerJwt(portador(req));
  return !!c && c.role === "service_role";
}

/** Para onde o link mágico manda: o redirect_to pedido, se estiver na lista; senão o endereço do site. */
function destinoPermitido(pedido) {
  if (!pedido) return config.siteUrl;
  try {
    const u = new URL(pedido);
    if (config.retornosPermitidos.some((p) => u.origin === new URL(p).origin)) return pedido;
  } catch {
    /* cai no site */
  }
  return config.siteUrl;
}

/** Gera o link mágico, guarda o token_hash (uso único) e põe o e-mail na caixa falsa. */
async function gerarLink({ usuario, novo, redirectTo, desafio, metodoDesafio }) {
  const otp = String(randomInt(0, 1_000_000)).padStart(6, "0");
  let tokenHash = createHash("sha224").update(usuario.email + otp).digest("hex");
  if (desafio) tokenHash = `pkce_${tokenHash}`;
  const tipoToken = novo ? "confirmation_token" : "magiclink_token";
  await db.query("delete from auth.one_time_tokens where user_id = $1 and token_type = $2", [usuario.id, tipoToken]);
  await db.query("insert into auth.one_time_tokens (user_id, token_type, token_hash, relates_to) values ($1, $2, $3, $4)", [
    usuario.id,
    tipoToken,
    tokenHash,
    usuario.email,
  ]);
  if (desafio) desafiosPkce.set(tokenHash, { desafio, metodo: metodoDesafio ?? "s256" });
  const retorno = destinoPermitido(redirectTo);
  // Modelo de e-mail recomendado no docs/HANDOFF.md §9: {{ .RedirectTo }}?token_hash={{ .TokenHash }}&type=email
  const link = `${retorno}${retorno.includes("?") ? "&" : "?"}token_hash=${encodeURIComponent(tokenHash)}&type=email`;
  // Link do modelo padrão do Supabase (passa pelo /auth/v1/verify, que redireciona com ?code= ou #access_token=).
  const linkPadrao = `${URL_SUPABASE}/auth/v1/verify?token=${encodeURIComponent(tokenHash)}&type=${novo ? "signup" : "magiclink"}&redirect_to=${encodeURIComponent(retorno)}`;
  const email = {
    id: randomUUID(),
    para: usuario.email,
    assunto: novo ? "Confirm Your Signup" : "Your Magic Link",
    tipo: novo ? "signup" : "magiclink",
    link,
    linkPadrao,
    token_hash: tokenHash,
    otp,
    redirect_to: retorno,
    criado_em: new Date().toISOString(),
  };
  caixa.push(email);
  registrar(SERVICO, `e-mail (${email.tipo}) para ${usuario.email}`);
  return { email, tokenHash, otp, tipoToken, retorno };
}

/** Consome um token_hash (uso único). Devolve o usuário ou o motivo. */
async function consumirToken({ tokenHash, email, otp }) {
  let hash = tokenHash;
  if (!hash && email && otp) hash = createHash("sha224").update(email.toLowerCase() + otp).digest("hex");
  if (!hash) return null;
  const { rows } = await db.query(
    "delete from auth.one_time_tokens where token_hash = $1 or token_hash = $2 returning user_id, token_type, created_at",
    [hash, `pkce_${hash}`],
  );
  const t = rows[0];
  if (!t) return null;
  const idade = (Date.now() - new Date(iso(t.created_at)).getTime()) / 1000;
  if (idade > config.validadeOtp) return { expirado: true };
  return { userId: t.user_id, tipo: t.token_type, hash };
}

async function confirmarEntrada(userId) {
  await db.query("update auth.users set email_confirmed_at = coalesce(email_confirmed_at, now()), last_sign_in_at = now(), updated_at = now() where id = $1", [
    userId,
  ]);
  await db.query(
    "update auth.identities set last_sign_in_at = now(), identity_data = identity_data || '{\"email_verified\": true}'::jsonb where user_id = $1",
    [userId],
  );
}

function desafioConfere(verificador, desafio, metodo) {
  if (!verificador) return false;
  if (String(metodo).toLowerCase() === "plain") return verificador === desafio;
  return createHash("sha256").update(verificador).digest("base64url") === desafio;
}

async function tratarAuth(req, res, url) {
  const rota = url.pathname.slice("/auth/v1".length) || "/";
  const metodo = req.method;

  if (rota === "/health" && metodo === "GET") return responderJson(res, 200, { version: "simulacao", name: "GoTrue", description: "GoTrue falso da simulação da Aura" });
  if (rota === "/settings" && metodo === "GET")
    return responderJson(res, 200, {
      external: { email: true, phone: false, google: true, apple: false, anonymous_users: false },
      disable_signup: false,
      mailer_autoconfirm: false,
      phone_autoconfirm: false,
      sms_provider: "",
      saml_enabled: false,
    });

  // ---------- Link mágico: pedir
  if (rota === "/otp" && metodo === "POST") {
    const b = await lerJson(req);
    const email = String(b.email ?? "").trim().toLowerCase();
    if (!email) return erroAuth(res, 400, "validation_failed", "Only an email address or phone number should be provided");
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return erroAuth(res, 400, "email_address_invalid", `Email address "${email}" is invalid`);
    let u = await usuarioPorEmail(email);
    let novo = false;
    if (!u) {
      if (b.create_user === false) return erroAuth(res, 422, "otp_disabled", "Signups not allowed for otp");
      await criarUsuario({ email, metadados: b.data ?? {} });
      u = await usuarioPorEmail(email);
      novo = true;
    } else if (!u.email_confirmed_at) novo = true;
    const ultimo = [...caixa].reverse().find((e) => e.para === email);
    if (ultimo && config.intervaloOtp > 0) {
      const passou = (Date.now() - new Date(ultimo.criado_em).getTime()) / 1000;
      if (passou < config.intervaloOtp)
        return erroAuth(res, 429, "over_email_send_rate_limit", `For security purposes, you can only request this after ${Math.ceil(config.intervaloOtp - passou)} seconds.`);
    }
    await gerarLink({ usuario: u, novo, redirectTo: url.searchParams.get("redirect_to"), desafio: b.code_challenge, metodoDesafio: b.code_challenge_method });
    return responderJson(res, 200, {}, { "X-Supabase-Api-Version": "2024-01-01" });
  }

  // ---------- Link mágico: conferir (POST do verifyOtp; GET do modelo padrão de e-mail)
  if (rota === "/verify" && metodo === "POST") {
    const b = await lerJson(req);
    const tipos = ["email", "magiclink", "signup", "invite", "recovery", "email_change"];
    if (!tipos.includes(b.type)) return erroAuth(res, 400, "validation_failed", "Verify requires a verification type");
    const r = await consumirToken({ tokenHash: b.token_hash, email: b.email, otp: b.token });
    if (!r || r.expirado) return erroAuth(res, 403, "otp_expired", "Email link is invalid or has expired");
    desafiosPkce.delete(r.hash);
    await confirmarEntrada(r.userId);
    return responderJson(res, 200, await novaSessao(r.userId, "otp"), { "X-Supabase-Api-Version": "2024-01-01" });
  }
  if (rota === "/verify" && metodo === "GET") {
    const retorno = destinoPermitido(url.searchParams.get("redirect_to"));
    const erro = (d) => {
      res.writeHead(303, { Location: `${retorno}#error=access_denied&error_code=otp_expired&error_description=${encodeURIComponent(d)}` });
      res.end();
    };
    const token = url.searchParams.get("token") ?? "";
    const pkce = desafiosPkce.get(token);
    const r = await consumirToken({ tokenHash: token });
    if (!r || r.expirado) return erro("Email link is invalid or has expired");
    await confirmarEntrada(r.userId);
    if (pkce) {
      desafiosPkce.delete(token);
      const codigo = randomUUID();
      codigosPkce.set(codigo, { userId: r.userId, ...pkce, em: Date.now() });
      res.writeHead(303, { Location: `${retorno}${retorno.includes("?") ? "&" : "?"}code=${codigo}` });
      return res.end();
    }
    const s = await novaSessao(r.userId, "otp");
    res.writeHead(303, {
      Location: `${retorno}#access_token=${s.access_token}&expires_at=${s.expires_at}&expires_in=${s.expires_in}&refresh_token=${s.refresh_token}&token_type=bearer&type=magiclink`,
    });
    return res.end();
  }

  // ---------- Tokens
  if (rota === "/token" && metodo === "POST") {
    const tipo = url.searchParams.get("grant_type");
    const b = await lerJson(req);
    if (tipo === "password") {
      const email = String(b.email ?? "").toLowerCase();
      const { rows } = await db.query(
        "select id, email_confirmed_at from auth.users where lower(email) = $1 and encrypted_password is not null and encrypted_password = public.crypt($2, encrypted_password)",
        [email, String(b.password ?? "")],
      );
      if (!rows[0]) return erroAuth(res, 400, "invalid_credentials", "Invalid login credentials");
      if (!rows[0].email_confirmed_at) return erroAuth(res, 400, "email_not_confirmed", "Email not confirmed");
      await db.query("update auth.users set last_sign_in_at = now() where id = $1", [rows[0].id]);
      return responderJson(res, 200, await novaSessao(rows[0].id, "password"));
    }
    if (tipo === "refresh_token") {
      const { rows } = await db.query("select id, user_id, session_id, revoked, updated_at from auth.refresh_tokens where token = $1", [String(b.refresh_token ?? "")]);
      const t = rows[0];
      if (!t) return erroAuth(res, 400, "refresh_token_not_found", "Invalid Refresh Token: Refresh Token Not Found");
      const { rows: sess } = await db.query("select 1 from auth.sessions where id = $1", [t.session_id]);
      if (!sess[0]) return erroAuth(res, 400, "session_not_found", "Invalid Refresh Token: Session not found");
      // Como o GoTrue: reuso dentro de 10 s (duas abas renovando juntas) é tolerado; depois disso é recusado.
      if (t.revoked && Date.now() - new Date(iso(t.updated_at)).getTime() > 10_000)
        return erroAuth(res, 400, "refresh_token_already_used", "Invalid Refresh Token: Already Used");
      await db.query("update auth.refresh_tokens set revoked = true, updated_at = now() where id = $1 and revoked = false", [t.id]);
      return responderJson(res, 200, await novaSessao(t.user_id, "token_refresh", t.session_id));
    }
    if (tipo === "pkce") {
      const c = codigosPkce.get(String(b.auth_code ?? ""));
      if (!c || Date.now() - c.em > 5 * 60_000) return erroAuth(res, 404, "flow_state_not_found", "invalid flow state, no valid flow state found");
      if (!desafioConfere(b.code_verifier, c.desafio, c.metodo)) return erroAuth(res, 403, "bad_code_verifier", "code challenge does not match previously saved code verifier");
      codigosPkce.delete(String(b.auth_code));
      return responderJson(res, 200, await novaSessao(c.userId, "otp"));
    }
    return erroAuth(res, 400, "unsupported_grant_type", "unsupported_grant_type");
  }

  // ---------- Usuário da sessão
  if (rota === "/user" && (metodo === "GET" || metodo === "PUT")) {
    const r = await usuarioDoToken(portador(req));
    if (r.erro) return erroAuth(res, ...r.erro);
    if (metodo === "PUT") {
      const b = await lerJson(req);
      if (b.data && typeof b.data === "object")
        await db.query("update auth.users set raw_user_meta_data = raw_user_meta_data || $2::jsonb, updated_at = now() where id = $1", [r.usuario.id, b.data]);
      if (typeof b.password === "string")
        await db.query("update auth.users set encrypted_password = public.crypt($2, public.gen_salt('bf')), updated_at = now() where id = $1", [r.usuario.id, b.password]);
      return responderJson(res, 200, await buscarUsuario(r.usuario.id));
    }
    return responderJson(res, 200, r.usuario, { "X-Supabase-Api-Version": "2024-01-01" });
  }

  // ---------- Segunda etapa (MFA por aplicativo): cadastrar, desafiar, conferir e remover, com as regras do GoTrue
  const mf = /^\/factors(?:\/([0-9a-f-]{36})(?:\/(challenge|verify))?)?$/i.exec(rota);
  if (mf) {
    const r = await usuarioDoToken(portador(req));
    if (r.erro) return erroAuth(res, ...r.erro);
    const [, fid, acao] = mf;
    const verificados = (r.usuario.factors ?? []).filter((f) => f.status === "verified");
    if (!fid && metodo === "POST") {
      const b = await lerJson(req);
      if (b.factor_type !== "totp") return erroAuth(res, 400, "validation_failed", "factor_type needs to be totp");
      if (verificados.length && r.claims.aal !== "aal2") return erroAuth(res, 403, "insufficient_aal", "AAL2 required to enroll a new factor");
      if ((r.usuario.factors ?? []).some((f) => (f.friendly_name ?? "") === (b.friendly_name ?? "") && f.friendly_name)) return erroAuth(res, 422, "mfa_factor_name_conflict", "A factor with the friendly name already exists");
      const secret = segredoTotp();
      const { rows } = await db.query("insert into auth.mfa_factors (user_id, friendly_name, factor_type, secret) values ($1, $2, 'totp', $3) returning id", [r.usuario.id, b.friendly_name ?? null, secret]);
      const uri = `otpauth://totp/${encodeURIComponent(b.issuer ?? "Aura")}:${encodeURIComponent(r.usuario.email)}?secret=${secret}&issuer=${encodeURIComponent(b.issuer ?? "Aura")}&algorithm=SHA1&digits=6&period=30`;
      const qr = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 21 21"><rect width="21" height="21" fill="white"/><path d="M1 1h6v6H1zM14 1h6v6h-6zM1 14h6v6H1zM9 9h3v3H9z" fill="black"/></svg>`;
      return responderJson(res, 200, { id: rows[0].id, type: "totp", friendly_name: b.friendly_name ?? "", totp: { qr_code: qr, secret, uri } });
    }
    const { rows: fs1 } = fid ? await db.query("select id, secret, status::text as status from auth.mfa_factors where id = $1 and user_id = $2", [fid, r.usuario.id]) : { rows: [] };
    if (!fs1[0]) return erroAuth(res, 404, "mfa_factor_not_found", "Factor not found");
    if (!acao && metodo === "DELETE") {
      if (fs1[0].status === "verified" && r.claims.aal !== "aal2") return erroAuth(res, 403, "insufficient_aal", "AAL2 required to unenroll verified factor");
      await db.query("delete from auth.mfa_factors where id = $1", [fid]);
      await db.query("update auth.sessions set aal = 'aal1' where user_id = $1", [r.usuario.id]);
      return responderJson(res, 200, { id: fid });
    }
    if (acao === "challenge" && metodo === "POST") {
      const id = randomUUID();
      desafiosMfa.set(id, { fator: fid, em: Date.now() });
      return responderJson(res, 200, { id, type: "totp", expires_at: Math.floor(Date.now() / 1000) + 300 });
    }
    if (acao === "verify" && metodo === "POST") {
      const b = await lerJson(req);
      const d = desafiosMfa.get(b.challenge_id);
      if (!d || d.fator !== fid || Date.now() - d.em > 300_000) return erroAuth(res, 422, "mfa_challenge_expired", "MFA challenge has expired, verify against another challenge or create a new challenge.");
      if (![-1, 0, 1].some((j) => codigoTotp(fs1[0].secret, Date.now() + j * 30_000) === String(b.code))) return erroAuth(res, 422, "mfa_verification_failed", "Invalid TOTP code entered");
      desafiosMfa.delete(b.challenge_id);
      await db.query("update auth.mfa_factors set status = 'verified', updated_at = now() where id = $1", [fid]);
      await db.query("delete from auth.sessions where user_id = $1 and aal = 'aal1' and id <> $2", [r.usuario.id, r.claims.session_id]); // as sessões sem a segunda etapa caem
      return responderJson(res, 200, await novaSessao(r.usuario.id, "totp", r.claims.session_id, "aal2"));
    }
  }

  if (rota === "/logout" && metodo === "POST") {
    const r = await usuarioDoToken(portador(req));
    if (r.erro) return erroAuth(res, ...r.erro);
    const escopo = url.searchParams.get("scope") ?? "global";
    if (escopo === "local") await db.query("delete from auth.sessions where id = $1", [r.claims.session_id]);
    else if (escopo === "others") await db.query("delete from auth.sessions where user_id = $1 and id <> $2", [r.usuario.id, r.claims.session_id]);
    else await db.query("delete from auth.sessions where user_id = $1", [r.usuario.id]);
    res.writeHead(204);
    return res.end();
  }

  // ---------- Admin (só com a chave de serviço)
  if (rota.startsWith("/admin/")) {
    if (!ehServico(req)) return erroAuth(res, 403, "not_admin", "User not allowed");
    if (rota === "/admin/users" && metodo === "POST") {
      const b = await lerJson(req);
      const email = String(b.email ?? "").trim().toLowerCase();
      if (!email) return erroAuth(res, 400, "validation_failed", "Unable to validate email address: invalid format");
      if (await usuarioPorEmail(email)) return erroAuth(res, 422, "email_exists", "A user with this email address has already been registered");
      const id = await criarUsuario({
        email,
        senha: typeof b.password === "string" ? b.password : null,
        confirmado: b.email_confirm === true,
        metadados: b.user_metadata ?? b.data ?? {},
        appMetadados: b.app_metadata ? { provider: "email", providers: ["email"], ...b.app_metadata } : null,
        telefone: b.phone ?? null,
      });
      return responderJson(res, 200, await buscarUsuario(id));
    }
    if (rota === "/admin/users" && metodo === "GET") {
      const pagina = Math.max(1, Number(url.searchParams.get("page")) || 1);
      const porPagina = Math.min(1000, Math.max(1, Number(url.searchParams.get("per_page")) || 50));
      const { rows: total } = await db.query("select count(*)::int n from auth.users");
      const { rows } = await db.query(`select id from auth.users order by created_at limit $1 offset $2`, [porPagina, (pagina - 1) * porPagina]);
      const usuarios = [];
      for (const r of rows) usuarios.push(await buscarUsuario(r.id));
      const ultima = Math.max(1, Math.ceil(total[0].n / porPagina));
      const links = [];
      if (pagina < ultima) links.push(`</admin/users?page=${pagina + 1}&per_page=${porPagina}>; rel="next"`);
      links.push(`</admin/users?page=${ultima}&per_page=${porPagina}>; rel="last"`);
      return responderJson(res, 200, { aud: "authenticated", users: usuarios }, { "x-total-count": String(total[0].n), link: links.join(", ") });
    }
    if (rota === "/admin/generate_link" && metodo === "POST") {
      const b = await lerJson(req);
      const email = String(b.email ?? "").trim().toLowerCase();
      let u = await usuarioPorEmail(email);
      let novo = false;
      if (!u) {
        if (b.type !== "signup" && b.type !== "magiclink") return erroAuth(res, 404, "user_not_found", "User with this email not found");
        await criarUsuario({ email, metadados: b.data ?? {} });
        u = await usuarioPorEmail(email);
        novo = true;
      }
      const g = await gerarLink({ usuario: u, novo, redirectTo: b.options?.redirectTo ?? b.redirect_to });
      return responderJson(res, 200, {
        ...(await buscarUsuario(u.id)),
        action_link: g.email.linkPadrao,
        email_otp: g.otp,
        hashed_token: g.tokenHash,
        redirect_to: g.retorno,
        verification_type: novo ? "signup" : "magiclink",
      });
    }
    const mfAdmin = /^\/admin\/users\/([0-9a-f-]{36})\/factors(?:\/([0-9a-f-]{36}))?$/i.exec(rota);
    if (mfAdmin) {
      if (metodo === "GET" && !mfAdmin[2]) return responderJson(res, 200, (await buscarUsuario(mfAdmin[1]))?.factors ?? []);
      if (metodo === "DELETE" && mfAdmin[2]) {
        await db.query("delete from auth.mfa_factors where id = $1 and user_id = $2", [mfAdmin[2], mfAdmin[1]]);
        await db.query("update auth.sessions set aal = 'aal1' where user_id = $1", [mfAdmin[1]]);
        return responderJson(res, 200, { id: mfAdmin[2] });
      }
    }
    const m = /^\/admin\/users\/([0-9a-f-]{36})$/i.exec(rota);
    if (m) {
      const id = m[1];
      const u = await buscarUsuario(id);
      if (!u) return erroAuth(res, 404, "user_not_found", "User not found");
      if (metodo === "GET") return responderJson(res, 200, u);
      if (metodo === "DELETE") {
        await db.query("delete from auth.users where id = $1", [id]); // cascata: perfis, chats, assinaturas...
        return responderJson(res, 200, u);
      }
      if (metodo === "PUT") {
        const b = await lerJson(req);
        if (b.email_confirm === true) await db.query("update auth.users set email_confirmed_at = coalesce(email_confirmed_at, now()) where id = $1", [id]);
        if (b.user_metadata) await db.query("update auth.users set raw_user_meta_data = raw_user_meta_data || $2::jsonb where id = $1", [id, b.user_metadata]);
        if (b.app_metadata) await db.query("update auth.users set raw_app_meta_data = raw_app_meta_data || $2::jsonb where id = $1", [id, b.app_metadata]);
        if (typeof b.password === "string") await db.query("update auth.users set encrypted_password = public.crypt($2, public.gen_salt('bf')) where id = $1", [id, b.password]);
        if (typeof b.email === "string") await db.query("update auth.users set email = lower($2) where id = $1", [id, b.email]);
        await db.query("update auth.users set updated_at = now() where id = $1", [id]);
        return responderJson(res, 200, await buscarUsuario(id));
      }
    }
    return erroAuth(res, 404, "not_found", "Not found");
  }

  return erroAuth(res, 404, "not_found", `rota do Auth não imitada pela simulação: ${metodo} ${rota}`);
}

// ---------------------------------------------------------------- /storage/v1

function erroStorage(res, status, error, message) {
  responderJson(res, status, { statusCode: String(status), error, message });
}

/** Caminho no disco, sem sair da pasta do bucket. */
function arquivoNoDisco(bucket, nome) {
  if (!/^[\w.-]+$/.test(bucket)) return null;
  const partes = nome.split("/");
  if (!nome || partes.some((p) => p === "" || p === "." || p === "..")) return null;
  return path.join(PASTA_STORAGE, bucket, ...partes);
}

async function bucketDe(id) {
  const { rows } = await db.query("select id, name, public, file_size_limit, allowed_mime_types from storage.buckets where id = $1", [id]);
  return rows[0] ?? null;
}

function tipoPermitido(bucket, tipo) {
  const lista = bucket.allowed_mime_types;
  if (!lista || !lista.length) return true;
  const t = String(tipo ?? "").split(";")[0].trim().toLowerCase();
  return lista.some((p) => {
    const q = p.toLowerCase();
    return q.endsWith("/*") ? t.startsWith(q.slice(0, -1)) : q === t;
  });
}

/** Lê o arquivo do corpo: binário direto ou multipart (o storage-js manda Blob/File como FormData). */
async function arquivoDoCorpo(req) {
  const tipoCorpo = String(req.headers["content-type"] ?? "application/octet-stream");
  const bruto = await lerCorpo(req, 1024 * 1024 * 1024);
  if (tipoCorpo.toLowerCase().startsWith("multipart/form-data")) {
    const fd = await new Request("http://local/", { method: "POST", headers: { "content-type": tipoCorpo }, body: bruto }).formData();
    for (const [, v] of fd.entries()) {
      if (typeof v !== "string") return { dados: Buffer.from(await v.arrayBuffer()), tipo: v.type || "application/octet-stream", cache: fd.get("cacheControl") };
    }
    return { dados: Buffer.alloc(0), tipo: "application/octet-stream" };
  }
  return { dados: bruto, tipo: tipoCorpo.split(";")[0].trim() || "application/octet-stream", cache: null };
}

/** Grava o objeto (disco + storage.objects), com as conferências de tipo e tamanho do bucket. */
async function gravarObjeto(res, bucketId, nome, req, { upsert, dono = null }) {
  const bucket = await bucketDe(bucketId);
  const destino = arquivoNoDisco(bucketId, nome);
  if (!bucket || !destino) req.resume();
  if (!bucket) return erroStorage(res, 404, "Bucket not found", "Bucket not found");
  if (!destino) return erroStorage(res, 400, "InvalidKey", `Invalid key: ${nome}`);
  const declarado = Number(req.headers["content-length"] ?? 0);
  if (bucket.file_size_limit && declarado > bucket.file_size_limit * 1.1 + 64 * 1024) {
    req.resume();
    return erroStorage(res, 413, "Payload too large", "The object exceeded the maximum allowed size");
  }
  const { dados, tipo, cache } = await arquivoDoCorpo(req);
  if (!tipoPermitido(bucket, tipo)) return erroStorage(res, 415, "invalid_mime_type", `mime type ${tipo} is not supported`);
  if (bucket.file_size_limit && dados.length > bucket.file_size_limit) return erroStorage(res, 413, "Payload too large", "The object exceeded the maximum allowed size");
  const { rows: existe } = await db.query("select id from storage.objects where bucket_id = $1 and name = $2", [bucketId, nome]);
  if (existe[0] && !upsert) return erroStorage(res, 409, "Duplicate", "The resource already exists");
  fs.mkdirSync(path.dirname(destino), { recursive: true });
  fs.writeFileSync(destino, dados);
  const metadata = {
    eTag: `"${createHash("md5").update(dados).digest("hex")}"`,
    size: dados.length,
    mimetype: tipo,
    cacheControl: `max-age=${String(cache ?? req.headers["cache-control"] ?? "3600").replace(/^max-age=/, "")}`,
    lastModified: new Date().toUTCString(),
    contentLength: dados.length,
    httpStatusCode: 200,
  };
  const { rows } = await db.query(
    `insert into storage.objects (bucket_id, name, owner, owner_id, metadata) values ($1, $2, $3::uuid, $4::text, $5::jsonb)
     on conflict (bucket_id, name) do update set metadata = excluded.metadata, updated_at = now(), last_accessed_at = now()
     returning id`,
    [bucketId, nome, dono, dono, metadata],
  );
  return responderJson(res, 200, { Id: rows[0].id, Key: `${bucketId}/${nome}` });
}

/** Entrega o arquivo, com suporte a Range (o Mediabunny e o <video> leem por pedaços). */
async function servirObjeto(req, res, bucketId, nome) {
  const { rows } = await db.query("select metadata from storage.objects where bucket_id = $1 and name = $2", [bucketId, nome]);
  const arq = arquivoNoDisco(bucketId, nome);
  if (!rows[0] || !arq || !fs.existsSync(arq)) return erroStorage(res, 404, "not_found", "Object not found");
  const meta = rows[0].metadata ?? {};
  const tam = fs.statSync(arq).size;
  const base = {
    "Content-Type": meta.mimetype ?? "application/octet-stream",
    "Accept-Ranges": "bytes",
    ETag: meta.eTag ?? "",
    "Cache-Control": meta.cacheControl ?? "no-cache",
    "Last-Modified": meta.lastModified ?? new Date().toUTCString(),
  };
  const faixa = /^bytes=(\d*)-(\d*)$/.exec(String(req.headers.range ?? "").trim());
  if (faixa && (faixa[1] !== "" || faixa[2] !== "")) {
    let ini = faixa[1] === "" ? Math.max(0, tam - Number(faixa[2])) : Number(faixa[1]);
    let fim = faixa[1] === "" || faixa[2] === "" ? tam - 1 : Math.min(Number(faixa[2]), tam - 1);
    if (ini >= tam || ini > fim) {
      res.writeHead(416, { "Content-Range": `bytes */${tam}` });
      return res.end();
    }
    res.writeHead(206, { ...base, "Content-Range": `bytes ${ini}-${fim}/${tam}`, "Content-Length": fim - ini + 1 });
    if (req.method === "HEAD") return res.end();
    return fs.createReadStream(arq, { start: ini, end: fim }).pipe(res);
  }
  res.writeHead(200, { ...base, "Content-Length": tam });
  if (req.method === "HEAD") return res.end();
  fs.createReadStream(arq).pipe(res);
}

/** list do Storage: arquivos do nível pedido e pastas (pastas vêm sem id, como no Supabase). */
async function listar(bucketId, corpo) {
  let prefixo = String(corpo.prefix ?? "");
  if (prefixo.length > 0 && !prefixo.endsWith("/")) prefixo += "/";
  const busca = String(corpo.search ?? "");
  const limite = Math.max(1, Math.min(1000, Number(corpo.limit) || 100));
  const desloc = Math.max(0, Number(corpo.offset) || 0);
  const coluna = ["name", "created_at", "updated_at", "last_accessed_at"].includes(corpo.sortBy?.column) ? corpo.sortBy.column : "name";
  const ordem = String(corpo.sortBy?.order ?? "asc").toLowerCase() === "desc" ? -1 : 1;
  const { rows } = await db.query(
    "select id, name, created_at, updated_at, last_accessed_at, metadata from storage.objects where bucket_id = $1 and name ilike $2",
    [bucketId, `${prefixo.replace(/([%_\\])/g, "\\$1")}${busca.replace(/([%_\\])/g, "\\$1")}%`],
  );
  const pastas = new Map();
  const arquivos = [];
  for (const r of rows) {
    const resto = r.name.slice(prefixo.length);
    const barra = resto.indexOf("/");
    if (barra >= 0) {
      const nome = resto.slice(0, barra);
      if (!pastas.has(nome)) pastas.set(nome, { name: nome, id: null, updated_at: null, created_at: null, last_accessed_at: null, metadata: null });
    } else {
      arquivos.push({ name: resto, id: r.id, updated_at: iso(r.updated_at), created_at: iso(r.created_at), last_accessed_at: iso(r.last_accessed_at), metadata: r.metadata });
    }
  }
  const tudo = [...pastas.values(), ...arquivos];
  tudo.sort((a, b) => {
    const va = a[coluna] ?? "";
    const vb = b[coluna] ?? "";
    return (va < vb ? -1 : va > vb ? 1 : 0) * ordem;
  });
  return tudo.slice(desloc, desloc + limite);
}

function tokenAssinado(carga, segundos) {
  const agora = Math.floor(Date.now() / 1000);
  return assinarJwt({ ...carga, iat: agora, exp: agora + Math.max(1, Math.floor(segundos)) });
}

const decodificar = (s) => s.split("/").map((p) => decodeURIComponent(p)).join("/");

async function tratarStorage(req, res, url) {
  const rota = url.pathname.slice("/storage/v1".length);
  const metodo = req.method;
  const servico = ehServico(req);

  // ---------- Links assinados (não precisam da chave de serviço: o token é a autorização)
  let m = /^\/object\/sign\/([^/]+)\/(.+)$/.exec(rota);
  if (m && (metodo === "GET" || metodo === "HEAD")) {
    const [bucketId, nome] = [m[1], decodificar(m[2])];
    const c = lerJwt(url.searchParams.get("token") ?? "");
    if (!c) return erroStorage(res, 400, "InvalidJWT", "jwt expired or invalid");
    if (c.url !== `${bucketId}/${nome}`) return erroStorage(res, 400, "InvalidSignature", "The url does not match the token");
    return servirObjeto(req, res, bucketId, nome);
  }
  m = /^\/object\/upload\/sign\/([^/]+)\/(.+)$/.exec(rota);
  if (m && metodo === "PUT") {
    const [bucketId, nome] = [m[1], decodificar(m[2])];
    const c = lerJwt(url.searchParams.get("token") ?? "");
    if (!c) return erroStorage(res, 400, "InvalidJWT", "jwt expired or invalid");
    if (c.url !== `${bucketId}/${nome}`) return erroStorage(res, 400, "InvalidSignature", "The url does not match the token");
    return gravarObjeto(res, bucketId, nome, req, { upsert: !!c.upsert, dono: c.owner ?? null });
  }

  // ---------- Daqui em diante: só a chave de serviço (o bucket "studio" é privado e não tem política para contas)
  if (!servico) {
    req.resume();
    if (metodo === "POST" || metodo === "PUT") return erroStorage(res, 403, "Unauthorized", "new row violates row-level security policy");
    return erroStorage(res, 404, "not_found", "Object not found");
  }

  if (rota === "/bucket" && metodo === "GET") {
    const { rows } = await db.query("select * from storage.buckets order by id");
    return responderJson(res, 200, rows.map((b) => ({ ...b, created_at: iso(b.created_at), updated_at: iso(b.updated_at) })));
  }
  m = /^\/bucket\/([^/]+)$/.exec(rota);
  if (m && metodo === "GET") {
    const { rows } = await db.query("select * from storage.buckets where id = $1", [m[1]]);
    if (!rows[0]) return erroStorage(res, 404, "Bucket not found", "Bucket not found");
    return responderJson(res, 200, { ...rows[0], created_at: iso(rows[0].created_at), updated_at: iso(rows[0].updated_at) });
  }

  m = /^\/object\/upload\/sign\/([^/]+)\/(.+)$/.exec(rota);
  if (m && metodo === "POST") {
    const [bucketId, nome] = [m[1], decodificar(m[2])];
    req.resume();
    if (!(await bucketDe(bucketId))) return erroStorage(res, 404, "Bucket not found", "Bucket not found");
    const upsert = String(req.headers["x-upsert"] ?? "") === "true";
    if (!upsert) {
      const { rows } = await db.query("select 1 from storage.objects where bucket_id = $1 and name = $2", [bucketId, nome]);
      if (rows[0]) return erroStorage(res, 409, "Duplicate", "The resource already exists");
    }
    const token = tokenAssinado({ owner: null, url: `${bucketId}/${nome}`, upsert }, 2 * 3600);
    return responderJson(res, 200, { url: `/object/upload/sign/${bucketId}/${encodeURI(nome)}?token=${token}`, token });
  }

  m = /^\/object\/sign\/([^/]+)$/.exec(rota);
  if (m && metodo === "POST") {
    const bucketId = m[1];
    const b = await lerJson(req);
    const caminhos = Array.isArray(b.paths) ? b.paths.map(String) : [];
    const { rows } = await db.query("select name from storage.objects where bucket_id = $1 and name = any($2::text[])", [bucketId, caminhos]);
    const existem = new Set(rows.map((r) => r.name));
    return responderJson(
      res,
      200,
      caminhos.map((p) =>
        existem.has(p)
          ? { error: null, path: p, signedURL: `/object/sign/${bucketId}/${encodeURI(p)}?token=${tokenAssinado({ url: `${bucketId}/${p}` }, Number(b.expiresIn) || 60)}` }
          : { error: "Either the object does not exist or you do not have access to it", path: p, signedURL: null },
      ),
    );
  }
  m = /^\/object\/sign\/([^/]+)\/(.+)$/.exec(rota);
  if (m && metodo === "POST") {
    const [bucketId, nome] = [m[1], decodificar(m[2])];
    const b = await lerJson(req);
    const { rows } = await db.query("select 1 from storage.objects where bucket_id = $1 and name = $2", [bucketId, nome]);
    if (!rows[0]) return erroStorage(res, 404, "not_found", "Object not found");
    const token = tokenAssinado({ url: `${bucketId}/${nome}` }, Number(b.expiresIn) || 60);
    return responderJson(res, 200, { signedURL: `/object/sign/${bucketId}/${encodeURI(nome)}?token=${token}` });
  }

  m = /^\/object\/list\/([^/]+)$/.exec(rota);
  if (m && metodo === "POST") {
    if (!(await bucketDe(m[1]))) return erroStorage(res, 404, "Bucket not found", "Bucket not found");
    return responderJson(res, 200, await listar(m[1], await lerJson(req)));
  }

  m = /^\/object\/([^/]+)$/.exec(rota);
  if (m && metodo === "DELETE") {
    const bucketId = m[1];
    const b = await lerJson(req);
    const nomes = Array.isArray(b.prefixes) ? b.prefixes.map(String) : [];
    const { rows } = await db.query(
      "delete from storage.objects where bucket_id = $1 and name = any($2::text[]) returning id, bucket_id, name, owner, created_at, updated_at, last_accessed_at, metadata",
      [bucketId, nomes],
    );
    for (const r of rows) {
      const arq = arquivoNoDisco(bucketId, r.name);
      if (arq) fs.rmSync(arq, { force: true });
    }
    return responderJson(res, 200, rows.map((r) => ({ ...r, created_at: iso(r.created_at), updated_at: iso(r.updated_at), last_accessed_at: iso(r.last_accessed_at) })));
  }

  m = /^\/object\/(?:authenticated\/)?([^/]+)\/(.+)$/.exec(rota);
  if (m) {
    const [bucketId, nome] = [m[1], decodificar(m[2])];
    if (metodo === "GET" || metodo === "HEAD") return servirObjeto(req, res, bucketId, nome);
    if (metodo === "POST") return gravarObjeto(res, bucketId, nome, req, { upsert: String(req.headers["x-upsert"] ?? "") === "true" });
    if (metodo === "PUT") return gravarObjeto(res, bucketId, nome, req, { upsert: true });
  }

  req.resume();
  return erroStorage(res, 404, "not_found", `rota do Storage não imitada pela simulação: ${metodo} ${rota}`);
}

// ---------------------------------------------------------------- /_controle

async function tratarControle(req, res, url) {
  const rota = url.pathname.slice("/_controle".length);
  if (rota === "/saude") return responderJson(res, 200, { ok: true, servico: "supabase-falso", config });
  if (rota === "/emails" && req.method === "GET") {
    const para = url.searchParams.get("para")?.toLowerCase();
    return responderJson(res, 200, caixa.filter((e) => !para || e.para === para).slice().reverse());
  }
  if (rota === "/emails/ultimo" && req.method === "GET") {
    const para = url.searchParams.get("para")?.toLowerCase();
    const e = [...caixa].reverse().find((x) => !para || x.para === para);
    return e ? responderJson(res, 200, e) : responderJson(res, 404, { erro: "nenhum e-mail" });
  }
  if (rota === "/emails" && req.method === "DELETE") {
    caixa.length = 0;
    return responderJson(res, 200, { ok: true });
  }
  if (rota === "/auth/config" && (req.method === "POST" || req.method === "GET")) {
    if (req.method === "POST") {
      const b = await lerJson(req);
      for (const k of ["validadeJwt", "validadeOtp", "intervaloOtp"]) if (Number.isFinite(Number(b[k])) && b[k] !== undefined) config[k] = Number(b[k]);
      if (typeof b.siteUrl === "string") config.siteUrl = b.siteUrl;
      if (Array.isArray(b.retornosPermitidos)) config.retornosPermitidos = b.retornosPermitidos.map(String);
    }
    return responderJson(res, 200, config);
  }
  if (rota === "/chaves") return responderJson(res, 200, { anon: CHAVE_ANON, service_role: CHAVE_SERVICO });
  return responderJson(res, 404, { erro: "rota de controle desconhecida" });
}

// ---------------------------------------------------------------- servidor

const servidor = http.createServer(async (req, res) => {
  const url = new URL(req.url ?? "/", URL_SUPABASE);
  cors(req, res);
  if (req.method === "OPTIONS") {
    res.writeHead(204);
    return res.end();
  }
  try {
    if (url.pathname.startsWith("/_controle")) return await tratarControle(req, res, url);
    const ehLinkAssinado = /^\/storage\/v1\/object\/(upload\/)?sign\/[^/]+\/.+/.test(url.pathname) && (req.method === "GET" || req.method === "HEAD" || req.method === "PUT");
    const ehVerifyGet = url.pathname === "/auth/v1/verify" && req.method === "GET";
    if (!ehLinkAssinado && !ehVerifyGet && !apikeyValida(req, url)) {
      req.resume();
      return responderJson(res, 401, { message: "No API key found in request", hint: "No `apikey` request header or url param was found." });
    }
    if (url.pathname.startsWith("/rest/v1")) return repassarRest(req, res, url);
    if (url.pathname.startsWith("/auth/v1")) return await tratarAuth(req, res, url);
    if (url.pathname.startsWith("/storage/v1")) return await tratarStorage(req, res, url);
    req.resume();
    return responderJson(res, 404, { message: "rota não imitada pela simulação" });
  } catch (err) {
    registrar(SERVICO, "erro", req.method, url.pathname, err?.stack ?? err);
    if (!res.headersSent) responderJson(res, err?.status ?? 500, { code: 500, error_code: "unexpected_failure", msg: String(err?.message ?? err), message: String(err?.message ?? err) });
    else res.destroy();
  }
});

servidor.listen(PORTAS.supabase, HOST, () => registrar(SERVICO, `Supabase falso em ${URL_SUPABASE} (REST → ${URL_POSTGREST})`));
const fechar = () => {
  servidor.close();
  db.fechar();
  process.exit(0);
};
process.on("SIGINT", fechar);
process.on("SIGTERM", fechar);
