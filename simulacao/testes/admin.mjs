/**
 * Área "admin": API administrativa (app/api/admin/v1), que a admin da Koda chama com chave no cabeçalho.
 * Chave por hash com rotação (atual e anterior valem juntas), chave errada repetida do mesmo IP para em 429,
 * limite por chave contado no banco (admin_auditoria) e nada disso aberto ao navegador pelo PostgREST.
 */
import { area, conferir, sim, novaConta, pedir, json, chat, definirPlano, definirUso, saldoStudio, checkoutPix, hoje, isoDaqui } from "./base.mjs";
import { ADMIN_STUDIO, SEGREDOS, URL_APP } from "../comum.mjs";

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

// ------------------------------------------------------------------------------------------------
// Dinheiro e uso: lucro por plano, uso e custo por IA, Studio. O banco guarda o que as outras áreas e cenários
// deixaram: onde dá, os cenários conferem a diferença antes/depois, não o valor absoluto.

const linhaDoLucro = async (plano) => (await json(await adminApi("/lucro"))).dados.linhas.find((x) => x.plano === plano);
const perto = (a, b) => Math.abs(a - b) < 1e-6;

/** Um vídeo pronto do Studio direto no banco, com o custo em US$. */
async function videoPronto(userId, custoUsd) {
  await sim.sql(
    "insert into studio_videos (user_id, modelo, endpoint, pedido, duracao, formato, creditos, status, custo_usd) values ($1, 'kling', 'fal-ai/teste', 'teste da admin', 5, '9:16', 10, 'pronto', $2)",
    [userId, custoUsd],
  );
}
/** Um pedido de imagens do Studio direto no banco (a tabela não guarda custo: ele sai do preço do modelo). */
async function imagens(userId, { modelo = "nano-banana-pro", resolucao = "4K", quantidade = 2 } = {}) {
  await sim.sql(
    "insert into studio_imagens (user_id, modelo, pedido, formato, resolucao, quantidade, creditos) values ($1, $2, 'teste da admin', '1:1', $3, $4, 6)",
    [userId, modelo, resolucao, quantidade],
  );
}

t.cenario("lucro por plano: receita estimada do chat, custo real e a linha do Studio", async () => {
  const pro = await novaConta("Lucro Pro");
  await definirPlano(pro.id, "pro", { dias: 20 });
  await definirUso(pro.id, { pedidos: 40, custo: 2 }); // US$ 2,00 hoje
  const r = await adminApi("/lucro");
  conferir(r.status === 200, `GET /lucro → ${r.status}`);
  const antes = (await json(r)).dados; // a simulação fixa DOLAR_REAIS
  const l = antes.linhas.find((x) => x.plano === "pro");
  conferir(
    antes.mes === hoje().slice(0, 7) && l.nome === "Pro" && l.receitaEstimada === true && l.contas >= 1 && l.receitaCentavos > 0 && l.receitaCentavos % 10990 === 0 && l.receitaCentavos <= l.lugares * 10990,
    "Pro: receita = lugares pagantes sem combo × R$ 109,90 (o preço mensal do Pro na 2.2.0)",
  );
  conferir(l.pedidos >= 40 && l.custoUsd >= 2, `Pro: pedidos e custo do usage do mês (${l.pedidos}, US$ ${l.custoUsd})`);
  conferir(
    l.custoCentavos === Math.round((l.custoUsd + l.custoStudioUsd) * antes.dolar * 1.14 * 100) && l.taxasCentavos === Math.round(l.receitaCentavos * 0.1099) && l.lucroCentavos === l.receitaCentavos - l.taxasCentavos - l.custoCentavos,
    "custo, taxas e lucro pela conta do painel do Studio",
  );
  conferir(antes.dolar === 5.78, `dólar do painel (DOLAR_REAIS) → ${antes.dolar}`);
  conferir(
    JSON.stringify(antes.linhas.map((x) => [x.plano, x.nome])) === JSON.stringify([["visitante", "Visitante"], ["free", "Grátis"], ["pro", "Pro"], ["business", "Business"], ["studio", "Studio"]]),
    "as cinco linhas sempre vêm, mesmo zeradas, na ordem e com os nomes da tela",
  );
  conferir(
    antes.linhas.filter((x) => ["visitante", "free"].includes(x.plano)).every((x) => x.receitaCentavos === 0 && x.receitaEstimada === true) && antes.linhas.find((x) => x.plano === "studio").receitaEstimada === false,
    "visitante e grátis sem receita; só a receita do Studio é real",
  );
  conferir(antes.linhas.find((x) => x.plano === "free").custoStudioUsd === 0, "o Studio de quem é grátis sai na linha Studio, não na Grátis");
  for (const k of ["receitaCentavos", "custoCentavos", "taxasCentavos", "lucroCentavos"]) {
    conferir(antes.total[k] === antes.linhas.reduce((s, x) => s + x[k], 0), `o total (${k}) é a soma das linhas`);
  }
  const passado = (await json(await adminApi("/lucro?mes=2020-01"))).dados;
  conferir(passado.mes === "2020-01" && passado.linhas.length === 5 && passado.linhas.every((x) => x.pedidos === 0 && x.custoUsd === 0 && x.custoStudioUsd === 0), "mês sem uso: as cinco linhas, sem custo");
});

t.cenario("lucro: Business multiplica pelos lugares, Empresa tem preço menor e combo não conta duas vezes", async () => {
  const [b0, p0, s0] = [await linhaDoLucro("business"), await linhaDoLucro("pro"), await linhaDoLucro("studio")];
  const g5 = await novaConta("Gestora Cinco");
  await definirPlano(g5.id, "business", { dias: 20 });
  await sim.sql("insert into equipes (dono, nome, assentos) values ($1, 'Time Cinco', 5)", [g5.id]);
  const g10 = await novaConta("Gestora Dez");
  const membro = await novaConta("Membro Dez");
  await definirPlano(g10.id, "business", { dias: 20 });
  const [eq] = await sim.sql("insert into equipes (dono, nome, assentos) values ($1, 'Time Dez', 10) returning id", [g10.id]);
  await sim.sql("insert into equipe_membros (equipe_id, user_id, email, papel, status) values ($1, $2, $3, 'membro', 'ativo')", [eq.id, membro.id, membro.email]);
  const combo = await novaConta("Combo Antigo");
  await definirPlano(combo.id, "pro", { dias: 20 });
  await sim.sql("insert into studio_assinaturas (user_id, plano, status, combo, current_period_end) values ($1, 'studio-criador', 'active', true, $2)", [combo.id, isoDaqui(20)]);
  const [b, p, s] = [await linhaDoLucro("business"), await linhaDoLucro("pro"), await linhaDoLucro("studio")];
  conferir(b.lugares - b0.lugares === 15 && b.contas - b0.contas === 3, `Business: +15 lugares (5 + 10) e +3 contas (2 gestoras e 1 membro) → +${b.lugares - b0.lugares}, +${b.contas - b0.contas}`);
  conferir(
    b.receitaCentavos - b0.receitaCentavos === 5 * 16990 + 10 * 15990,
    `Business: 5 × R$ 169,90 + 10 × R$ 159,90 (Empresa) → +${b.receitaCentavos - b0.receitaCentavos}`,
  );
  conferir(p.contas - p0.contas === 1 && p.lugares === p0.lugares && p.receitaCentavos === p0.receitaCentavos, "combo antigo: entra em contas do Pro, não em lugares nem na receita do Pro");
  conferir(s.contas - s0.contas === 1, "combo antigo: conta como assinatura do Studio que ainda vale");
});

t.cenario("lucro: o pagamento do chat não vira receita do Studio, e o Studio de quem é Pro é custo do Pro", async () => {
  const [st0, lp0] = [await linhaDoLucro("studio"), await linhaDoLucro("pro")];
  const pro = await novaConta("Pro com Studio");
  const cp = await checkoutPix(pro, { plano: "pro", ciclo: "mensal" }); // o aviso grava studio_creditos motivo 'plano' com valor_centavos = 10990 e 30 créditos
  conferir(cp.status === 200 && (await sim.sql("select 1 from studio_creditos where user_id = $1 and motivo = 'plano' and valor_centavos = 10990", [pro.id])).length === 1, "Pro pago no Pix, com os créditos do Studio");
  const gratis = await novaConta("Só pacote");
  const cs = await checkoutPix(gratis, { produto: "studio", plano: "studio-pacote" }); // R$ 39,90, 30 créditos
  conferir(cs.status === 200 && (await saldoStudio(gratis.id)) >= 30, "pacote avulso do Studio aprovado");
  await videoPronto(pro.id, 1.5);
  await imagens(gratis.id, { modelo: "nano-banana-pro", resolucao: "4K", quantidade: 2 });
  const [st, lp] = [await linhaDoLucro("studio"), await linhaDoLucro("pro")];
  conferir(st.receitaCentavos - st0.receitaCentavos === 3990 && st.receitaEstimada === false, `Studio: só o pacote entra na receita (R$ 39,90), não os R$ 109,90 do Pro → +${st.receitaCentavos - st0.receitaCentavos}`);
  conferir(lp.receitaCentavos - lp0.receitaCentavos === 10990, `Pro: +1 lugar pagante → +${lp.receitaCentavos - lp0.receitaCentavos}`);
  conferir(perto(lp.custoStudioUsd - lp0.custoStudioUsd, 1.5), `o vídeo de quem é Pro é custo da linha Pro → +${lp.custoStudioUsd - lp0.custoStudioUsd}`);
  conferir(perto(st.custoStudioUsd - st0.custoStudioUsd, 0.6) && st.custoUsd === 0, `imagem 4K no Nano Banana Pro: 2 × US$ 0,15 × 2 = US$ 0,60, na linha Studio → +${st.custoStudioUsd - st0.custoStudioUsd}`);
});

t.cenario("lucro: estorno do pacote do Studio sai da receita do Studio; estorno do chat não mexe nela", async () => {
  const mes = hoje().slice(0, 7);
  const receitaStudio = async () => {
    const l = await linhaDoLucro("studio");
    const m = (await json(await adminApi("/studio"))).dados.meses.find((x) => x.mes === mes);
    return { lucro: l.receitaCentavos, studio: m.receitaCentavos };
  };
  const r0 = await receitaStudio();
  const u = await novaConta("Estorno Pacote Admin");
  const pac = await checkoutPix(u, { produto: "studio", plano: "studio-pacote" });
  const r1 = await receitaStudio();
  conferir(r1.lucro - r0.lucro === 3990 && r1.studio - r0.studio === 3990, `pacote aprovado: +R$ 39,90 → +${r1.lucro - r0.lucro} (lucro), +${r1.studio - r0.studio} (Studio)`);
  await sim.mudarPagamento(pac.id, "estornar");
  await sim.mudarPagamento(pac.id, "estornar"); // aviso repetido não desconta duas vezes
  const r2 = await receitaStudio();
  conferir(r2.lucro === r0.lucro && r2.studio === r0.studio, `pacote estornado: a receita do Studio volta → ${r2.lucro - r0.lucro} (lucro), ${r2.studio - r0.studio} (Studio)`);
  const pro = await novaConta("Estorno Pro Admin");
  const pp = await checkoutPix(pro, { plano: "pro", ciclo: "mensal" });
  await sim.mudarPagamento(pp.id, "estornar");
  const r3 = await receitaStudio();
  conferir(r3.lucro === r0.lucro && r3.studio === r0.studio, `Pro estornado: a receita do Studio não muda → ${r3.lucro - r0.lucro}`);
});

t.cenario("uso e custo por IA: por modelo e por dia, com período", async () => {
  const u = await novaConta("Uso IA");
  await chat(u, { prompt: "Diga oi" });
  await sim.sql(
    "insert into model_requests (user_id, kind, requested_mode, provider, model, status, estimated_cost, prompt_tokens, completion_tokens) values ($1, 'code', 'auto', 'teste', 'teste/modelo-fora-do-catalogo', 'ok', 0.01, 10, 20), ($1, 'tarefas', 'auto', 'teste', 'teste/modelo-fora-do-catalogo', 'ok', 0.002, 5, 5)",
    [u.id],
  );
  await sim.sql(
    "insert into model_requests (user_id, kind, requested_mode, provider, model, status, estimated_cost) values ($1, 'code', 'auto', 'teste', 'teste/modelo-fora-do-catalogo', 'error', 0.003)",
    [u.id],
  );
  const r = await adminApi("/uso");
  conferir(r.status === 200, `GET /uso → ${r.status}`);
  const d = (await json(r)).dados;
  const ha29 = new Date(Date.now() - 29 * 86_400_000).toISOString().slice(0, 10);
  conferir(d.de === ha29 && d.ate === hoje() && d.dolar === 5.78, `padrão: os últimos 30 dias (${d.de} a ${d.ate})`);
  conferir(d.modelos.length >= 1 && d.modelos.every((m) => m.rotulo && m.pedidos + m.erros >= 1) && d.total.pedidos === d.modelos.reduce((s, m) => s + m.pedidos, 0), "linhas por modelo, com rótulo e total");
  conferir(d.modelos.every((m, i) => i === 0 || d.modelos[i - 1].custoUsd >= m.custoUsd), "modelos do mais caro para o mais barato");
  conferir(d.modelos.some((m) => m.model === "teste/modelo-fora-do-catalogo" && m.rotulo === "teste/modelo-fora-do-catalogo" && m.promptTokens >= 15 && m.erros >= 1), "modelo fora do catálogo usa o próprio id como rótulo; o pedido com erro conta em erros");
  conferir(d.total.custoCentavos === Math.round(d.total.custoUsd * d.dolar * 1.14 * 100), "custo total em reais pela conta do painel");
  conferir((await adminApi("/uso?de=2026-01-01&ate=2026-12-31")).status === 400, "período maior que 92 dias → 400");
  conferir((await adminApi("/uso?de=2026-12-10&ate=2026-12-01")).status === 400, "fim antes do começo → 400");
  conferir((await adminApi("/uso?de=2026-02-30&ate=2026-03-01")).status === 400, "data que não existe → 400");
  conferir((await adminApi("/lucro?mes=2026-13")).status === 400, "mês inválido → 400");
  conferir(
    d.tipos.some((x) => x.tipo === "chat" && x.rotulo === "Chat" && x.pedidos >= 1) && d.tipos.reduce((s, x) => s + x.pedidos, 0) === d.total.pedidos,
    "custo por tipo de uso, somando o total",
  );
  conferir(perto(d.tipos.reduce((s, x) => s + x.custoUsd, 0), d.total.custoUsd), "custo por tipo soma o custo total (todas as linhas, como por modelo)");
  conferir(d.tipos.some((x) => x.tipo === "code" && x.rotulo === "Aura Code") && d.tipos.some((x) => x.tipo === "tarefas" && x.rotulo === "Tarefas"), "Aura Code e Tarefas aparecem nos tipos");
  conferir(d.dias.some((x) => x.dia === hoje() && x.pedidos >= 1), "uso de hoje na lista por dia");
  const curto = (await json(await adminApi(`/uso?de=${hoje()}&ate=${hoje()}`))).dados;
  conferir(curto.de === hoje() && curto.ate === hoje() && curto.dias.every((x) => x.dia === hoje()), "período de um dia");
});

t.cenario("Studio: bate com o painel do dono no que não mudou, e corrige a receita e o custo", async () => {
  await sim.sql("delete from auth.users where email = $1", [ADMIN_STUDIO]);
  const dono = await novaConta("Dono Studio", ADMIN_STUDIO); // STUDIO_ADMINS lê /api/studio/painel
  const mes = hoje().slice(0, 7);
  const vazio = { receitaCentavos: 0, custoUsd: 0, vendidos: 0, usados: 0, vencidos: 0, videos: 0, falhas: 0 };
  const ler = async () => {
    const rp = await pedir(dono, "/api/studio/painel");
    const ra = await adminApi("/studio");
    conferir(rp.status === 200 && ra.status === 200, `painel ${rp.status}, GET /studio ${ra.status}`);
    const painel = await json(rp);
    const api = (await json(ra)).dados;
    return { painel, api, pm: painel.meses.find((m) => m.mes === mes) ?? vazio, am: api.meses.find((m) => m.mes === mes) };
  };
  const a = await ler();
  const pro = await novaConta("Pro do Painel");
  await checkoutPix(pro, { plano: "pro", ciclo: "mensal" });
  const livre = await novaConta("Imagem do Painel");
  await imagens(livre.id, { modelo: "nano-banana-pro", resolucao: "4K", quantidade: 2 });
  const b = await ler();

  const ordenar = (xs) => JSON.stringify([...xs].sort((x, y) => x.modelo.localeCompare(y.modelo)));
  conferir(b.api.dolar === b.painel.dolar && JSON.stringify(b.api.assinantes) === JSON.stringify(b.painel.assinantes), "iguais ao painel: dólar e assinantes");
  conferir(ordenar(b.api.porModelo) === ordenar(b.painel.porModelo), "iguais ao painel: vídeos por modelo");
  for (const pm of b.painel.meses) {
    const am = b.api.meses.find((m) => m.mes === pm.mes);
    conferir(am && ["vendidos", "usados", "vencidos", "videos", "falhas"].every((k) => am[k] === pm[k]), `iguais ao painel em ${pm.mes}: vendidos, usados, vencidos, vídeos e falhas`);
  }
  conferir(b.api.meses.length === 6 && b.api.meses[0].mes === mes, "seis meses, do atual para trás");
  conferir(b.am.receitaCentavos === a.am.receitaCentavos && b.pm.receitaCentavos - a.pm.receitaCentavos === 10990, "o Pro pago não entra na receita do Studio (o painel soma os R$ 109,90)");
  const [soma] = await sim.sql(
    `select coalesce(sum(c.valor_centavos), 0)::int v from studio_creditos c
     where c.created_at >= date_trunc('month', now() at time zone 'utc') at time zone 'utc'
       and not exists (select 1 from pagamentos_mp p where p.status = 'approved' and p.produto <> 'plano'
                         and (c.ref = 'mp:' || p.payment_id or (left(c.ref, 11) = 'estorno:mp:' and split_part(c.ref, ':', 3) = p.payment_id)))`,
  );
  conferir(b.pm.receitaCentavos - b.am.receitaCentavos === soma.v, `diferença para o painel = o que entrou pelo chat no mês (${soma.v})`);
  conferir(b.am.creditosDoPlano - a.am.creditosDoPlano === 30, `créditos do plano: +30 do Pro → +${b.am.creditosDoPlano - a.am.creditosDoPlano}`);
  conferir(perto(b.am.custoUsd - b.pm.custoUsd - (a.am.custoUsd - a.pm.custoUsd), 0.6), "custo: o do painel + US$ 0,60 das imagens novas");
  const [img] = await sim.sql(
    `select coalesce(sum(quantidade * case when modelo = 'nano-banana-pro' then 0.15 * (case when resolucao = '4K' then 2 else 1 end) else 0.0398 end), 0)::float8 usd
     from studio_imagens where created_at >= date_trunc('month', now() at time zone 'utc') at time zone 'utc'`,
  );
  conferir(perto(b.am.custoUsd - b.pm.custoUsd, img.usd), `custo do mês = o do painel + todas as imagens do mês (US$ ${img.usd})`);
  conferir(b.am.imagens - a.am.imagens === 2, "imagens: +2");
  const nbp = (s) => s.api.porModeloDeImagem.find((m) => m.modelo === "nano-banana-pro")?.imagens ?? 0;
  conferir(nbp(b) - nbp(a) === 2, "imagens por modelo: +2 no Nano Banana Pro");
  conferir(
    b.am.custoCentavos === Math.round(b.am.custoUsd * b.api.dolar * 1.14 * 100) && b.am.taxasCentavos === Math.round(b.am.receitaCentavos * 0.1099) && b.am.lucroCentavos === b.am.receitaCentavos - b.am.taxasCentavos - b.am.custoCentavos,
    "custo, taxas e lucro do mês pela conta do painel",
  );
});

t.cenario("lista de espera: paginada, mais novos primeiro", async () => {
  const sufixo = Date.now();
  const emails = [`espera.um.${sufixo}@simulacao.local`, `espera.dois.${sufixo}@simulacao.local`];
  for (const email of emails) {
    const r = await fetch(`${URL_APP}/api/waitlist`, {
      method: "POST", headers: { "Content-Type": "application/json", "x-forwarded-for": sim.novoIp() }, body: JSON.stringify({ name: "Pessoa da Fila", email, main_use: "estudar" }),
    });
    conferir(r.status === 200, `POST /api/waitlist → ${r.status}`);
  }
  const d = (await json(await adminApi("/lista-de-espera"))).dados;
  conferir(d.porPagina === 50 && d.pagina === 1 && d.total >= 2, "paginação: 50 por página, total >= 2");
  const topo = d.itens.slice(0, 2);
  conferir(emails.every((e) => topo.some((i) => i.email === e)), "os dois mais novos vêm no topo");
  const item = topo.find((i) => i.email === emails[1]);
  conferir(item.nome === "Pessoa da Fila" && item.usoPrincipal === "estudar" && item.origem === "landing" && item.whatsapp === null && !!item.em && !!item.id, "nome, e-mail, origem, uso e data");
  conferir((await adminApi("/lista-de-espera?pagina=0")).status === 400, "página inválida → 400");
  const inteiro = "+55 21 98765-" + String(sufixo).slice(-4);
  const emailZap = `espera.zap.${sufixo}@simulacao.local`;
  await sim.sql("insert into waitlist (name, email, whatsapp) values ('Com Zap', $1, $2)", [emailZap, inteiro]);
  const resp = await json(await adminApi("/lista-de-espera"));
  const comZap = resp.dados.itens.find((i) => i.email === emailZap);
  conferir(comZap?.whatsapp === `•••• ${String(sufixo).slice(-4)}`, `whatsapp mascarado: ${comZap?.whatsapp}`);
  conferir(!JSON.stringify(resp).includes("98765"), "o número inteiro não sai");
  conferir(item.whatsapp === null, "sem número → null");
});

t.cenario("indicações: quem indicou, quem foi indicado, se pagou e os créditos", async () => {
  const a = await novaConta("Indica A");
  const b = await novaConta("Indicado B");
  const codigo = "i" + String(Date.now()).slice(-8);
  await sim.sql(
    "insert into studio_perfil (user_id, codigo, indicado_por, indicacao_paga) values ($1, $2, $3, true) on conflict (user_id) do update set codigo = $2, indicado_por = $3, indicacao_paga = true",
    [b.id, codigo, a.id],
  );
  await sim.sql("insert into studio_creditos (user_id, delta, motivo, ref) values ($1, 10, 'indicacao', $2)", [a.id, `indicacao:${b.id}:quem-indicou`]);
  const b2 = await novaConta("Indicado B2");
  await sim.sql(
    "insert into studio_perfil (user_id, codigo, indicado_por, indicacao_paga) values ($1, $2, $3, false) on conflict (user_id) do update set codigo = $2, indicado_por = $3, indicacao_paga = false",
    [b2.id, "j" + String(Date.now()).slice(-8), a.id],
  );
  await sim.sql("insert into studio_creditos (user_id, delta, motivo, ref) values ($1, 7, 'indicacao', $2), ($3, 3, 'indicacao', $4)", [a.id, `indicacao:${b2.id}:quem-indicou`, b2.id, `indicacao:${b2.id}:indicado`]);
  const d = (await json(await adminApi("/indicacoes"))).dados;
  const item = d.itens.find((i) => i.indicado.id === b.id);
  const item2 = d.itens.find((i) => i.indicado.id === b2.id);
  conferir(item2 && item2.quemIndicou.id === a.id && item2.paga === false && item2.creditos === 10, "segunda indicação da mesma pessoa: créditos das duas pontas só dela");
  const pos = (id) => d.itens.findIndex((i) => i.indicado.id === id);
  conferir(pos(b2.id) < pos(b.id) && d.itens.length <= 200, "mais nova primeiro, até 200");
  conferir(
    item && item.quemIndicou.id === a.id && item.quemIndicou.email === a.email && item.indicado.email === b.email && item.paga === true && item.creditos === 10 && !!item.em,
    "item com indicado, quem indicou, paga e créditos",
  );
  conferir(d.pagas >= 1 && d.total >= 1, "totais: pagas >= 1");
});

t.cenario("avaliações: totais por IA e comentários, sem o texto da conversa", async () => {
  const u = await novaConta("Avalia");
  await chat(u, { prompt: "texto-secreto-da-pergunta" });
  const [m] = await sim.sql("select id from messages where user_id = $1 and role = 'assistant' order by created_at desc limit 1", [u.id]);
  await sim.sql("insert into feedback (user_id, message_id, rating, comment) values ($1, $2, 'dislike', 'resposta fraca')", [u.id, m.id]);
  const d = (await json(await adminApi("/avaliacoes?nota=dislike"))).dados;
  conferir(d.comentarios.some((x) => x.comentario === "resposta fraca" && x.conta.id === u.id && x.conta.email === u.email && x.nota === "dislike") && d.total.dislikes >= 1, "comentário com a conta e a IA");
  conferir(d.comentarios.every((x) => x.nota === "dislike"), "filtro por nota");
  const [m2] = await sim.sql("select id from messages where user_id = $1 and role = 'user' order by created_at desc limit 1", [u.id]);
  await sim.sql("insert into feedback (user_id, message_id, rating, comment) values ($1, $2, 'like', 'gostei')", [u.id, m2.id]);
  const todas = (await json(await adminApi("/avaliacoes"))).dados;
  const soLike = (await json(await adminApi("/avaliacoes?nota=like"))).dados;
  conferir(soLike.comentarios.length > 0 && soLike.comentarios.every((x) => x.nota === "like") && soLike.comentarios.some((x) => x.comentario === "gostei"), "?nota=like traz só likes");
  conferir(JSON.stringify(soLike.total) === JSON.stringify(todas.total) && soLike.total.likes >= 1 && soLike.total.dislikes >= 1, "total ignora o filtro nota");
  conferir(d.modelos.reduce((t2, x) => t2 + x.dislikes, 0) === d.total.dislikes, "totais por IA fecham com o total");
  conferir(d.porPagina === 50 && d.pagina === 1 && d.de <= d.ate, "período e paginação");
  conferir(!JSON.stringify(d).includes("texto-secreto-da-pergunta"), "nunca o texto da conversa");
  conferir((await adminApi("/avaliacoes?nota=odeio")).status === 400, "nota inválida → 400");
});

t.cenario("equipes: lugares, membros e papéis", async () => {
  const sufixo = Date.now();
  const tokenSecreto = `token-secreto-do-convite-${sufixo}`;
  const tokenVencido = `token-vencido-${sufixo}`;
  const g = await novaConta("Gestora Lista");
  const conv = await novaConta("Convidada Lista");
  const velha = await novaConta("Vencida Lista");
  await definirPlano(g.id, "business", { dias: 20 });
  const [eq] = await sim.sql("insert into equipes (dono, nome, assentos, instrucoes) values ($1, 'Time Lista', 3, 'instrucao-secreta-da-empresa') returning id", [g.id]);
  await sim.sql(
    "insert into equipe_membros (equipe_id, user_id, email, papel, status, convite_token) values ($1, $2, $3, 'gestor', 'ativo', null), ($1, null, $4, 'membro', 'convidado', $5)",
    [eq.id, g.id, g.email, conv.email, tokenSecreto],
  );
  await sim.sql("insert into equipe_membros (equipe_id, user_id, email, papel, status, convite_token, convite_expira) values ($1, null, $2, 'membro', 'convidado', $3, now() - interval '1 day')", [eq.id, velha.email, tokenVencido]);
  const grande = await novaConta("Gestora Grande");
  const [eq2] = await sim.sql("insert into equipes (dono, nome, assentos) values ($1, 'Time Grande', 10) returning id", [grande.id]);
  const d = (await json(await adminApi("/equipes"))).dados;
  const x = d.itens.find((i) => i.id === eq.id);
  conferir(x && x.assentos === 3 && x.usados === 2 && x.valendo === true && x.empresa === false && x.nome === "Time Lista" && x.dono.id === g.id && x.dono.email === g.email, "assentos 3, usados 2 (gestor + convite), valendo, sem Empresa");
  conferir(x.membros.length === 3 && x.membros.some((m) => m.email === g.email && m.papel === "gestor" && m.status === "ativo") && x.membros.some((m) => m.email === conv.email && m.status === "convidado"), "membros com papel e status");
  conferir(x.membros.some((m) => m.email === velha.email), "convite vencido continua na lista de membros (mas não conta em usados)");
  const y = d.itens.find((i) => i.id === eq2.id);
  conferir(y && y.empresa === true && y.valendo === false, "10 lugares → Empresa; dono sem Business não vale");
  const texto = JSON.stringify(d);
  conferir(!texto.includes(tokenSecreto) && !texto.includes(tokenVencido) && !texto.includes("instrucao-secreta-da-empresa") && !texto.includes("convite_token") && !texto.includes("instrucoes"), "nunca convite_token nem instrucoes");
  conferir(d.total >= 2, "total de equipes");
});

t.cenario("lucro, uso e Studio: navegador não chama as funções novas", async () => {
  const u = await novaConta("Sem dinheiro");
  const chamadas = [
    ["admin_lucro_chat", { p_mes: hoje(), p_tol: 3, p_tol_cartao: 10, p_min_empresa: 10, p_usd_imagem: {} }],
    ["admin_receita_studio", { p_de: hoje(), p_ate: hoje() }],
    ["admin_uso_por_tipo", { p_de: hoje(), p_ate: hoje() }],
    ["admin_uso_por_modelo", { p_de: hoje(), p_ate: hoje() }],
    ["admin_uso_por_dia", { p_de: hoje(), p_ate: hoje() }],
    ["admin_studio_meses", { p_de: hoje(), p_ate: hoje(), p_usd_imagem: {} }],
    ["admin_studio_modelos", { p_de: hoje(), p_ate: hoje() }],
    ["admin_avaliacoes_por_modelo", { p_de: hoje(), p_ate: hoje() }],
  ];
  for (const [quem, jwt] of [["anon", undefined], ["conta", u.jwt]]) {
    for (const [fn, corpo] of chamadas) {
      const r = await sim.rest(`/rpc/${fn}`, { jwt, metodo: "POST", json: corpo });
      conferir(negado(r), `${quem}: ${fn} → ${r.status}`);
    }
  }
});

await t.rodar();
