/**
 * Área "admin": API administrativa (app/api/admin/v1), que a admin da Koda chama com chave no cabeçalho.
 * Chave por hash com rotação (atual e anterior valem juntas), chave errada repetida do mesmo IP para em 429,
 * limite por chave contado no banco (admin_auditoria) e nada disso aberto ao navegador pelo PostgREST.
 */
import { area, conferir, sim, novaConta, pedir, json } from "./base.mjs";
import { SEGREDOS, URL_APP } from "../comum.mjs";

const t = area("admin");
const negado = (r) => r.status === 401 || r.status === 403 || r.status === 404;

/** Chama /api/admin/v1<caminho> como a admin da Koda: Bearer, operador, chave de idempotência (nas ações) e IP. */
async function adminApi(caminho, { chave = SEGREDOS.adminChave, metodo = "GET", json: corpo, operador = "Teste <simulacao>", idem, ip = sim.novoIp() } = {}) {
  const cabecalhos = { "x-forwarded-for": ip };
  if (chave) cabecalhos.Authorization = `Bearer ${chave}`;
  if (operador) cabecalhos["X-Koda-Operador"] = operador;
  if (idem) cabecalhos["Idempotency-Key"] = idem;
  if (corpo !== undefined) cabecalhos["Content-Type"] = "application/json";
  return fetch(`${URL_APP}/api/admin/v1${caminho}`, {
    method: metodo,
    headers: cabecalhos,
    body: corpo !== undefined ? JSON.stringify(corpo) : undefined,
    redirect: "manual",
  });
}

/** Esvazia a auditoria (só no banco da simulação), para o cenário contar só as próprias linhas. */
async function limparAuditoria() {
  await sim.sql("delete from admin_auditoria");
}

// ------------------------------------------------------------------------------------------------
t.cenario("chave: sem chave, errada, atual e anterior", async () => {
  await limparAuditoria();
  const sem = await adminApi("/saude", { chave: null });
  conferir(sem.status === 401 && (await json(sem))?.erro?.codigo === "nao_autorizado", `sem chave → ${sem.status}`);
  conferir(sem.headers.get("cache-control") === "no-store", "resposta com Cache-Control: no-store");
  const errada = await adminApi("/saude", { chave: "aak_" + "0".repeat(48) });
  conferir(errada.status === 401, `chave fora da lista → ${errada.status}`);
  const atual = await json(await adminApi("/saude"));
  conferir(atual?.dados?.ok === true && atual.dados.contrato === 1 && atual.dados.chave === "atual", "chave atual → saúde ok");
  const anterior = await json(await adminApi("/saude", { chave: SEGREDOS.adminChaveAnterior }));
  conferir(anterior?.dados?.chave === "anterior", "na rotação, a chave anterior ainda vale");
  const linhas = await sim.sql("select chave_id, tipo, rota, status from admin_auditoria order by id");
  conferir(
    linhas.length === 2 && linhas[0].chave_id === "atual" && linhas[1].chave_id === "anterior" && linhas.every((l) => l.tipo === "leitura" && Number(l.status) === 200),
    "auditoria: uma linha por chamada aceita, com a chave usada; chamada recusada não entra",
  );
});

t.cenario("chave errada repetida do mesmo IP para em 429", async () => {
  const ip = sim.novoIp();
  const r = [];
  for (let i = 0; i < 11; i++) r.push((await adminApi("/saude", { chave: "aak_errada" + i, ip })).status);
  conferir(r.slice(0, 10).every((s) => s === 401) && r[10] === 429, `10 erradas e a 11ª → ${r[10]}`);
});

t.cenario("a sessão de uma conta não abre a API", async () => {
  const u = await novaConta("Curiosa");
  const r = await pedir(u, "/api/admin/v1/saude"); // cookie de conta comum, sem chave
  conferir(r.status === 401, `conta logada sem chave → ${r.status}`);
});

t.cenario("limite de leituras por minuto, contado no banco", async () => {
  await limparAuditoria();
  await sim.sql(`insert into admin_auditoria (chave_id, tipo, rota, status) select 'limite', 'leitura', '/saude', 200 from generate_series(1, 120)`);
  const r = await adminApi("/saude", { chave: SEGREDOS.adminChaveLimite });
  conferir(r.status === 429 && Number(r.headers.get("retry-after")) >= 1 && (await json(r))?.erro?.codigo === "limite", `121ª leitura no minuto → ${r.status}`);
  conferir((await sim.sql("select count(*)::int n from admin_auditoria where chave_id = 'limite'"))[0].n === 120, "a leitura recusada pelo limite não grava linha");
  conferir((await adminApi("/saude")).status === 200, "outra chave não é afetada");
});

t.cenario("banco: navegador não lê a auditoria nem chama as funções", async () => {
  const u = await novaConta("Sem acesso");
  await sim.sql(`insert into admin_auditoria (chave_id, tipo, rota, status) values ('atual', 'leitura', '/saude', 200)`);
  for (const [quem, jwt] of [["anon", undefined], ["conta", u.jwt]]) {
    const tabela = await sim.rest("/admin_auditoria?select=*", { jwt });
    conferir(tabela.status === 401 || tabela.status === 403, `${quem}: GET /rest/v1/admin_auditoria → ${tabela.status}`);
    const abrir = await sim.rest("/rpc/admin_api_abrir", {
      jwt,
      metodo: "POST",
      json: {
        p_chave: "atual", p_operador: "intruso", p_tipo: "acao", p_rota: "/x", p_acao: "creditos", p_alvo: u.id, p_pedido: {}, p_ip: "1.2.3.4",
        p_idem: `intruso-${Date.now()}`, p_lim_leituras_min: 1000, p_lim_acoes_hora: 1000, p_lim_acoes_dia: 1000,
      },
    });
    conferir(negado(abrir), `${quem}: POST /rest/v1/rpc/admin_api_abrir → ${abrir.status}`);
    const fechar = await sim.rest("/rpc/admin_api_fechar", { jwt, metodo: "POST", json: { p_id: 1, p_status: 200, p_resultado: {} } });
    conferir(negado(fechar), `${quem}: POST /rest/v1/rpc/admin_api_fechar → ${fechar.status}`);
  }
  conferir((await sim.sql("select 1 from admin_auditoria where operador = 'intruso'")).length === 0, "nenhuma linha gravada pelo navegador");
});

await t.rodar();
