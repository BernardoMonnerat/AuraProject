/**
 * Área 5: equipe do Business. Convidar, aceitar, lugares (também com convites ao mesmo tempo), convite vencido,
 * convidar de novo, membro herda e perde o plano, remover.
 */
import { area, conferir, nota, sim, novaConta, pedir, json, chat, linha, definirPlano, checkoutPix } from "./base.mjs";

const t = area("equipe");
const convidar = (gestor, email) => pedir(gestor, "/api/equipe", { ip: sim.novoIp(), json: { acao: "convidar", email } });
const aceitar = (u, token) => pedir(u, "/api/equipe/aceitar", { ip: sim.novoIp(), json: { token } });
const tokenDe = (link) => link.split("/convite/")[1];
const planoUso = async (u) => (await json(await pedir(u, "/api/uso"))).plano;
const novoEmail = (nome) => `${nome}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}@simulacao.local`;

async function gestorBusiness(nome, assentos) {
  const g = await novaConta(nome);
  const p = await checkoutPix(g, { plano: "business", ciclo: "mensal", assentos });
  if (p.aviso?.status !== 200) throw new Error("Business não ativou");
  return g;
}

// ------------------------------------------------------------------------------------------------
t.cenario("convidar e aceitar: lugares, e-mail certo, membro herda o Business", async () => {
  const g = await gestorBusiness("Gestora Ana", 3);
  const e1 = novoEmail("membro1");
  const e2 = novoEmail("membro2");
  const c1 = await convidar(g, e1);
  const j1 = await json(c1);
  conferir(c1.status === 200 && j1.link.includes("/convite/") && j1.diasValidade === 7, `convite 1 → ${c1.status}, vale ${j1.diasValidade} dias`);
  const rep = await convidar(g, e1.toUpperCase());
  conferir(rep.status === 409 && (await json(rep)).erro === "ja_convidado", `mesmo e-mail (maiúsculas) de novo → ${rep.status}`);
  const c2 = await convidar(g, e2);
  const c3 = await convidar(g, novoEmail("membro3"));
  conferir(c2.status === 200 && c3.status === 409 && (await json(c3)).erro === "lugares", `3 lugares (gestora + 2): 2º convite ${c2.status}, 3º ${c3.status}`);
  const painel = await json(await pedir(g, "/api/equipe"));
  conferir(painel.papel === "gestor" && painel.equipe.assentos === 3 && painel.equipe.usados === 3, `painel: ${painel.equipe.usados}/${painel.equipe.assentos} lugares`);
  // Aceitar: conta com outro e-mail não aceita.
  const intrusa = await novaConta("Intrusa");
  const ri = await aceitar(intrusa, tokenDe(j1.link));
  conferir(ri.status === 403 && (await json(ri)).erro === "outro_email", `conta com outro e-mail → ${ri.status}`);
  const anon = await aceitar(null, tokenDe(j1.link));
  conferir(anon.status === 401, `sem conta → ${anon.status}`);
  const m1 = await novaConta("Membro Um", e1);
  conferir((await planoUso(m1)) === "free", "antes de aceitar: free");
  const duplo = await Promise.all([aceitar(m1, tokenDe(j1.link)), aceitar(m1, tokenDe(j1.link))]);
  conferir(duplo.filter((r) => r.status === 200).length === 1, `dois cliques ao mesmo tempo → ${duplo.map((r) => r.status).join(", ")} (um aceita)`);
  const linhaM = await linha("select status, user_id, convite_token from equipe_membros where email = $1", [e1]);
  conferir(linhaM.status === "ativo" && linhaM.user_id === m1.id && !linhaM.convite_token, "equipe_membros: ativo, token apagado");
  conferir((await planoUso(m1)) === "business", "membro herda o Business (/api/uso)");
  const top = await chat(m1, { prompt: "Diga oi agora", mode: "claude-sonnet" });
  conferir(top.status === 200, `membro usa IA top → ${top.status}`);
  const vm = await json(await pedir(m1, "/api/equipe"));
  conferir(vm.papel === "membro" && !vm.membros, "membro vê só o nome da equipe");
  const mexe = await pedir(m1, "/api/equipe", { json: { acao: "convidar", email: novoEmail("x") } });
  conferir(mexe.status === 403, `membro tentando convidar → ${mexe.status}`);
  // Já membro de uma equipe não entra em outra.
  const g2 = await gestorBusiness("Gestor Outro", 2);
  const jo = await json(await convidar(g2, e1));
  const ro = await aceitar(m1, tokenDe(jo.link));
  conferir(ro.status === 409 && (await json(ro)).erro === "ja_membro", `membro aceitando convite de outra equipe → ${ro.status}`);
});

// ------------------------------------------------------------------------------------------------
t.cenario("lugares atômicos: 6 convites ao mesmo tempo numa equipe com 2 lugares livres", async () => {
  const g = await gestorBusiness("Gestor Corrida", 3);
  const rs = await Promise.all(Array.from({ length: 6 }, (_, i) => convidar(g, novoEmail(`corrida${i}`))));
  const ok = rs.filter((r) => r.status === 200).length;
  const eq = await linha("select id from equipes where dono = $1", [g.id]);
  const total = await linha("select count(*)::int n from equipe_membros where equipe_id = $1", [eq.id]);
  conferir(ok === 2 && total.n === 3, `${ok} convites aceitos de 6 (${rs.map((r) => r.status).join(", ")}); ${total.n} linhas na equipe`);
});

// ------------------------------------------------------------------------------------------------
t.cenario("convite vencido (> 7 dias): não aceita, libera o lugar, dá para convidar de novo", async () => {
  const g = await gestorBusiness("Gestor Vence", 2);
  const email = novoEmail("vencido");
  const j = await json(await convidar(g, email));
  await sim.sql("update equipe_membros set convite_expira = now() - interval '1 day' where email = $1", [email]);
  const m = await novaConta("Atrasada", email);
  const r = await aceitar(m, tokenDe(j.link));
  conferir(r.status === 410 && (await json(r)).erro === "vencido", `aceitar depois de 8 dias → ${r.status}`);
  const painel = await json(await pedir(g, "/api/equipe"));
  const lin = painel.membros.find((x) => x.email === email);
  conferir(painel.equipe.usados === 1 && lin.vencido && !lin.link, `painel: convite vencido sem link, lugares ${painel.equipe.usados}/2`);
  const outro = await convidar(g, novoEmail("nolugar"));
  conferir(outro.status === 200, `o lugar do vencido ficou livre (outro convite → ${outro.status})`);
  await pedir(g, "/api/equipe", { json: { acao: "remover", id: painel.membros.find((x) => x.email !== email && x.papel !== "gestor")?.id ?? "00000000-0000-0000-0000-000000000000" } });
  const de = await linha("select id from equipe_membros where email = $1", [email]);
  await sim.sql("delete from equipe_membros where equipe_id = (select id from equipes where dono = $1) and email <> $2 and papel <> 'gestor'", [g.id, email]);
  const novo = await convidar(g, email);
  const jn = await json(novo);
  conferir(novo.status === 200 && tokenDe(jn.link) !== tokenDe(j.link), `convidar de novo o mesmo e-mail → ${novo.status}, token novo`);
  conferir((await linha("select id from equipe_membros where email = $1", [email])).id === de.id, "reaproveita a mesma linha");
  const velho = await aceitar(m, tokenDe(j.link));
  conferir(velho.status === 404, `token antigo → ${velho.status}`);
  const ok = await aceitar(m, tokenDe(jn.link));
  conferir(ok.status === 200 && (await planoUso(m)) === "business", `token novo → ${ok.status}, membro com Business`);
  const semData = novoEmail("semdata");
  const tokenSemData = `tokensemdata${Date.now()}${Math.random().toString(36).slice(2, 10)}`; // único: a bateria roda de novo sem zerar o banco
  await sim.sql("insert into equipe_membros (equipe_id, email, convite_token, convite_expira) values ((select id from equipes where dono = $1), $2, $3, null)", [g.id, semData, tokenSemData]);
  const sd = await novaConta("Sem Data", semData);
  const rsd = await aceitar(sd, tokenSemData);
  conferir(rsd.status === 410, `convite sem data de vencimento conta como vencido → ${rsd.status}`);
});

// ------------------------------------------------------------------------------------------------
t.cenario("membro perde o plano: gestor removido do Business (vencido) ou membro removido da equipe", async () => {
  const g = await gestorBusiness("Gestor Perde", 3);
  const e1 = novoEmail("perde1");
  const e2 = novoEmail("perde2");
  const t1 = tokenDe((await json(await convidar(g, e1))).link);
  const t2 = tokenDe((await json(await convidar(g, e2))).link);
  const m1 = await novaConta("Perde Um", e1);
  const m2 = await novaConta("Perde Dois", e2);
  await aceitar(m1, t1);
  await aceitar(m2, t2);
  conferir((await planoUso(m1)) === "business" && (await planoUso(m2)) === "business", "os dois membros com Business");
  // Remover um membro.
  const painel = await json(await pedir(g, "/api/equipe"));
  const id1 = painel.membros.find((x) => x.email === e1).id;
  const outra = await novaConta("Não Gestora");
  const rx = await pedir(outra, "/api/equipe", { json: { acao: "remover", id: id1 } });
  conferir(rx.status === 403 && !!(await linha("select 1 from equipe_membros where id = $1", [id1])), `outra conta removendo → ${rx.status}, membro continua`);
  const r = await pedir(g, "/api/equipe", { json: { acao: "remover", id: id1 } });
  conferir(r.status === 200 && !(await linha("select 1 from equipe_membros where id = $1", [id1])), "gestor removeu o membro");
  conferir((await planoUso(m1)) === "free", "membro removido volta ao grátis");
  const top = await chat(m1, { prompt: "Diga oi agora", mode: "claude-sonnet" });
  conferir(top.status === 403, `e perde as IAs top (${top.status})`);
  const idG = painel.membros.find((x) => x.papel === "gestor").id;
  await pedir(g, "/api/equipe", { json: { acao: "remover", id: idG } });
  conferir(!!(await linha("select 1 from equipe_membros where id = $1", [idG])), "o gestor não remove a si mesmo");
  // Business do gestor vence: o membro que sobrou perde junto (passada a tolerância de 3 dias do Pix).
  await definirPlano(g.id, "business", { dias: -2 });
  conferir((await planoUso(m2)) === "business", "gestor vencido há 2 dias (tolerância): membro ainda Business");
  await definirPlano(g.id, "business", { dias: -4 });
  conferir((await planoUso(g)) === "free" && (await planoUso(m2)) === "free", "vencido há 4 dias: gestor e membro no grátis");
  const cv = await convidar(g, novoEmail("depois"));
  nota(`gestor com Business vencido ainda convida → ${cv.status} (o convidado não ganha nada enquanto o plano não voltar)`);
  // Estorno do Business: membro perde na hora.
  const h = await gestorBusiness("Gestor Estorno", 2);
  const em = novoEmail("estorno");
  const th = tokenDe((await json(await convidar(h, em))).link);
  const mh = await novaConta("Membro Estorno", em);
  await aceitar(mh, th);
  const pid = (await linha("select ultimo_pagamento_id from subscriptions where user_id = $1", [h.id])).ultimo_pagamento_id;
  await sim.mudarPagamento(pid, "estornar");
  conferir((await planoUso(mh)) === "free", "Business estornado → membro no grátis");
});

await t.rodar();
