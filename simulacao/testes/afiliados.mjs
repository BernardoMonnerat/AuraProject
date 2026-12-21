/**
 * Área: afiliados. Entrar no programa, link, conta ligada uma vez só, comissão junto com o pagamento, prazo, repasse,
 * estorno (antes e depois de pagar), autoindicação, equipe grande, pacote avulso, chave Pix e acesso ao painel.
 */
import { area, conferir, sim, novaConta, pedir, json, linha, checkoutPix } from "./base.mjs";

const t = area("afiliados");
const ADMIN = "admin@simulacao.local";
const postar = (u, corpo, extra = {}) => pedir(u, "/api/afiliados", { json: corpo, ...extra });
const comissoes = (id) => sim.sql("select * from afiliado_comissoes where afiliado = $1 order by id", [id]);
let seq = Date.now() % 1e8;

async function afiliado(nome = "Afi") {
  const u = await novaConta(nome);
  const codigo = `af${(seq++).toString(36)}`;
  const r = await postar(u, { acao: "entrar", codigo, aceito: true });
  conferir(r.status === 200, `${nome} entrou no programa (${r.status})`);
  return { ...u, codigo };
}
async function indicado(af, nome = "Indicado", email) {
  const u = await novaConta(nome, email);
  const r = await json(await postar(u, { acao: "ligar" }, { cookie: `${u.cookie}; aura_ref=${af.codigo}` }));
  return { ...u, ligado: r.ligado };
}
const pago = async (p) => Math.round((await sim.controle("/mp/pagamentos")).find((x) => String(x.id) === p.id).transaction_amount * 100);
let adminConta;
async function admin() {
  if (adminConta) return adminConta;
  const ja = await linha("select id from auth.users where email = $1", [ADMIN]);
  if (ja) await sim.apagarUsuario(ja.id);
  return (adminConta = await novaConta("Dono", ADMIN));
}

t.cenario("entrar no programa: código, regras e repetição", async () => {
  const a = await afiliado("Ana");
  const outra = await novaConta("Outra");
  conferir((await postar(outra, { acao: "entrar", codigo: a.codigo, aceito: true })).status === 409, "código de outra pessoa → 409");
  conferir((await postar(outra, { acao: "entrar", codigo: "codigo1", aceito: false })).status === 400, "sem aceitar as regras → 400");
  for (const c of ["abc", "com espaço", "admin", "x".repeat(21)]) conferir((await postar(outra, { acao: "entrar", codigo: c, aceito: true })).status === 400, `código "${c.slice(0, 12)}" → 400`);
  await postar(a, { acao: "entrar", codigo: "outrocodigo9", aceito: true });
  conferir((await linha("select codigo from afiliados where user_id = $1", [a.id])).codigo === a.codigo, "entrar de novo não troca o código");
  conferir((await pedir(null, "/api/afiliados")).status === 401, "sem conta → 401");
  const ip = sim.novoIp();
  for (let i = 0; i < 3; i++) await pedir(null, "/api/afiliado-clique", { json: { codigo: a.codigo }, ip });
  await pedir(null, "/api/afiliado-clique", { json: { codigo: a.codigo } });
  conferir((await json(await pedir(a, "/api/afiliados"))).cliques === 2, "visitas: a mesma pessoa conta uma vez no dia");
});

t.cenario("comissão nasce com o pagamento, uma vez só, e respeita o prazo", async () => {
  const a = await afiliado("Beto");
  const b = await indicado(a);
  conferir(b.ligado, "conta nova ligada ao afiliado");
  const outro = await afiliado("Rival");
  await postar(b, { acao: "ligar" }, { cookie: `${b.cookie}; aura_ref=${outro.codigo}` });
  conferir((await linha("select afiliado from afiliado_indicacoes where indicado = $1", [b.id])).afiliado === a.id, "outro link depois não troca o afiliado");
  const p = await checkoutPix(b, { plano: "pro", ciclo: "mensal" });
  const total = await pago(p);
  let c = await comissoes(a.id);
  conferir(c.length === 1 && c[0].centavos === Math.floor(total / 10) && c[0].status === "pendente", `R$ ${total / 100} → comissão R$ ${c[0]?.centavos / 100}`);
  await sim.aprovarPagamento(p.id);
  conferir((await comissoes(a.id)).length === 1, "aviso repetido não paga duas vezes");
  const r = await json(await pedir(a, "/api/afiliados"));
  conferir(r.aguardando === c[0].centavos && r.liberado === 0 && r.clientes === 1 && r.cadastros === 1, "painel do afiliado: aguardando o prazo");
  conferir(!JSON.stringify(r).includes(b.id) && !JSON.stringify(r).includes(b.email), "o afiliado não vê quem comprou");
  await checkoutPix(b, { plano: "pro", ciclo: "mensal" });
  conferir((await comissoes(a.id)).length === 2, "renovação dentro de 12 meses gera comissão");
  await sim.sql("update afiliado_comissoes set created_at = created_at - interval '13 months' where afiliado = $1", [a.id]);
  await checkoutPix(b, { plano: "pro", ciclo: "mensal" });
  conferir((await comissoes(a.id)).length === 2, "depois de 12 meses não gera mais");
});

t.cenario("comissão direto no checkout, anual, equipe grande e pacote avulso", async () => {
  const a = await afiliado("Caio");
  const b = await novaConta("Direto");
  const p = await checkoutPix({ ...b, cookie: `${b.cookie}; aura_ref=${a.codigo}` }, { plano: "pro", ciclo: "anual" });
  const total = await pago(p);
  conferir((await comissoes(a.id))[0]?.centavos === Math.floor(total / 10), `anual: 10% de R$ ${total / 100}`);
  await checkoutPix(b, { produto: "pacote" });
  conferir((await comissoes(a.id)).length === 1, "pacote avulso não gera comissão");
  const g = await indicado(a, "Empresa");
  const pg = await checkoutPix(g, { plano: "business", ciclo: "mensal", assentos: 10 });
  const tg = await pago(pg);
  conferir((await comissoes(a.id))[1]?.centavos === Math.floor((tg * 5) / 100), `equipe de 10: 5% de R$ ${tg / 100}`);
});

t.cenario("não vale para si mesmo, conta antiga, cliente antigo nem afiliado bloqueado", async () => {
  const a = await afiliado("Duda");
  const eu = await json(await postar(a, { acao: "ligar" }, { cookie: `${a.cookie}; aura_ref=${a.codigo}` }));
  conferir(eu.ligado === false, "o próprio link não liga");
  const gemeo = await indicado(a, "Gemeo", a.email.replace("@", "+2@"));
  await checkoutPix(gemeo, { plano: "pro", ciclo: "mensal" });
  conferir((await comissoes(a.id)).length === 0, "mesma pessoa com outro e-mail (+2): sem comissão, e o plano entra");
  conferir((await linha("select plan from subscriptions where user_id = $1", [gemeo.id])).plan === "pro", "a compra dela vale normalmente");
  const cliente = await novaConta("Cliente");
  await checkoutPix(cliente, { plano: "pro", ciclo: "mensal" });
  conferir((await json(await postar(cliente, { acao: "ligar" }, { cookie: `${cliente.cookie}; aura_ref=${a.codigo}` }))).ligado === false, "quem já era cliente não liga");
  const velha = await novaConta("Velha");
  await sim.sql("update auth.users set created_at = now() - interval '40 days' where id = $1", [velha.id]);
  conferir((await json(await postar(velha, { acao: "ligar" }, { cookie: `${velha.cookie}; aura_ref=${a.codigo}` }))).ligado === false, "conta de 40 dias não liga");
  const c = await indicado(a, "Depois");
  await sim.sql("update afiliados set status = 'bloqueado' where user_id = $1", [a.id]);
  await checkoutPix(c, { plano: "pro", ciclo: "mensal" });
  conferir((await comissoes(a.id)).length === 0, "afiliado bloqueado não recebe");
});

t.cenario("repasse e estorno, antes e depois de pagar", async () => {
  const d = await admin();
  const painel = (corpo) => pedir(d, "/api/afiliados/painel", corpo ? { json: corpo } : {});
  const a = await afiliado("Eva");
  const b = await indicado(a, "B");
  const c = await indicado(a, "C");
  const pb = await checkoutPix(b, { plano: "pro", ciclo: "anual" });
  const pc = await checkoutPix(c, { plano: "pro", ciclo: "anual" });
  await sim.mudarPagamento(pc.id, "estornar");
  let l = await comissoes(a.id);
  conferir(l[0].status === "pendente" && l[1].status === "cancelada", "devolvido antes do repasse → cancelada");
  conferir((await painel({ acao: "pago", id: a.id, total: l[0].centavos })).status === 409, "dentro do prazo não dá para marcar como pago");
  await sim.sql("update afiliado_comissoes set libera_em = now() - interval '1 minute' where afiliado = $1", [a.id]);
  conferir((await painel({ acao: "pago", id: a.id, total: 1 })).status === 409, "total diferente do da tela → 409");
  const dois = await Promise.all([1, 2].map(() => painel({ acao: "pago", id: a.id, total: l[0].centavos })));
  conferir(dois.map((r) => r.status).sort().join() === "200,409", `dois cliques ao mesmo tempo: ${dois.map((r) => r.status).join(" e ")}`);
  await sim.mudarPagamento(pb.id, "estornar");
  await sim.mudarPagamento(pb.id, "estornar");
  l = await comissoes(a.id);
  const saldo = await json(await pedir(a, "/api/afiliados"));
  conferir(l.length === 3 && l[2].centavos === -l[0].centavos && saldo.liberado === -l[0].centavos, "devolvido depois do repasse → desconto no próximo, uma vez só");
  const g = await json(await painel());
  conferir(g.afiliados.find((x) => x.id === a.id)?.liberado === -l[0].centavos, "o painel do dono mostra o mesmo saldo");
});

t.cenario("chave Pix conferida e painel só para o dono", async () => {
  const a = await afiliado("Fabi");
  for (const [tipo, chave, ok] of [["cpf", "529.982.247-25", 1], ["cpf", "111.111.111-11", 0], ["cpf", "529.982.247-24", 0], ["cnpj", "11.222.333/0001-81", 1], ["cnpj", "11.222.333/0001-80", 0], ["telefone", "(21) 98888-7777", 1], ["telefone", "123", 0], ["email", "a@b.com", 1], ["aleatoria", "123e4567-e89b-42d3-a456-426614174000", 1], ["aleatoria", "abc", 0]]) {
    const r = await postar(a, { acao: "pix", tipo, chave });
    conferir(r.status === (ok ? 200 : 400), `${tipo} ${chave} → ${r.status}`);
  }
  const r = await json(await pedir(a, "/api/afiliados"));
  conferir(r.pix.fim === "4000" && !JSON.stringify(r).includes("426614174000"), "a tela recebe só o fim da chave");
  conferir((await pedir(a, "/api/afiliados/painel")).status === 403, "painel com conta comum → 403");
  conferir((await pedir(a, "/api/afiliados/painel", { json: { acao: "pago", id: a.id, total: 0 } })).status === 403, "marcar como pago com conta comum → 403");
  for (const tab of ["afiliados", "afiliado_indicacoes", "afiliado_comissoes"]) {
    const l = await sim.rest(`/${tab}?select=*`, { jwt: a.jwt });
    conferir(l.status !== 200, `${tab} direto no banco → ${l.status}`);
  }
  const f = await sim.rest("/rpc/pagar_afiliado", { jwt: a.jwt, metodo: "POST", json: { p_afiliado: a.id, p_total: 0, p_minimo: 0 } });
  conferir(f.status !== 200, `pagar_afiliado pelo navegador → ${f.status}`);
});

t.cenario("modelos: valor fixo, híbrido, cupom, valores do painel e ranking", async () => {
  const a = await afiliado("Gil");
  conferir((await postar(a, { acao: "modelo", modelo: "hibrido" })).status === 403, "híbrido sem aprovação → 403");
  conferir((await postar(a, { acao: "modelo", modelo: "cpa" })).status === 200, "escolheu valor fixo");
  const b = await indicado(a, "Fixo");
  await checkoutPix(b, { plano: "pro", ciclo: "mensal" });
  let c = await comissoes(a.id);
  conferir(c.length === 1 && c[0].centavos === 3000 && c[0].tipo === "cpa", `Pro: valor fixo R$ ${c[0]?.centavos / 100} (${c[0]?.tipo})`);
  await checkoutPix(b, { plano: "pro", ciclo: "mensal" });
  conferir((await comissoes(a.id)).length === 1, "renovação no valor fixo não paga de novo");
  const eq = await indicado(a, "Equipe");
  await checkoutPix(eq, { plano: "business", ciclo: "mensal", assentos: 2 });
  c = await comissoes(a.id);
  conferir(c[1]?.centavos === 10000, `Business com 2 pessoas: R$ ${c[1]?.centavos / 100} (R$ 50 por pessoa)`);

  // Valores mudados no painel (tabela afiliado_regras) valem para os próximos pagamentos.
  await sim.sql("update afiliado_regras set cpa_centavos = 4000 where plano = 'pro'");
  const d = await indicado(a, "Novo valor");
  await checkoutPix(d, { plano: "pro", ciclo: "mensal" });
  conferir((await comissoes(a.id))[2]?.centavos === 4000, "valor fixo novo do painel aplicado");
  await sim.sql("update afiliado_regras set cpa_centavos = 3000 where plano = 'pro'");

  await sim.sql("update afiliados set hibrido_aprovado = true where user_id = $1", [a.id]);
  conferir((await postar(a, { acao: "modelo", modelo: "hibrido" })).status === 200, "aprovado: pode escolher o híbrido");
  const h = await indicado(a, "Hibrido");
  const ph = await checkoutPix(h, { plano: "pro", ciclo: "mensal" });
  const th = await pago(ph);
  conferir((await comissoes(a.id))[3]?.centavos === 1500 + Math.floor((th * 5) / 100), `híbrido: R$ 15 + 5% de R$ ${th / 100}`);

  // Cupom: o escolhido e o próprio código em maiúsculas valem sem o link; cupom que não existe volta 400.
  const cupom = `CUP${(seq++).toString(36).toUpperCase()}`;
  conferir((await postar(a, { acao: "cupom", cupom })).status === 200, `cupom ${cupom} salvo`);
  const outro = await afiliado("Outro");
  conferir((await postar(outro, { acao: "cupom", cupom })).status === 409, "o mesmo cupom para outra pessoa → 409");
  conferir((await postar(outro, { acao: "cupom", cupom: a.codigo.toUpperCase() })).status === 409, "cupom igual ao código de outra pessoa → 409");
  const semLink = await novaConta("Cupom");
  conferir((await checkoutPix(semLink, { plano: "pro", ciclo: "mensal", cupom: "NAOEXISTE1" }, { aprovar: false })).status === 400, "cupom que não existe → 400");
  await checkoutPix(semLink, { plano: "pro", ciclo: "mensal", cupom });
  const ind = await linha("select afiliado, via from afiliado_indicacoes where indicado = $1", [semLink.id]);
  conferir(ind?.afiliado === a.id && ind?.via === "cupom", "comprou com cupom, sem link: conta para o afiliado");
  const pelaSigla = await novaConta("Sigla");
  await checkoutPix(pelaSigla, { plano: "pro", ciclo: "mensal", cupom: outro.codigo.toUpperCase() });
  conferir((await linha("select afiliado from afiliado_indicacoes where indicado = $1", [pelaSigla.id]))?.afiliado === outro.id, "o código em maiúsculas também vale como cupom");

  const r = await json(await pedir(a, "/api/afiliados"));
  conferir(r.cupom === cupom && r.modelo === "hibrido" && r.ranking.some((x) => x.eu && x.assinantes >= 5), `ranking do mês: ${JSON.stringify(r.ranking.find((x) => x.eu))}`);
  const regras = await sim.rest("/afiliado_regras?select=*", { jwt: a.jwt });
  conferir(regras.status !== 200, `afiliado_regras direto no banco → ${regras.status}`);
});

t.cenario("antifraude: mesmo aparelho do afiliado e muitas contas do mesmo aparelho", async () => {
  const a = await afiliado("Hugo");
  const ipA = sim.novoIp();
  await pedir(a, "/api/afiliados", { ip: ipA }); // guarda o aparelho do afiliado
  await sim.sql("update afiliados set aparelho = null where user_id = $1", [a.id]);
  await pedir(a, "/api/afiliados", { ip: ipA });
  const mesmo = await novaConta("Mesmo aparelho");
  const r = await json(await postar(mesmo, { acao: "ligar" }, { cookie: `${mesmo.cookie}; aura_ref=${a.codigo}`, ip: ipA }));
  conferir(r.ligado === false, "conta criada no aparelho do afiliado não liga");
  const ipB = sim.novoIp();
  const ligados = [];
  for (let i = 0; i < 5; i++) {
    const u = await novaConta(`Lote ${i}`);
    ligados.push((await json(await postar(u, { acao: "ligar" }, { cookie: `${u.cookie}; aura_ref=${a.codigo}`, ip: ipB }))).ligado);
  }
  conferir(ligados.filter(Boolean).length === 3, `5 contas do mesmo aparelho no dia: ${ligados.filter(Boolean).length} contam`);
  const s = await linha("select suspeito, motivo_suspeita from afiliados where user_id = $1", [a.id]);
  conferir(s.suspeito === true, `afiliado marcado como suspeito (${s.motivo_suspeita})`);
  conferir(!!(await linha("select codigo from afiliado_alertas where user_id = $1", [a.id])), "aparece nos alertas do painel");
});

await t.rodar();
