/**
 * Banco da simulação sem instalar nada: um Postgres embutido (PGlite, em WebAssembly) no lugar do cluster e um
 * PostgREST mínimo no lugar do binário oficial. Serve para Linux/Mac ou para quem não tem o Postgres na máquina.
 *
 *   AURA_SIM_PGLITE=/caminho/node_modules/@electric-sql/pglite node simulacao/sem-postgres.mjs
 *
 * Abre as duas portas que o resto da simulação espera: 55433 (protocolo do Postgres, para o pg.mjs) e 54322 (REST).
 * O banco fica só na memória e nasce limpo (esqueleto do Supabase + supabase/schema.sql) a cada vez.
 * Limite honesto: o PGlite tem UMA conexão. Os pedidos entram em fila, então disputas de trava entre conexões
 * ("skip locked", duas transações abertas ao mesmo tempo) não são exercitadas aqui, só a ordem e as regras.
 */
import fs from "node:fs";
import http from "node:http";
import net from "node:net";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { HOST, PASTA_SIM, PORTAS, RAIZ_APP, lerCorpo, lerJwt, registrar } from "./comum.mjs";

const PASTA_PGLITE = process.env.AURA_SIM_PGLITE;
if (!PASTA_PGLITE) throw new Error("defina AURA_SIM_PGLITE com a pasta do pacote @electric-sql/pglite");
const importar = (f) => import(pathToFileURL(path.join(PASTA_PGLITE, f)).href);
const { PGlite } = await importar("dist/index.js");
const { pgcrypto } = await importar("dist/contrib/pgcrypto.js");

const db = new PGlite({ extensions: { pgcrypto } });
await db.waitReady;
for (const f of [path.join(PASTA_SIM, "supabase-esqueleto.sql"), path.join(RAIZ_APP, "supabase", "schema.sql")]) await db.exec(fs.readFileSync(f, "utf8"));
registrar("banco", "PGlite pronto com o schema da Aura");

/** Uma coisa de cada vez no banco. */
let fila = Promise.resolve();
const naVez = (fn) => {
  const r = fila.then(fn);
  fila = r.catch(() => undefined);
  return r;
};

// ---------------------------------------------------------------- protocolo do Postgres (o que o pg.mjs fala)

const PRONTO = Buffer.from([0x5a, 0, 0, 0, 5, 0x49]); // ReadyForQuery, fora de transação
net
  .createServer((s) => {
    let buf = Buffer.alloc(0);
    let comecou = false;
    let lote = [];
    s.on("error", () => undefined);
    s.on("data", (d) => {
      buf = Buffer.concat([buf, d]);
      for (;;) {
        if (!comecou) {
          if (buf.length < 4 || buf.length < buf.readInt32BE(0)) return;
          buf = buf.subarray(buf.readInt32BE(0));
          comecou = true;
          s.write(Buffer.concat([Buffer.from([0x52, 0, 0, 0, 8, 0, 0, 0, 0]), PRONTO]));
          continue;
        }
        if (buf.length < 5) return;
        const tam = 1 + buf.readInt32BE(1);
        if (buf.length < tam) return;
        const msg = buf.subarray(0, tam);
        buf = buf.subarray(tam);
        lote.push(Buffer.from(msg));
        if (msg[0] !== 0x53) continue; // junta até o Sync
        const pedido = Buffer.concat(lote);
        lote = [];
        void naVez(() => db.execProtocolRaw(new Uint8Array(pedido), { syncToFs: false })).then(
          (r) => s.write(Buffer.from(r)),
          () => s.destroy(),
        );
      }
    });
  })
  .listen(PORTAS.postgres, HOST, () => registrar("banco", `porta ${PORTAS.postgres}`));

// ---------------------------------------------------------------- PostgREST mínimo (o que o supabase-js da Aura usa)

const nome = (n) => {
  if (!/^[a-z_][a-z0-9_]*$/i.test(n)) throw Object.assign(new Error(`nome inválido: ${n}`), { code: "PGRST100", http: 400 });
  return `"${n}"`;
};
const colunas = (sel) => {
  const s = (sel ?? "*").replace(/\s/g, "");
  if (/[()]/.test(s)) throw Object.assign(new Error(`select com tabela embutida não é imitado: ${s}`), { code: "PGRST100", http: 400 });
  return s === "*" ? "*" : s.split(",").map((c) => {
    const [a, b] = c.split(":");
    return b ? `${nome(b)} as ${nome(a)}` : nome(a);
  }).join(",");
};
/** Valores de in.(a,"b,c"). */
const listaIn = (v) => [...v.slice(1, -1).matchAll(/"((?:[^"\\]|\\.)*)"|([^,]+)/g)].map((m) => (m[1] !== undefined ? m[1].replace(/\\(.)/g, "$1") : m[2]));
const OPS = { eq: "=", neq: "<>", gt: ">", gte: ">=", lt: "<", lte: "<=", like: "like", ilike: "ilike" };

function condicao(col, expr, ps) {
  let nao = false;
  let e = expr;
  if (e.startsWith("not.")) {
    nao = true;
    e = e.slice(4);
  }
  const i = e.indexOf(".");
  const op = e.slice(0, i);
  const v = e.slice(i + 1);
  const c = nome(col);
  let sql;
  if (op === "is") sql = `${c} is ${{ null: "null", true: "true", false: "false" }[v]}`;
  else if (op === "in") {
    const itens = listaIn(v);
    sql = itens.length ? `${c}::text in (${itens.map((x) => `$${ps.push(x)}`).join(",")})` : "false";
  } else if (OPS[op]) sql = op.endsWith("like") ? `${c} ${OPS[op]} $${ps.push(v.replace(/\*/g, "%"))}` : `${c} ${OPS[op]} $${ps.push(v)}`;
  else throw Object.assign(new Error(`operador não imitado: ${op}`), { code: "PGRST100", http: 400 });
  return nao ? `not (${sql})` : sql;
}
/** or=(a.eq.1,and(b.is.null,c.gt.2)) */
function grupo(texto, junta, ps) {
  const partes = [];
  let nivel = 0;
  let aspas = false;
  let ini = 0;
  const t = texto.slice(1, -1);
  for (let i = 0; i <= t.length; i++) {
    const ch = t[i];
    if (ch === '"') aspas = !aspas;
    else if (!aspas && ch === "(") nivel++;
    else if (!aspas && ch === ")") nivel--;
    if (i === t.length || (ch === "," && !nivel && !aspas)) {
      partes.push(t.slice(ini, i));
      ini = i + 1;
    }
  }
  return `(${partes.map((x) => {
    const m = /^(and|or)(\(.*\))$/.exec(x);
    if (m) return grupo(m[2], m[1], ps);
    const i = x.indexOf(".");
    return condicao(x.slice(0, i), x.slice(i + 1), ps);
  }).join(` ${junta} `)})`;
}
const RESERVADOS = new Set(["select", "order", "limit", "offset", "on_conflict", "columns"]);
function onde(q, ps) {
  const cs = [];
  for (const [k, v] of q) {
    if (RESERVADOS.has(k)) continue;
    cs.push(k === "or" || k === "and" ? grupo(v, k, ps) : condicao(k, v, ps));
  }
  return cs.length ? ` where ${cs.join(" and ")}` : "";
}
const HTTP_DO_ERRO = { 23505: 409, 23503: 409, 42501: 403, "42P01": 404, 42883: 404, PGRST116: 406 };

async function responder(req, res) {
  const url = new URL(req.url, "http://local");
  const q = url.searchParams;
  const token = (req.headers.authorization ?? "").replace(/^bearer /i, "");
  const claims = lerJwt(token);
  if (!claims) return [401, { code: "PGRST301", message: "JWT inválido ou vencido" }];
  const papel = ["anon", "authenticated", "service_role"].includes(claims.role) ? claims.role : "anon";
  const bruto = (await lerCorpo(req)).toString("utf8");
  const corpo = bruto ? JSON.parse(bruto) : undefined;
  const prefer = String(req.headers.prefer ?? "");
  const querCorpo = prefer.includes("return=representation") || req.method === "GET" || req.method === "HEAD";
  const contar = prefer.includes("count=exact");
  const unico = String(req.headers.accept ?? "").includes("vnd.pgrst.object");
  const alvo = url.pathname.slice(1);

  const ps = [];
  let sql;
  let sqlConta = null;
  let psConta = [];
  let escalar = false;
  if (alvo.startsWith("rpc/")) {
    const f = alvo.slice(4);
    const args = req.method === "GET" ? Object.fromEntries(q) : (corpo ?? {});
    // Os tipos vêm do catálogo: jsonb como texto, text[] como array.
    sql = { funcao: f, args };
  } else {
    const tabela = `public.${nome(alvo)}`;
    const sel = colunas(q.get("select"));
    const volta = querCorpo ? ` returning ${sel}` : "";
    if (req.method === "GET" || req.method === "HEAD") {
      const w = onde(q, ps);
      const ordem = (q.get("order") ?? "").split(",").filter(Boolean).map((o) => {
        const [c, ...m] = o.split(".");
        return `${nome(c)}${m.includes("desc") ? " desc" : ""}${m.includes("nullslast") ? " nulls last" : m.includes("nullsfirst") ? " nulls first" : ""}`;
      });
      if (contar) {
        psConta = [...ps];
        sqlConta = `select count(*)::int n from ${tabela}${w}`;
      }
      sql = `select ${sel} from ${tabela}${w}${ordem.length ? ` order by ${ordem.join(",")}` : ""}${q.get("limit") ? ` limit ${Number(q.get("limit"))}` : ""}${q.get("offset") ? ` offset ${Number(q.get("offset"))}` : ""}`;
    } else if (req.method === "POST") {
      const linhas = Array.isArray(corpo) ? corpo : [corpo];
      const cols = [...new Set(linhas.flatMap((l) => Object.keys(l)))];
      const j = `$${ps.push(JSON.stringify(linhas))}`;
      const lista = cols.map(nome).join(",");
      let conflito = "";
      if (prefer.includes("resolution=")) {
        const chave = q.get("on_conflict")?.split(",").map(nome).join(",");
        if (prefer.includes("ignore-duplicates")) conflito = ` on conflict${chave ? ` (${chave})` : ""} do nothing`;
        else conflito = ` on conflict (${chave ?? nome("id")}) do update set ${cols.map((c) => `${nome(c)} = excluded.${nome(c)}`).join(",")}`;
      }
      sql = `insert into ${tabela} (${lista}) select ${lista} from jsonb_populate_recordset(null::${tabela}, ${j}::text::jsonb)${conflito}${volta}`;
    } else if (req.method === "PATCH") {
      const cols = Object.keys(corpo);
      const j = `$${ps.push(JSON.stringify(corpo))}`;
      const w = onde(q, ps);
      sql = `update ${tabela} set ${cols.map((c) => `${nome(c)} = (jsonb_populate_record(null::${tabela}, ${j}::text::jsonb)).${nome(c)}`).join(",")}${w}${volta}`;
    } else if (req.method === "DELETE") sql = `delete from ${tabela}${onde(q, ps)}${volta}`;
    else return [405, { message: "método não imitado" }];
  }

  return naVez(() =>
    db.transaction(async (tx) => {
      if (typeof sql === "object") {
        const { rows } = await tx.query(
          `select p.proargnames nomes, (select array_agg(format_type(t, null) order by o) from unnest(p.proargtypes) with ordinality x(t, o)) tipos, p.proretset conjunto, format_type(p.prorettype, null) retorno
             from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' and p.proname = $1`,
          [sql.funcao],
        );
        if (!rows[0]) throw Object.assign(new Error(`função ${sql.funcao} não existe`), { code: "PGRST202", http: 404 });
        const { nomes, tipos, conjunto, retorno } = rows[0];
        const args = Object.entries(sql.args).map(([k, v]) => {
          const tipo = tipos[nomes.indexOf(k)];
          if (!tipo) throw Object.assign(new Error(`parâmetro ${k} não existe em ${sql.funcao}`), { code: "PGRST202", http: 404 });
          if (tipo === "jsonb") return `${nome(k)} => $${ps.push(JSON.stringify(v))}::text::jsonb`;
          if (tipo.endsWith("[]")) return `${nome(k)} => (select coalesce(array_agg(x), '{}') from jsonb_array_elements_text($${ps.push(JSON.stringify(v))}::text::jsonb) x)::${tipo}`;
          return `${nome(k)} => $${ps.push(v === null ? null : String(v))}::text::${tipo}`;
        });
        escalar = !conjunto && retorno !== "record";
        sql = escalar ? `select public.${nome(sql.funcao)}(${args.join(",")}) as r` : `select * from public.${nome(sql.funcao)}(${args.join(",")})`;
      }
      await tx.exec(`set local role ${papel}`);
      await tx.query("select set_config('request.jwt.claims', $1, true)", [JSON.stringify(claims)]);
      const total = sqlConta ? (await tx.query(sqlConta, psConta)).rows[0].n : null;
      // row_to_json: datas e números saem como no PostgREST (ISO com microssegundos).
      const eLeitura = sql.startsWith("select") && !escalar;
      const r = eLeitura ? await tx.query(`select coalesce(json_agg(t), '[]')::text j from (${sql}) t`, ps)
        : escalar ? await tx.query(sql, ps)
        : querCorpo ? await tx.query(`with t as (${sql}) select coalesce(json_agg(t), '[]')::text j from t`, ps)
        : await tx.query(sql, ps);
      if (escalar) return [200, r.rows[0].r ?? null];
      if (!querCorpo && !eLeitura) return [req.method === "POST" ? 201 : 204, undefined];
      const linhas = JSON.parse(r.rows[0].j);
      const cab = { "Content-Range": `${linhas.length ? `0-${linhas.length - 1}` : "*"}/${total ?? "*"}` };
      if (unico) {
        if (linhas.length !== 1) throw Object.assign(new Error("JSON object requested, multiple (or no) rows returned"), { code: "PGRST116", http: 406, details: `The result contains ${linhas.length} rows` });
        return [200, linhas[0], cab];
      }
      return [req.method === "POST" ? 201 : 200, linhas, cab];
    }),
  );
}

http
  .createServer(async (req, res) => {
    let status, corpo, cab;
    try {
      [status, corpo, cab] = await responder(req, res);
    } catch (e) {
      status = e.http ?? HTTP_DO_ERRO[e.code] ?? 400;
      corpo = { code: e.code ?? null, message: e.message, details: e.details ?? e.detail ?? null, hint: e.hint ?? null };
      if (!e.code) registrar("rest", "erro", req.method, req.url, e.stack);
    }
    res.writeHead(status, { "Content-Type": "application/json; charset=utf-8", ...(cab ?? {}) });
    res.end(corpo === undefined || req.method === "HEAD" ? "" : JSON.stringify(corpo));
  })
  .listen(PORTAS.postgrest, HOST, () => registrar("rest", `PostgREST mínimo na porta ${PORTAS.postgrest}`));
