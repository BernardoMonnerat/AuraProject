/**
 * Área "admin": API administrativa (app/api/admin/v1), que a admin da Koda chama com chave no cabeçalho.
 * Chave por hash com rotação (atual e anterior valem juntas), chave errada repetida do mesmo IP para em 429,
 * limite por chave contado no banco (admin_auditoria) e nada disso aberto ao navegador pelo PostgREST.
 */
import { area, conferir, sim, novaConta, pedir, json, chat, definirPlano, saldoStudio } from "./base.mjs";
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

// ------------------------------------------------------------------------------------------------
t.cenario("clientes: lista, busca, filtro por plano e ficha", async () => {
  const ana = await novaConta("Ana Admin");
  const bia = await novaConta("Bia Admin");
  await definirPlano(bia.id, "pro", { dias: 20 });
  const todos = await json(await adminApi(`/clientes?busca=${encodeURIComponent("Admin")}`));
  conferir(
    todos.dados.porPagina === 50 && todos.dados.itens.some((i) => i.id === ana.id && i.plano === "free") && todos.dados.itens.some((i) => i.id === bia.id && i.plano === "pro" && i.cartao === false),
    "lista com o plano efetivo de cada conta",
  );
  const soPro = await json(await adminApi(`/clientes?plano=pro&busca=${encodeURIComponent(bia.email)}`));
  conferir(soPro.dados.total === 1 && soPro.dados.itens[0].id === bia.id, "filtro por plano e busca por e-mail");
  const f = (await json(await adminApi(`/clientes/${bia.id}`))).dados;
  conferir(f.conta.email === bia.email && f.chat.plano === "pro" && f.chat.efetivo === "pro" && f.studio.saldo === (await saldoStudio(bia.id)) && Array.isArray(f.acoes), "ficha: conta, chat, Studio e ações");
});

t.cenario("clientes: plano vencido volta a free; membro de equipe herda o Business", async () => {
  const velha = await novaConta("Vencida Equipe");
  await definirPlano(velha.id, "pro", { dias: -10 });
  const fv = (await json(await adminApi(`/clientes/${velha.id}`))).dados;
  conferir(fv.chat.plano === "pro" && fv.chat.efetivo === "free", "pro vencido há 10 dias → efetivo free, plano pro");
  const lv = await json(await adminApi(`/clientes?busca=${encodeURIComponent(velha.email)}`));
  conferir(lv.dados.itens[0]?.plano === "free", "a lista mostra o plano efetivo (free)");

  const gestora = await novaConta("Gestora Equipe");
  const membro = await novaConta("Membro Equipe");
  await definirPlano(gestora.id, "business", { dias: 20 });
  const [eq] = await sim.sql("insert into equipes (dono, nome, assentos) values ($1, 'Time Teste', 12) returning id", [gestora.id]);
  await sim.sql("insert into equipe_membros (equipe_id, user_id, email, papel, status) values ($1, $2, $3, 'gestor', 'ativo'), ($1, $4, $5, 'membro', 'ativo')", [eq.id, gestora.id, gestora.email, membro.id, membro.email]);
  const fm = (await json(await adminApi(`/clientes/${membro.id}`))).dados;
  conferir(fm.chat.efetivo === "business" && fm.chat.viaEquipe === true && fm.chat.plano === "free" && fm.equipe?.papel === "membro", "membro: efetivo business, viaEquipe, papel membro");
  const lm = await json(await adminApi(`/clientes?busca=${encodeURIComponent(membro.email)}`));
  conferir(lm.dados.itens[0]?.plano === "business", "a lista também mostra o Business herdado");
  const fg = (await json(await adminApi(`/clientes/${gestora.id}`))).dados;
  conferir(
    fg.equipe?.papel === "gestor" && fg.equipe.usados === 2 && fg.equipe.assentos === 12 && fg.equipe.empresa === true && fg.equipe.membros.some((m) => m.email === membro.email && m.status === "ativo"),
    "gestora: equipe com membros, usados e Empresa (12 lugares)",
  );
});

t.cenario("clientes: id inválido, conta inexistente e busca curta", async () => {
  conferir((await adminApi("/clientes/nao-e-uuid")).status === 400, "id que não é uuid → 400");
  conferir((await adminApi("/clientes/00000000-0000-4000-8000-000000000000")).status === 404, "conta inexistente → 404");
  conferir((await adminApi("/clientes?busca=a")).status === 400, "busca com 1 caractere → 400");
  conferir((await adminApi("/clientes?busca=" + encodeURIComponent("%"))).status === 400, "busca só com curinga → 400");
});

t.cenario("clientes: indicação, WhatsApp, Aura Code e ações aparecem sem o conteúdo", async () => {
  const quem = await novaConta("Quem Indicou");
  const ind = await novaConta("Indicada Pessoa");
  const codigo = "z" + String(Date.now()).slice(-8);
  await sim.sql(
    "insert into studio_perfil (user_id, codigo, indicado_por, indicacao_paga) values ($1, $2, $3, true) on conflict (user_id) do update set codigo = $2, indicado_por = $3, indicacao_paga = true",
    [ind.id, codigo, quem.id],
  );
  const telefone = "5521" + String(Date.now()).slice(-9);
  await sim.sql("insert into whatsapp_vinculos (user_id, telefone, verificado_em) values ($1, $2, now())", [ind.id, telefone]);
  const f = (await json(await adminApi(`/clientes/${ind.id}`))).dados;
  conferir(f.whatsapp === true && f.code.projetos === 0 && f.code.publicados === 0, "whatsapp vira booleano; Aura Code só conta");
  const texto = JSON.stringify(f);
  conferir(!texto.includes(telefone), "telefone não sai");
  conferir(f.indicacao.codigo === codigo && f.indicacao.indicadoPor?.id === quem.id && f.indicacao.indicadoPor.email === quem.email && f.indicacao.paga === true, "indicação: código, quem indicou e paga");
});

t.cenario("ficha não traz conversa, IP, telefone nem token", async () => {
  const u = await novaConta("Reservada");
  await chat(u, { prompt: "segredo-da-conversa-123" });
  const texto = await (await adminApi(`/clientes/${u.id}`)).text();
  conferir(
    !texto.includes("segredo-da-conversa-123") && !/convite_token|telefone|"ip"|codigo_expira|instrucoes|"arquivos"|"conversa"|"chave"/.test(texto),
    "nenhum dado de conversa, IP, telefone, token, instruções da empresa nem conteúdo do Aura Code na resposta",
  );
});

t.cenario("clientes: curinga na busca é texto; navegador não chama as funções de leitura", async () => {
  const x = await novaConta("Curinga_Teste");
  const y = await novaConta("CuringaXTeste");
  const r = await json(await adminApi(`/clientes?busca=${encodeURIComponent("Curinga_Teste")}`));
  conferir(r.dados.itens.some((i) => i.id === x.id) && !r.dados.itens.some((i) => i.id === y.id), "o _ da busca não vira curinga");
  for (const [quem, jwt] of [["anon", undefined], ["conta", x.jwt]]) {
    const a = await sim.rest("/rpc/admin_clientes", { jwt, metodo: "POST", json: { p_busca: "", p_plano: "", p_limite: 5, p_offset: 0, p_tol: 3, p_tol_cartao: 10 } });
    const b = await sim.rest("/rpc/admin_plano_efetivo", { jwt, metodo: "POST", json: { p_user: x.id, p_tol: 3, p_tol_cartao: 10 } });
    conferir(negado(a) && negado(b), `${quem}: admin_clientes ${a.status} e admin_plano_efetivo ${b.status}`);
  }
});

await t.rodar();
