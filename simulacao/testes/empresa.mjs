/**
 * Área: central da empresa (2.17.0). Configurar perfil, cadastrar, movimento mexe no estoque, nota fiscal,
 * avisos automáticos, limpeza de campos, equipe compartilhada e quem só vê a própria unidade.
 */
import { area, conferir, sim, novaConta, pedir, json, linha, hoje } from "./base.mjs";

const t = area("empresa");
const post = async (u, corpo) => { const r = await pedir(u, "/api/empresa", { json: corpo }); return { status: r.status, j: await json(r) }; };
const ler = async (u) => json(await pedir(u, "/api/empresa"));
const diaMais = (n) => new Date(Date.now() + n * 86_400_000).toISOString().slice(0, 10);

t.cenario("conta pessoal: perfil comércio, estoque com movimento, nota fiscal e avisos", async () => {
  const u = await novaConta("Loja Teste");
  const g0 = await ler(u);
  conferir(g0.config === null && g0.espaco === "pessoal" && g0.gestor, "começa sem configuração");
  const c = await post(u, { acao: "configurar", perfil: "comercio" });
  conferir(c.status === 200 && c.j.config.setores.includes("estoque"), `perfil comércio liga o estoque (${c.status})`);
  const p = await post(u, { acao: "criar", setor: "estoque", tipo: "produto", dados: { nome: "Cabo 6mm", codigo: "C6", quantidade: "10", minimo: 5, custo: "12,50", lixo: "x" } });
  conferir(p.status === 200 && p.j.registros[0].dados.custo === 12.5 && !("lixo" in p.j.registros[0].dados), "número com vírgula vira número; campo estranho some");
  const ruim = await post(u, { acao: "criar", setor: "estoque", tipo: "produto", dados: { codigo: "sem nome" } });
  conferir(ruim.status === 400, `sem o campo obrigatório → ${ruim.status}`);
  await post(u, { acao: "criar", setor: "estoque", tipo: "movimento", dados: { produto: "cabo 6MM", tipo: "Saída", quantidade: 7 } });
  let prod = (await ler(u)).registros.find((r) => r.tipo === "produto");
  conferir(prod.dados.quantidade === 3, `saída de 7 → quantidade ${prod.dados.quantidade}`);
  const g = await ler(u);
  conferir(g.avisos.some((a) => a.setor === "estoque" && /abaixo do mínimo/.test(a.texto)), "aviso de estoque abaixo do mínimo");
  const n = await post(u, { acao: "nota", itens: [{ nome: "Cabo 6mm", codigo: "C6", quantidade: 20, custo: 11 }, { nome: "Disjuntor 40A", codigo: "D40", quantidade: 4, custo: 30 }] });
  prod = (await ler(u)).registros.find((r) => r.tipo === "produto" && r.dados.codigo === "C6");
  const novo = (await ler(u)).registros.find((r) => r.tipo === "produto" && r.dados.codigo === "D40");
  conferir(n.status === 200 && n.j.novos === 1 && prod.dados.quantidade === 23 && prod.dados.custo === 11 && novo?.dados.quantidade === 4, `nota: soma no existente (${prod.dados.quantidade}) e cria o novo`);
  // Financeiro e vendas: avisos de vencimento e contato.
  await post(u, { acao: "criar", setor: "financeiro", tipo: "lancamento", dados: { descricao: "Aluguel", tipo: "A pagar", valor: 2000, vencimento: diaMais(-2), status: "Em aberto" } });
  await post(u, { acao: "criar", setor: "vendas", tipo: "contato", dados: { nome: "Cliente X", etapa: "Proposta enviada", valor: 5000, proximo_contato: hoje() } });
  const a = (await ler(u)).avisos;
  conferir(a.some((x) => x.setor === "financeiro" && x.nivel === "alerta") && a.some((x) => x.setor === "vendas" && /chamar hoje/.test(x.texto)), `avisos de conta vencida e contato de hoje (${a.length} avisos)`);
  // Outra conta não vê nada disso.
  const outra = await novaConta("Outra Loja");
  const go = await ler(outra);
  const ap = await post(outra, { acao: "apagar", id: prod.id });
  conferir(go.registros.length === 0 && ap.status === 404, `outra conta: 0 registros, apagar o de outro → ${ap.status}`);
});

t.cenario("rede de franquias: equipe usa a mesma central e o franqueado só vê a unidade dele", async () => {
  const g = await novaConta("Franqueadora");
  const f = await novaConta("Franqueado Centro");
  const eq = await linha("insert into equipes (dono, nome, assentos) values ($1, 'Rede Teste', 5) returning id", [g.id]);
  await sim.sql("insert into equipe_membros (equipe_id, user_id, email, papel, status) values ($1, $2, $3, 'gestor', 'ativo'), ($1, $4, $5, 'membro', 'ativo')", [eq.id, g.id, g.email, f.id, f.email]);
  const nf = await post(f, { acao: "configurar", perfil: "franquias" });
  conferir(nf.status === 403, `membro não configura → ${nf.status}`);
  const c = await post(g, { acao: "configurar", perfil: "franquias", restricoes: { [f.email.toUpperCase()]: "Centro" } });
  conferir(c.status === 200 && c.j.config.setores.includes("unidades") && c.j.config.restricoes[f.email.toLowerCase()] === "Centro", "rede configurada com o franqueado travado na unidade Centro");
  await post(g, { acao: "criar", setor: "unidades", tipo: "unidade", lista: [{ nome: "Centro", meta_mes: 100000, faturamento_mes: 1000 }, { nome: "Norte", meta_mes: 80000, faturamento_mes: 70000 }] });
  await post(g, { acao: "criar", setor: "vendas", tipo: "contato", lista: [{ nome: "Lead Centro", unidade: "Centro" }, { nome: "Lead Norte", unidade: "Norte" }] });
  const vf = await ler(f);
  conferir(vf.unidadeTravada === "Centro" && vf.registros.length === 2 && vf.registros.every((r) => r.unidade === "Centro"), `franqueado vê só Centro (${vf.registros.map((r) => r.dados.nome).join(", ")})`);
  const vg = await ler(g);
  conferir(vg.registros.length === 4, `franqueadora vê tudo (${vg.registros.length})`);
  const criado = await post(f, { acao: "criar", setor: "vendas", tipo: "contato", dados: { nome: "Lead do franqueado", unidade: "Norte" } });
  conferir(criado.status === 200 && criado.j.registros[0].unidade === "Centro", "o que o franqueado cria fica na unidade dele, mesmo pedindo outra");
  const outraUn = await post(f, { acao: "criar", setor: "unidades", tipo: "unidade", dados: { nome: "Sul" } });
  const norte = vg.registros.find((r) => r.dados.nome === "Lead Norte");
  const mexe = await post(f, { acao: "atualizar", id: norte.id, dados: { nome: "invadido" } });
  const apaga = await post(f, { acao: "apagar", id: vf.registros[0].id });
  conferir(outraUn.status === 403 && mexe.status === 404 && apaga.status === 403, `franqueado: criar outra unidade ${outraUn.status}, mexer em Norte ${mexe.status}, apagar ${apaga.status}`);
  conferir(vg.avisos.some((a) => a.setor === "unidades" && /Centro/.test(a.texto)) || new Date().getDate() < 7, "aviso da unidade abaixo do ritmo da meta");
});

t.cenario("formulário do site publicado no Aura Code vira cliente novo em Vendas", async () => {
  const u = await novaConta("Dono do Site");
  const slug = `site-lead-${Date.now().toString(36)}`;
  await sim.sql("insert into code_projetos (user_id, nome, chave, slug, arquivos, publicado, publicado_em) values ($1, 'Padaria Lead', $2, $3, $4, $4, now())", [u.id, `k${Date.now().toString(36)}`, slug, JSON.stringify({ "index.html": "<h1>Oi</h1>" })]);
  const visitante = { ip: sim.novoIp() };
  const antes = await pedir(null, `/api/code/dados/${slug}/contatos`, { json: { nome: "Ana Visitante", telefone: "(21) 90000-0000", mensagem: "Quero orçamento" }, ip: visitante.ip, origem: false });
  conferir(antes.status === 201 && (await ler(u)).registros.length === 0, "sem a central ligada, o formulário salva só no site");
  await post(u, { acao: "configurar", perfil: "servicos" });
  const r = await pedir(null, `/api/code/dados/${slug}/contatos`, { json: { nome: "Bruno Visitante", email: "bruno@exemplo.com", mensagem: "Preciso de 3 bolos" }, ip: visitante.ip, origem: false });
  const v = (await ler(u)).registros.find((x) => x.setor === "vendas");
  conferir(r.status === 201 && v?.dados.nome === "Bruno Visitante" && v.dados.telefone === "bruno@exemplo.com" && v.dados.etapa === "Novo" && /Padaria Lead/.test(v.dados.origem) && /3 bolos/.test(v.dados.obs), `cliente novo em Vendas: ${v?.dados.nome} (${v?.dados.origem})`);
  const sem = await pedir(null, `/api/code/dados/${slug}/votos`, { json: { opcao: "chocolate" }, ip: visitante.ip, origem: false });
  conferir(sem.status === 201 && (await ler(u)).registros.length === 1, "envio sem nome nem contato (ex.: votação) não vira cliente");
});

await t.rodar();
