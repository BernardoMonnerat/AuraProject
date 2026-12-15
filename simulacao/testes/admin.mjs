/**
 * Área "admin": API administrativa (app/api/admin/v1), que a admin da Koda chama com chave no cabeçalho.
 * Chave por hash com rotação (atual e anterior valem juntas), chave errada repetida do mesmo IP para em 429,
 * limite por chave contado no banco (admin_auditoria) e nada disso aberto ao navegador pelo PostgREST.
 */
import { area, conferir, sim, novaConta, pedir, json, chat, linha, diasAte, definirPlano, definirUso, saldoStudio, checkoutPix, checkoutCartao, hoje, isoDaqui } from "./base.mjs";
import { ADMIN_STUDIO, BANCO, HOST, PORTAS, SEGREDOS, URL_APP } from "../comum.mjs";
import { criarPool } from "../pg.mjs";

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
  // Sem linha em subscriptions o status do chat é null (não "active").
  await sim.sql("delete from subscriptions where user_id = $1", [ana.id]);
  const fa = (await json(await adminApi(`/clientes/${ana.id}`))).dados;
  conferir(fa.chat.plano === "free" && fa.chat.status === null && fa.chat.cartao === false, `ficha sem subscriptions: status ${JSON.stringify(fa.chat.status)}`);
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

// ------------------------------------------------------------------------------------------------
// Ações: estender vencimento, créditos do Studio e cancelar cartão. Cada cenário esvazia a auditoria antes, para não
// esbarrar no limite de 20 ações por hora da chave "atual" nem numa chave de idempotência fixa de uma rodada anterior.

/** POST /clientes/<id>/<ação> com uma chave de idempotência nova, ou a de `extra.idem` (idem: null = sem o cabeçalho). */
const agir = (id, acao, corpo, extra = {}) => adminApi(`/clientes/${id}/${acao}`, { metodo: "POST", json: corpo, idem: extra.idem ?? `teste-${Date.now()}-${Math.random()}`, ...extra });
const vencimentoChat = async (id) => (await linha("select current_period_end::text v from subscriptions where user_id = $1", [id]))?.v ?? null;
const vencimentoStudio = async (id) => (await linha("select current_period_end::text v from studio_assinaturas where user_id = $1", [id]))?.v ?? null;
const erroDe = async (r) => (await json(r))?.erro ?? {};
const CONTA_INEXISTENTE = "00000000-0000-4000-8000-000000000000";

t.cenario("estender vencimento: soma os dias, audita e não repete", async () => {
  await limparAuditoria();
  const u = await novaConta("Estende");
  await definirPlano(u.id, "pro", { dias: 5 });
  const antes = (await linha("select current_period_end v from subscriptions where user_id = $1", [u.id])).v;
  const idem = "idem-vencimento-0001";
  const r1 = await agir(u.id, "vencimento", { produto: "chat", dias: 10, motivo: "Cortesia pelo atraso" }, { idem });
  const j1 = (await json(r1)).dados;
  conferir(r1.status === 200 && j1.repetida === false && Math.abs(diasAte(j1.depois) - 15) < 0.01, `5 dias + 10 → vence em ${diasAte(j1.depois).toFixed(2)} dias`);
  conferir(j1.produto === "chat" && Math.abs(diasAte(j1.antes) - diasAte(antes)) < 0.001, "a resposta traz o produto e o vencimento de antes");
  const j2 = (await json(await agir(u.id, "vencimento", { produto: "chat", dias: 10, motivo: "Cortesia pelo atraso" }, { idem }))).dados;
  conferir(j2.repetida === true && j2.depois === j1.depois && j2.auditoria === j1.auditoria, "mesma chave de idempotência: mesma resposta, sem somar de novo");
  conferir(Math.abs(diasAte((await linha("select current_period_end v from subscriptions where user_id = $1", [u.id])).v) - 15) < 0.01, "no banco: 15 dias, não 25");
  const a = await linha("select acao, operador, alvo, status, pedido, resultado, tentativas from admin_auditoria where id = $1", [j1.auditoria]);
  conferir(a.acao === "vencimento" && a.alvo === u.id && Number(a.status) === 200 && a.operador === "Teste <simulacao>" && JSON.stringify(a.pedido).includes("Cortesia pelo atraso") && JSON.stringify(a.resultado).includes("depois"), "auditoria: quem, o quê, motivo, antes e depois");
  // A mesma linha da auditoria chamada de novo direto no banco (uma primeira tentativa que acordou atrasada): devolve o feito.
  const direto = (await linha("select admin_estender_vencimento($1, $2, 'chat', 10) r", [j1.auditoria, u.id])).r;
  conferir(direto.repetida === true && direto.depois === j1.depois && Math.abs(diasAte(await vencimentoChat(u.id)) - 15) < 0.01, "a mesma auditoria de novo no banco: devolve o resultado gravado, sem somar");
  const outra = await agir(u.id, "creditos", { delta: 5, motivo: "Outra ação" }, { idem });
  const eo = await erroDe(outra);
  conferir(outra.status === 409 && eo.codigo === "conflito" && eo.mensagem === "Esta chave de idempotência já foi usada em outra ação.", `mesma chave em outra ação → ${outra.status}`);
});

t.cenario("estender vencimento: linha parada há mais de 1 minuto reabre e estende uma vez só", async () => {
  await limparAuditoria();
  const u = await novaConta("Estende Parada");
  await definirPlano(u.id, "pro", { dias: 5 });
  const idem = `idem-parada-${Date.now()}`;
  // Uma primeira tentativa abriu a linha e parou (a instância caiu) antes de fazer a ação.
  await sim.sql(
    `insert into admin_auditoria (chave_id, operador, tipo, rota, acao, alvo, pedido, idempotencia, em)
     values ('atual', 'Teste <simulacao>', 'acao', '/clientes/x/vencimento', 'vencimento', $1, '{}', $2, now() - interval '2 minutes')`,
    [u.id, idem],
  );
  const r = await agir(u.id, "vencimento", { produto: "chat", dias: 10, motivo: "Nova tentativa" }, { idem });
  const j = (await json(r)).dados;
  const a = await linha("select status, tentativas from admin_auditoria where id = $1", [j.auditoria]);
  conferir(r.status === 200 && j.repetida === false && Math.abs(diasAte(j.depois) - 15) < 0.01 && Number(a.tentativas) === 2 && Number(a.status) === 200, `reabriu a mesma linha (tentativa ${a.tentativas}) e estendeu: ${diasAte(j.depois).toFixed(2)} dias`);
  const direto = (await linha("select admin_estender_vencimento($1, $2, 'chat', 10) r", [j.auditoria, u.id])).r;
  conferir(direto.repetida === true && direto.depois === j.depois && Math.abs(diasAte(await vencimentoChat(u.id)) - 15) < 0.01, "a primeira tentativa acordando depois não estende de novo");
  const outra = await sim.sql("select admin_estender_vencimento($1, $2, 'studio', 10)", [j.auditoria, u.id]).then(() => "passou", () => "recusou");
  conferir(outra === "recusou", "a auditoria de um produto não serve para outro pedido");
});

t.cenario("estender vencimento: plano vencido conta de agora; grátis, cartão e campos inválidos são recusados", async () => {
  await limparAuditoria();
  const motivo = "Cortesia da equipe";
  // Pro vencido há 8 dias + 7 dias → vence em ~7 dias (não em −1).
  const v = await novaConta("Vencido Estende");
  await definirPlano(v.id, "pro", { dias: -8 });
  const rv = await agir(v.id, "vencimento", { produto: "chat", dias: 7, motivo });
  const jv = (await json(rv)).dados;
  conferir(rv.status === 200 && Math.abs(diasAte(jv.depois) - 7) < 0.01 && diasAte(jv.antes) < -7.9, `pro vencido há 8 dias + 7 → vence em ${diasAte(jv.depois).toFixed(2)} dias`);

  // Grátis → 409 sem_plano; Pro com assinatura no cartão → 409 assinatura_no_cartao. Nada muda no banco.
  const g = await novaConta("Gratis Estende");
  const vg = await vencimentoChat(g.id);
  const rg = await agir(g.id, "vencimento", { produto: "chat", dias: 5, motivo });
  const eg = await erroDe(rg);
  conferir(rg.status === 409 && eg.codigo === "sem_plano" && eg.mensagem === "Esta conta não tem plano pago neste produto." && (await vencimentoChat(g.id)) === vg, `conta grátis → ${rg.status} ${eg.codigo}`);
  const c = await novaConta("Cartao Estende");
  await definirPlano(c.id, "pro", { dias: 20, assinatura: `preapproval-estende-${Date.now()}` });
  const vc = await vencimentoChat(c.id);
  const rc = await agir(c.id, "vencimento", { produto: "chat", dias: 5, motivo });
  const ec = await erroDe(rc);
  conferir(
    rc.status === 409 && ec.codigo === "assinatura_no_cartao" && ec.mensagem === "Assinatura no cartão renova sozinha: não dá para estender o vencimento." && (await vencimentoChat(c.id)) === vc,
    `Pro no cartão → ${rc.status} ${ec.codigo}`,
  );
  const ri = await agir(CONTA_INEXISTENTE, "vencimento", { produto: "chat", dias: 5, motivo });
  conferir(ri.status === 404 && (await erroDe(ri)).codigo === "nao_encontrado", `conta inexistente → ${ri.status}`);

  // Studio: sem linha em studio_assinaturas → sem_plano; com linha (plano antigo, direto no banco) → estende só ela.
  const rs0 = await agir(v.id, "vencimento", { produto: "studio", dias: 5, motivo });
  conferir(rs0.status === 409 && (await erroDe(rs0)).codigo === "sem_plano", `Studio sem plano → ${rs0.status}`);
  const s = await novaConta("Studio Estende");
  await definirPlano(s.id, "pro", { dias: 5 });
  await sim.sql("insert into studio_assinaturas (user_id, plano, status, ciclo, current_period_end) values ($1, 'studio-start', 'active', 'mensal', $2)", [s.id, isoDaqui(3)]);
  const vcs = await vencimentoChat(s.id);
  const rs = await agir(s.id, "vencimento", { produto: "studio", dias: 10, motivo });
  const js = (await json(rs)).dados;
  const studioDias = diasAte(await vencimentoStudio(s.id));
  conferir(rs.status === 200 && js.produto === "studio" && Math.abs(studioDias - 13) < 0.01 && (await vencimentoChat(s.id)) === vcs, `Studio 3 dias + 10 → ${studioDias.toFixed(2)} dias; o chat não muda`);

  // Plano anual (proxima_recarga preenchida): estender não mexe na próxima entrega de créditos.
  const an = await novaConta("Anual Estende");
  await definirPlano(an.id, "business", { dias: 200 });
  await sim.sql("update subscriptions set proxima_recarga = $2 where user_id = $1", [an.id, isoDaqui(12)]);
  const recarga = async () => (await linha("select proxima_recarga::text r from subscriptions where user_id = $1", [an.id])).r;
  const recargaAntes = await recarga();
  const ra = await agir(an.id, "vencimento", { produto: "chat", dias: 30, motivo });
  conferir(ra.status === 200 && Math.abs(diasAte(await vencimentoChat(an.id)) - 230) < 0.01 && (await recarga()) === recargaAntes, "anual: vencimento + 30 dias, proxima_recarga igual");

  // Campos inválidos → 400 cada um, sem linha na auditoria e sem mexer no vencimento.
  const venceAntes = await vencimentoChat(v.id);
  const contarLinhas = async () => (await linha("select count(*)::int n from admin_auditoria where alvo = $1", [v.id])).n;
  const linhasAntes = await contarLinhas();
  const invalidos = [
    ["dias 0", { produto: "chat", dias: 0, motivo }],
    ["dias 366", { produto: "chat", dias: 366, motivo }],
    ["dias 1.5", { produto: "chat", dias: 1.5, motivo }],
    ['dias "10"', { produto: "chat", dias: "10", motivo }],
    ["motivo com 4 letras", { produto: "chat", dias: 10, motivo: "abcd" }],
    ['produto "outro"', { produto: "outro", dias: 10, motivo }],
    ["campo extra", { produto: "chat", dias: 10, motivo, extra: true }],
    ["sem Idempotency-Key", { produto: "chat", dias: 10, motivo }, { idem: null }],
    ["sem X-Koda-Operador", { produto: "chat", dias: 10, motivo }, { operador: null }],
  ];
  for (const [nome, corpo, extra] of invalidos) {
    const r = await agir(v.id, "vencimento", corpo, extra);
    conferir(r.status === 400 && (await erroDe(r)).codigo === "invalido", `${nome} → ${r.status}`);
  }
  conferir((await vencimentoChat(v.id)) === venceAntes && (await contarLinhas()) === linhasAntes, "nenhuma recusa mudou o vencimento nem abriu linha na auditoria");

  // Cada recusa de regra (409) fica na auditoria com o status.
  const recusas = await sim.sql("select alvo, status, resultado from admin_auditoria where acao = 'vencimento' and status = 409 order by id");
  conferir(
    recusas.length === 3 && recusas.some((x) => x.alvo === g.id && x.resultado?.erro === "sem_plano") && recusas.some((x) => x.alvo === c.id && x.resultado?.erro === "assinatura_no_cartao"),
    `as ${recusas.length} recusas de regra estão na auditoria com 409`,
  );
});

t.cenario("estender vencimento: plano sem vencimento é recusado; cartão cancelado e depois Pix estende", async () => {
  await limparAuditoria();
  const motivo = "Cortesia da equipe";
  // Plano sem vencimento (vale para sempre): estender daria a ele um fim. 409 sem_vencimento, nada muda.
  const p = await novaConta("Sem Vencimento");
  await definirPlano(p.id, "pro", { dias: null });
  const rp = await agir(p.id, "vencimento", { produto: "chat", dias: 10, motivo });
  const ep = await erroDe(rp);
  conferir(rp.status === 409 && ep.codigo === "sem_vencimento" && ep.mensagem === "Este plano não tem vencimento." && (await vencimentoChat(p.id)) === null, `Pro sem vencimento → ${rp.status} ${ep.codigo}; segue sem vencimento`);
  await sim.sql("insert into studio_assinaturas (user_id, plano, status, ciclo, current_period_end) values ($1, 'studio-start', 'active', 'mensal', null)", [p.id]);
  const rs = await agir(p.id, "vencimento", { produto: "studio", dias: 10, motivo });
  conferir(rs.status === 409 && (await erroDe(rs)).codigo === "sem_vencimento" && (await vencimentoStudio(p.id)) === null, `Studio sem vencimento → ${rs.status}; segue sem vencimento`);
  const aud = await sim.sql("select status, resultado from admin_auditoria where alvo = $1 order by id", [p.id]);
  conferir(aud.length === 2 && aud.every((a) => Number(a.status) === 409 && a.resultado?.erro === "sem_vencimento"), "as duas recusas na auditoria com 409");

  // Cartão cancelado e depois Pix: a coluna provider_subscription_id fica com o cartão velho, mas ele não renova mais.
  const u = await novaConta("Cartao Depois Pix");
  const c = await checkoutCartao(u, { plano: "pro", ciclo: "mensal" });
  await sim.mudarAssinatura(c.id, "autorizar");
  await sim.mudarAssinatura(c.id, "cancelar");
  await checkoutPix(u, { plano: "pro", ciclo: "mensal" });
  const s = await linha("select plan, status, provider_subscription_id p, current_period_end::text v from subscriptions where user_id = $1", [u.id]);
  conferir(s.plan === "pro" && s.status === "active" && s.p === c.id && (await linha("select status from assinaturas_mp where preapproval_id = $1", [c.id])).status === "cancelled", "Pro por Pix, com o cartão cancelado ainda na coluna");
  // "Cartão" na ficha e na lista: a coluna preenchida não basta, a assinatura cancelada não conta (a regra do vencimento).
  const fu = (await json(await adminApi(`/clientes/${u.id}`))).dados;
  conferir(fu.chat.cartao === false, `ficha: cartão cancelado não é cartão (cartao = ${fu.chat.cartao})`);
  const lu = await json(await adminApi(`/clientes?busca=${encodeURIComponent(u.email)}`));
  conferir(lu.dados.itens[0]?.id === u.id && lu.dados.itens[0].cartao === false, `lista: cartão cancelado não é cartão (cartao = ${lu.dados.itens[0]?.cartao})`);
  const r = await agir(u.id, "vencimento", { produto: "chat", dias: 10, motivo });
  const j = (await json(r)).dados;
  conferir(r.status === 200 && Math.abs(diasAte(j.depois) - diasAte(s.v) - 10) < 0.01, `estende: ${diasAte(s.v).toFixed(1)} + 10 → ${diasAte(j.depois).toFixed(1)} dias`);
});

t.cenario("estender vencimento: duas tentativas ao mesmo tempo com a mesma chave estendem uma vez só", async () => {
  await limparAuditoria();
  const u = await novaConta("Corrida Vencimento");
  await definirPlano(u.id, "pro", { dias: 5 });
  const idem = `idem-corrida-${Date.now()}`;
  const pedido = { produto: "chat", dias: 10, motivo: "Corrida" };
  // Linha parada há 2 minutos: a primeira tentativa (A) acorda e grava o efeito enquanto a segunda (B) chega com a mesma chave.
  const [aud] = await sim.sql(
    `insert into admin_auditoria (chave_id, operador, tipo, rota, acao, alvo, pedido, idempotencia, em)
     values ('atual', 'Teste <simulacao>', 'acao', '/clientes/x/vencimento', 'vencimento', $1, $2, $3, now() - interval '2 minutes') returning id`,
    [u.id, pedido, idem],
  );
  const opcoes = { host: HOST, port: PORTAS.postgres, user: "postgres", database: BANCO };
  const A = criarPool(opcoes, 1);
  const B = criarPool(opcoes, 1);
  try {
    await A.query("begin");
    const ra = (await A.query("select admin_estender_vencimento($1, $2, 'chat', 10) r", [aud.id, u.id])).rows[0].r;
    let bTerminou = false;
    const pb = B.query(
      "select admin_api_abrir('atual', 'Teste <simulacao>', 'acao', '/clientes/x/vencimento', 'vencimento', $1, $2, '1.2.3.4', $3, 1000, 1000, 1000) r",
      [u.id, pedido, idem],
    ).then((x) => {
      bTerminou = true;
      return x.rows[0].r;
    });
    await new Promise((ok) => setTimeout(ok, 1000));
    conferir(!bTerminou, "B espera a transação de A (a linha da auditoria está travada)");
    await A.query("commit");
    const rb = await pb;
    conferir(rb.repetida === true && Number(rb.status) === 200 && rb.resultado?.depois === ra.depois, "B recebe a resposta de A, marcada repetida (não reabre a linha)");
    conferir(Math.abs(diasAte(await vencimentoChat(u.id)) - 15) < 0.01, "estendido uma vez só: 15 dias");
  } finally {
    A.fechar();
    B.fechar();
  }
});

t.cenario("créditos do Studio: soma, tira, não deixa negativo e não repete", async () => {
  await limparAuditoria();
  const u = await novaConta("Creditos");
  const saldo0 = await saldoStudio(u.id);
  const j = (await json(await agir(u.id, "creditos", { delta: 30, motivo: "Compensação de vídeo com defeito" }, { idem: "idem-creditos-0001" }))).dados;
  conferir(j.saldo === saldo0 + 30 && j.delta === 30 && j.repetida === false && (await saldoStudio(u.id)) === saldo0 + 30, "soma 30");
  const j2 = (await json(await agir(u.id, "creditos", { delta: 30, motivo: "Compensação de vídeo com defeito" }, { idem: "idem-creditos-0001" }))).dados;
  conferir(j2.repetida === true && j2.auditoria === j.auditoria && (await saldoStudio(u.id)) === saldo0 + 30, "repetir não soma de novo");
  const l = await linha("select motivo, ref, valor_centavos from studio_creditos where user_id = $1 and delta = 30", [u.id]);
  conferir(l.motivo === "ajuste" && l.ref === `admin:${j.auditoria}` && l.valor_centavos === null, "linha de ajuste com a referência da auditoria e sem valor (não vira receita)");
  const direto = (await linha("select admin_ajustar_creditos_studio($1, $2, 30) r", [j.auditoria, u.id])).r;
  conferir(direto.repetida === true && direto.saldo === saldo0 + 30 && (await saldoStudio(u.id)) === saldo0 + 30, "a mesma auditoria de novo no banco: devolve o resultado gravado, sem somar");
  const menos = (await json(await agir(u.id, "creditos", { delta: -10, motivo: "Crédito dado a mais" }))).dados;
  conferir(menos.saldo === saldo0 + 20 && (await saldoStudio(u.id)) === saldo0 + 20, "tira 10");
  const demais = await agir(u.id, "creditos", { delta: -(saldo0 + 21), motivo: "Tirar a mais" });
  const ed = await erroDe(demais);
  conferir(demais.status === 409 && ed.codigo === "saldo_insuficiente" && ed.mensagem === "O saldo de créditos não pode ficar negativo." && (await saldoStudio(u.id)) === saldo0 + 20, "não deixa o saldo negativo");
  for (const delta of [0, 1001, -1001, 2.5, "5", null]) {
    const r = await agir(u.id, "creditos", { delta, motivo: "Valor inválido" });
    conferir(r.status === 400 && (await erroDe(r)).codigo === "invalido", `delta ${JSON.stringify(delta)} → ${r.status}`);
  }
  const ri = await agir(CONTA_INEXISTENTE, "creditos", { delta: 5, motivo: "Conta que não existe" });
  conferir(ri.status === 404 && (await erroDe(ri)).codigo === "nao_encontrado", `conta inexistente → ${ri.status}`);
  conferir((await saldoStudio(u.id)) === saldo0 + 20, "as recusas não mexeram no saldo");
  // Mesmo com a linha reaberta à força (o que a guarda nunca faz depois do efeito), a ref admin:<id> barra o segundo crédito.
  await sim.sql("update admin_auditoria set status = null, resultado = null, fechado_em = null where id = $1", [j.auditoria]);
  const forcado = await sim.sql("select admin_ajustar_creditos_studio($1, $2, 30)", [j.auditoria, u.id]).then(() => "passou", () => "recusou");
  conferir(forcado === "recusou" && (await saldoStudio(u.id)) === saldo0 + 20, "a referência única não deixa creditar duas vezes pela mesma auditoria");
});

t.cenario("cancelar cartão: cancela no Mercado Pago, marca e aguenta a falha", async () => {
  await limparAuditoria();
  const motivo = "Pedido do cliente";
  const noMp = async (id) => (await sim.controle("/mp/assinaturas")).find((x) => x.id === id)?.status;
  const statusLocal = async (id) => (await linha("select status from assinaturas_mp where preapproval_id = $1", [id]))?.status;
  const u = await novaConta("Cancela Admin");
  const c = await checkoutCartao(u, { plano: "pro", ciclo: "mensal" });
  await sim.mudarAssinatura(c.id, "autorizar");
  conferir((await linha("select plan, provider_subscription_id p from subscriptions where user_id = $1", [u.id])).p === c.id, "Pro no cartão autorizado");

  await sim.falhasMp({ "PUT /preapproval": 500 });
  const falha = await agir(u.id, "cancelar-cartao", { produto: "chat", motivo }, { idem: "idem-cancelar-0001" });
  conferir(falha.status === 502 && (await json(falha)).erro.codigo === "mercadopago", `MP fora → ${falha.status}`);
  conferir((await statusLocal(c.id)) !== "cancelled" && (await noMp(c.id)) === "authorized", "nada marcado como cancelado");
  conferir(Number((await linha("select status from admin_auditoria where idempotencia = 'idem-cancelar-0001'")).status) === 502, "a auditoria fecha com 502");
  await sim.falhasMp({});
  const ok = await agir(u.id, "cancelar-cartao", { produto: "chat", motivo }, { idem: "idem-cancelar-0001" });
  const jo = (await json(ok)).dados;
  conferir(ok.status === 200 && jo.canceladas.length === 1 && jo.canceladas[0] === c.id && jo.repetida === false, "nova tentativa com a mesma chave funciona");
  conferir(Number((await linha("select tentativas from admin_auditoria where id = $1", [jo.auditoria])).tentativas) === 2, "a auditoria conta as duas tentativas na mesma linha");
  conferir((await noMp(c.id)) === "cancelled" && (await statusLocal(c.id)) === "cancelled", "cancelada no MP e marcada na Aura");
  await sim.esperarAte(async () => (await linha("select plan from subscriptions where user_id = $1", [u.id])).plan === "free");
  conferir(true, "o aviso do MP volta a conta ao grátis (regra do aviso)");
  const rep = (await json(await agir(u.id, "cancelar-cartao", { produto: "chat", motivo }, { idem: "idem-cancelar-0001" }))).dados;
  conferir(rep.repetida === true && rep.canceladas[0] === c.id, "a mesma chave de novo: a mesma resposta, marcada repetida");
  const deNovo = await agir(u.id, "cancelar-cartao", { produto: "chat", motivo });
  const en = await erroDe(deNovo);
  conferir(deNovo.status === 409 && en.codigo === "sem_assinatura" && en.mensagem === "Esta conta não tem assinatura no cartão para cancelar.", `de novo, com outra chave → ${deNovo.status} ${en.codigo}`);

  const semCartao = await novaConta("Sem Cartao Cancela");
  const rs = await agir(semCartao.id, "cancelar-cartao", { produto: "chat", motivo });
  conferir(rs.status === 409 && (await erroDe(rs)).codigo === "sem_assinatura", `conta sem cartão → ${rs.status}`);
  const ri = await agir(CONTA_INEXISTENTE, "cancelar-cartao", { produto: "chat", motivo });
  conferir(ri.status === 404 && (await erroDe(ri)).codigo === "nao_encontrado", `conta inexistente → ${ri.status}`);
  const rp = await agir(semCartao.id, "cancelar-cartao", { produto: "outro", motivo });
  conferir(rp.status === 400, `produto "outro" → ${rp.status}`);

  // Produto "studio" não cancela a assinatura do chat; o combinado antigo (fora de venda, direto no banco) cai pelo Studio,
  // e o MP falso não conhecê-lo (404) não é erro: cancelarAssinatura ignora a que não existe.
  const d = await novaConta("Studio Nao Cancela Chat");
  const cd = await checkoutCartao(d, { plano: "pro", ciclo: "mensal" });
  await sim.mudarAssinatura(cd.id, "autorizar");
  const rd = await agir(d.id, "cancelar-cartao", { produto: "studio", motivo });
  conferir(rd.status === 409 && (await erroDe(rd)).codigo === "sem_assinatura" && (await noMp(cd.id)) === "authorized", `Studio sem assinatura → ${rd.status}; o cartão do chat segue autorizado`);
  const combo = `combo-antigo-${Date.now()}`;
  await sim.sql("insert into assinaturas_mp (preapproval_id, user_id, produto, status) values ($1, $2, 'combo', 'authorized')", [combo, d.id]);
  const rcb = await agir(d.id, "cancelar-cartao", { produto: "studio", motivo });
  const jcb = (await json(rcb)).dados;
  conferir(rcb.status === 200 && jcb.canceladas.length === 1 && jcb.canceladas[0] === combo && (await statusLocal(combo)) === "cancelled" && (await noMp(cd.id)) === "authorized", "o combinado cai pelo Studio; o cartão do chat segue autorizado");
});

t.cenario("cancelar cartão: falha no meio de duas assinaturas; a nova tentativa termina e responde com as duas", async () => {
  await limparAuditoria();
  const motivo = "Pedido do cliente";
  const u = await novaConta("Cancela Duas");
  const c = await checkoutCartao(u, { plano: "pro", ciclo: "mensal" });
  await sim.mudarAssinatura(c.id, "autorizar");
  // Um combinado antigo (mais velho, então é cancelado primeiro); o MP falso não o conhece: cancelar não precisa do PUT.
  const combo = `combo-velho-${Date.now()}`;
  await sim.sql("insert into assinaturas_mp (preapproval_id, user_id, produto, status, created_at) values ($1, $2, 'combo', 'authorized', now() - interval '1 day')", [combo, u.id]);
  await sim.falhasMp({ "PUT /preapproval": 500 });
  const idem = `idem-duas-${Date.now()}`;
  const falha = await agir(u.id, "cancelar-cartao", { produto: "chat", motivo }, { idem });
  const ef = await erroDe(falha);
  const status = async (id) => (await linha("select status from assinaturas_mp where preapproval_id = $1", [id])).status;
  conferir(falha.status === 502 && (await status(combo)) === "cancelled" && (await status(c.id)) !== "cancelled", "o MP falhou na segunda: a primeira ficou marcada, a segunda não");
  conferir(ef.codigo === "mercadopago" && ef.mensagem === "Parte das assinaturas foi cancelada; tente de novo para terminar." && !("canceladas" in ef), "a resposta avisa que parte foi cancelada");
  const aud = await linha("select status, resultado from admin_auditoria where idempotencia = $1", [idem]);
  conferir(
    Number(aud.status) === 502 && aud.resultado?.erro === "mercadopago" && JSON.stringify(aud.resultado?.canceladas) === JSON.stringify([combo]),
    `a auditoria do 502 guarda as já canceladas: ${JSON.stringify(aud.resultado)}`,
  );
  await sim.falhasMp({});
  const ok = await agir(u.id, "cancelar-cartao", { produto: "chat", motivo }, { idem });
  const jo = (await json(ok)).dados;
  conferir(ok.status === 200 && jo.canceladas.length === 2 && jo.canceladas[0] === combo && jo.canceladas[1] === c.id && (await status(c.id)) === "cancelled", `a nova tentativa cancela o resto e responde com as duas (${jo.canceladas?.length})`);
});

t.cenario("rajada: 25 ações ao mesmo tempo com limite de 20 por hora", async () => {
  await limparAuditoria();
  const u = await novaConta("Rajada");
  const saldo0 = await saldoStudio(u.id);
  const r = await Promise.all(Array.from({ length: 25 }, (_, i) => agir(u.id, "creditos", { delta: 1, motivo: "Teste de rajada" }, { chave: SEGREDOS.adminChaveLimite, idem: `idem-rajada-${i}-${Date.now()}` })));
  const ok = r.filter((x) => x.status === 200).length;
  conferir(ok === 20 && r.filter((x) => x.status === 429).length === 5, `passaram ${ok} de 25`);
  conferir((await saldoStudio(u.id)) === saldo0 + 20, "o saldo subiu exatamente 20");
  conferir((await linha("select count(*)::int n from admin_auditoria where chave_id = 'limite' and tipo = 'acao'")).n === 20, "a auditoria tem 20 linhas: a recusada pelo limite não grava");
});

t.cenario("ações: navegador não chama as funções nem lê os cartões cancelados", async () => {
  const u = await novaConta("Sem acesso acoes");
  const chamadas = [
    ["admin_estender_vencimento", { p_auditoria: 1, p_user: u.id, p_produto: "chat", p_dias: 10 }],
    ["admin_ajustar_creditos_studio", { p_auditoria: 1, p_user: u.id, p_delta: 1000 }],
    ["admin_marcar_cartao_cancelado", { p_auditoria: 1, p_user: u.id, p_preapproval: "x", p_produto: "plano" }],
    ["admin_acao_travar", { p_auditoria: 1, p_acao: "creditos", p_user: u.id, p_pedido: { delta: 1000 } }],
  ];
  for (const [quem, jwt] of [["anon", undefined], ["conta", u.jwt]]) {
    for (const [fn, corpo] of chamadas) {
      const r = await sim.rest(`/rpc/${fn}`, { jwt, metodo: "POST", json: corpo });
      conferir(negado(r), `${quem}: ${fn} → ${r.status}`);
    }
    const tabela = await sim.rest("/admin_cartoes_cancelados?select=*", { jwt });
    conferir(tabela.status === 401 || tabela.status === 403, `${quem}: GET /rest/v1/admin_cartoes_cancelados → ${tabela.status}`);
  }
});

await t.rodar();
