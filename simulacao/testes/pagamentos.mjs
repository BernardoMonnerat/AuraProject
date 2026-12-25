/**
 * Área 3: pagamentos (Mercado Pago falso). Pix do Pro (mensal/anual), Business com lugares, combinado, Studio avulso e
 * plano do Studio; renovação antes do vencimento, troca de plano recusada, aviso repetido, assinatura do aviso,
 * pagamento que a API não acha, estorno e chargeback, assinatura no cartão (autorizar, renovar, pausar, cancelar),
 * tolerância de vencimento, autoindicação e plano vencido voltando ao grátis no chat e no Studio.
 */
import { SEGREDOS } from "../comum.mjs";
const CRON = SEGREDOS.cron;
import { area, conferir, nota, sim, novaConta, pedir, json, chat, linha, dt, diasAte, isoDaqui, definirPlano, checkoutPix, checkoutCartao, saldoStudio } from "./base.mjs";

const t = area("pagamentos");
const sub = (id) => linha("select plan, status, current_period_end, provider_subscription_id, ultimo_pagamento_id from subscriptions where user_id = $1", [id]);
const studio = (id) => linha("select plano, status, ciclo, combo, current_period_end, proxima_recarga, provider_subscription_id from studio_assinaturas where user_id = $1", [id]);
const creditos = (id) => sim.sql("select delta, motivo, ref, expira_em from studio_creditos where user_id = $1 order by id", [id]);
const pagamentos = (id) => sim.sql("select payment_id, status, produto, premiou_indicacao from pagamentos_mp where user_id = $1 order by created_at", [id]);
const perto = (a, b, horas = 26) => Math.abs(dt(a).getTime() - dt(b).getTime()) < horas * 3_600_000;
const mais = (meses, base = new Date()) => {
  const d = new Date(base);
  d.setMonth(d.getMonth() + meses);
  return d;
};
/** Sonda do plano no chat: escolher uma IA top só passa com Pro/Business valendo. */
async function sondaTop(u) {
  const r = await chat(u, { prompt: "Diga oi agora", mode: "claude-sonnet" });
  return r.status;
}
/** Preços de Natal até 31/12/2026 (lib/natal.ts); depois, os normais. */
const NATAL = Date.now() < Date.parse("2027-01-01T00:00:00-03:00");
/** Studio: liga o perfil (GET /api/studio) com o cookie de indicação, se vier. */
async function abrirStudio(u, indicacao) {
  const r = await pedir(u, "/api/studio", indicacao ? { cookie: `${u.cookie}; aura_ind=${indicacao}` } : {});
  return json(r);
}

// ------------------------------------------------------------------------------------------------
t.cenario("Pix do Pro mensal e anual: plano, vencimento e status do pagamento", async () => {
  for (const [ciclo, meses, valor] of [["mensal", 1, NATAL ? 89.9 : 109.9], ["anual", 12, NATAL ? 1042.8 : 1198.8]]) {
    const u = await novaConta(`Pro ${ciclo}`);
    const p = await checkoutPix(u, { plano: "pro", ciclo }, { aprovar: false });
    const mpPag = (await sim.controle("/mp/pagamentos")).find((x) => String(x.id) === p.id);
    conferir(mpPag.transaction_amount === valor && mpPag.external_reference === `${u.id}|pro|${ciclo}|1`, `Pix ${ciclo}: R$ ${mpPag.transaction_amount}, referência ${mpPag.external_reference}`);
    const st0 = await json(await pedir(u, `/api/checkout/status?id=${p.id}`));
    conferir(st0.status === "pending", "status antes de pagar: pending");
    const outro = await novaConta("Bisbilhoteiro");
    const alheio = await pedir(outro, `/api/checkout/status?id=${p.id}`);
    conferir(alheio.status === 404, `status do Pix de outra conta → ${alheio.status}`);
    const ap = await sim.aprovarPagamento(p.id);
    conferir(ap.aviso.status === 200, "aviso assinado → 200");
    const s = await sub(u.id);
    conferir(s.plan === "pro" && s.status === "active" && s.ultimo_pagamento_id === p.id, `subscriptions: ${s.plan}/${s.status}, pagamento ${s.ultimo_pagamento_id}`);
    conferir(perto(s.current_period_end, mais(meses)), `vence em ~${meses} ${meses === 1 ? "mês" : "meses"} (${diasAte(s.current_period_end).toFixed(1)} dias)`);
    const st1 = await json(await pedir(u, `/api/checkout/status?id=${p.id}`));
    conferir(st1.status === "approved", "status depois: approved");
  }
});

// ------------------------------------------------------------------------------------------------
t.cenario("Business com 3 lugares: valor, equipe criada e gestor ativo", async () => {
  const u = await novaConta("Bruna Business");
  const p = await checkoutPix(u, { plano: "business", ciclo: "mensal", assentos: 3 });
  const mpPag = (await sim.controle("/mp/pagamentos")).find((x) => String(x.id) === p.id);
  conferir(mpPag.transaction_amount === (NATAL ? 413.7 : 509.7), `R$ ${mpPag.transaction_amount} (3 lugares)`);
  const s = await sub(u.id);
  conferir(s.plan === "business" && perto(s.current_period_end, mais(1)), `subscriptions: ${s.plan}, ${diasAte(s.current_period_end).toFixed(1)} dias`);
  const eq = await linha("select id, assentos from equipes where dono = $1", [u.id]);
  const gestor = await linha("select papel, status, email from equipe_membros where equipe_id = $1 and user_id = $2", [eq?.id, u.id]);
  conferir(eq?.assentos === 3 && gestor?.papel === "gestor" && gestor.status === "ativo", `equipe com ${eq?.assentos} lugares, gestor ${gestor?.status}`);
  const menos = await novaConta("Business Barato");
  const pr = await pedir(menos, "/api/checkout", { ip: sim.novoIp(), json: { metodo: "pix", nome: "X", email: menos.email, plano: "business", ciclo: "mensal", assentos: 3 } });
  const id = (await json(pr)).id;
  await sim.aprovarPagamento(id, { transaction_amount: NATAL ? 137.9 : 169.9 });
  const s2 = await sub(menos.id);
  conferir(s2.plan === "free", `pago só 1 lugar para 3 → plano continua ${s2.plan} (valor divergente)`);
});

// ------------------------------------------------------------------------------------------------
t.cenario("combinado Pro + Studio Criador, pacote avulso do Studio e plano do Studio (mensal e anual)", async () => {
  const c = await novaConta("Cora Combo");
  const pc = await checkoutPix(c, { produto: "studio", plano: "combo" });
  conferir(pc.aviso?.status === 200, `combinado pago (R$ ${(await sim.controle("/mp/pagamentos")).find((x) => String(x.id) === pc.id).transaction_amount})`);
  const sc = await sub(c.id);
  const st = await studio(c.id);
  const cr = await creditos(c.id);
  conferir(sc.plan === "pro" && perto(sc.current_period_end, mais(1)), `chat: ${sc.plan} por ~1 mês`);
  conferir(st.plano === "studio-criador" && st.combo && st.status === "active" && perto(st.current_period_end, mais(1)), `Studio: ${st.plano}, combo=${st.combo}`);
  conferir(cr.length === 1 && cr[0].delta === 130 && cr[0].motivo === "plano" && Math.round(diasAte(cr[0].expira_em)) === 60, `créditos: +${cr[0]?.delta} (${cr[0]?.motivo}), vencem em ${Math.round(diasAte(cr[0]?.expira_em))} dias`);

  const a = await novaConta("Avulso Studio");
  const pa = await checkoutPix(a, { produto: "studio", plano: "studio-pacote" });
  const ca = await creditos(a.id);
  conferir(pa.aviso?.status === 200 && ca.length === 1 && ca[0].delta === 30 && ca[0].motivo === "pacote" && !ca[0].expira_em, `pacote avulso: +${ca[0]?.delta} (${ca[0]?.motivo}, não vence)`);
  conferir(!(await studio(a.id)), "pacote não cria assinatura do Studio");

  const m = await novaConta("Studio Mensal");
  await checkoutPix(m, { produto: "studio", plano: "studio-start", ciclo: "mensal" });
  const sm = await studio(m.id);
  conferir(sm.plano === "studio-start" && sm.ciclo === "mensal" && !sm.proxima_recarga && (await saldoStudio(m.id)) === 50, `Studio Start mensal: ${sm.plano}/${sm.ciclo}, saldo ${await saldoStudio(m.id)}`);

  const n = await novaConta("Studio Anual");
  const pn = await checkoutPix(n, { produto: "studio", plano: "studio-start", ciclo: "anual" });
  const valorAnual = (await sim.controle("/mp/pagamentos")).find((x) => String(x.id) === pn.id).transaction_amount;
  const sn = await studio(n.id);
  conferir(valorAnual === 599 && sn.ciclo === "anual" && perto(sn.current_period_end, mais(12)) && perto(sn.proxima_recarga, mais(1)), `anual: R$ ${valorAnual} (10 meses), vence ~12 meses, próxima recarga em ${diasAte(sn.proxima_recarga).toFixed(0)} dias`);
  // Recarga mensal do anual pela rotina (como se o mês tivesse virado).
  await sim.sql("update studio_assinaturas set proxima_recarga = now() - interval '1 hour' where user_id = $1", [n.id]);
  const rot = await fetch(`${sim.URL_APP}/api/studio/rotina`, { headers: { Authorization: `Bearer ${CRON}` } });
  const jr = await rot.json();
  const sn2 = await studio(n.id);
  conferir(rot.status === 200 && jr.anual >= 1 && (await saldoStudio(n.id)) === 100 && diasAte(sn2.proxima_recarga) > 25, `rotina entregou a recarga do mês: saldo ${await saldoStudio(n.id)}, próxima em ${diasAte(sn2.proxima_recarga).toFixed(0)} dias`);
  const rot2 = await (await fetch(`${sim.URL_APP}/api/studio/rotina`, { headers: { Authorization: `Bearer ${CRON}` } })).json();
  conferir((await saldoStudio(n.id)) === 100, `rodar a rotina de novo não entrega duas vezes (anual: ${rot2.anual})`);
});

// ------------------------------------------------------------------------------------------------
t.cenario("pagar o mesmo plano antes do vencimento soma ao que falta", async () => {
  const u = await novaConta("Rita Renova");
  await checkoutPix(u, { plano: "pro", ciclo: "mensal" });
  const f1 = (await sub(u.id)).current_period_end;
  const p2 = await checkoutPix(u, { plano: "pro", ciclo: "mensal" });
  conferir(p2.status === 200, "o checkout aceita pagar o mesmo plano de novo");
  const s = await sub(u.id);
  conferir(perto(s.current_period_end, mais(1, dt(f1))) && s.ultimo_pagamento_id === p2.id, `vencimento ${dt(f1).toISOString().slice(0, 10)} → ${dt(s.current_period_end).toISOString().slice(0, 10)} (+1 mês a partir do vencimento atual)`);
  const v = await novaConta("Studio Renova");
  await checkoutPix(v, { produto: "studio", plano: "studio-start", ciclo: "mensal" });
  const g1 = (await studio(v.id)).current_period_end;
  await checkoutPix(v, { produto: "studio", plano: "studio-start", ciclo: "mensal" });
  const g2 = (await studio(v.id)).current_period_end;
  conferir(perto(g2, mais(1, dt(g1))) && (await saldoStudio(v.id)) === 100, `Studio também soma (${diasAte(g2).toFixed(0)} dias) e entrega os créditos dos dois (${await saldoStudio(v.id)})`);
});

// ------------------------------------------------------------------------------------------------
t.cenario("outro plano com um valendo: 409 com a mensagem; e se o aviso chegar assim mesmo, o plano atual fica", async () => {
  const u = await novaConta("Teo Troca");
  await checkoutPix(u, { plano: "pro", ciclo: "mensal" });
  const fim = dt((await sub(u.id)).current_period_end).toLocaleDateString("pt-BR");
  const r = await pedir(u, "/api/checkout", { ip: sim.novoIp(), json: { metodo: "pix", nome: "Teo", email: u.email, plano: "business", ciclo: "mensal", assentos: 2, lang: "pt" } });
  const j = await json(r);
  conferir(r.status === 409 && j.erro === `Você já tem o Aura Pro valendo até ${fim}. Para trocar de plano antes do fim, fale com a gente.`, `Pro → Business: ${r.status} "${j.erro}"`);
  const en = await json(await pedir(u, "/api/checkout", { ip: sim.novoIp(), json: { metodo: "pix", nome: "Teo", email: u.email, plano: "pro", ciclo: "anual", lang: "en" } }));
  nota(`Pro mensal → Pro anual (mesmo plano, outro ciclo): ${JSON.stringify(en).slice(0, 80)}`);
  const s = await novaConta("Studio Troca");
  await checkoutPix(s, { produto: "studio", plano: "studio-start", ciclo: "mensal" });
  const rs = await pedir(s, "/api/checkout", { ip: sim.novoIp(), json: { metodo: "pix", nome: "S", email: s.email, produto: "studio", plano: "studio-agencia", ciclo: "mensal", lang: "en" } });
  const js = await json(rs);
  conferir(rs.status === 409 && /Studio Start/.test(js.erro), `Studio Start → Studio Agência com o Start valendo: ${rs.status} "${js.erro}"`);
  const pac = await pedir(s, "/api/checkout", { ip: sim.novoIp(), json: { metodo: "pix", nome: "S", email: s.email, produto: "studio", plano: "studio-pacote" } });
  conferir(pac.status === 200, `pacote avulso com plano do Studio valendo → ${pac.status} (permitido)`);
  // Dois Pix criados antes de ter plano; o primeiro aprovado vale mais tempo: o segundo não muda a conta.
  const w = await novaConta("Wagner Dois Pix");
  const pb = await checkoutPix(w, { plano: "business", ciclo: "mensal", assentos: 1 }, { aprovar: false });
  const pa = await checkoutPix(w, { plano: "pro", ciclo: "anual" }, { aprovar: false });
  await sim.aprovarPagamento(pa.id);
  const ap = await sim.aprovarPagamento(pb.id);
  const sw = await sub(w.id);
  conferir(ap.aviso.status === 200 && sw.plan === "pro" && sw.ultimo_pagamento_id === pa.id && perto(sw.current_period_end, mais(12)), `Business mensal aprovado com Pro anual valendo → fica ${sw.plan} até ~12 meses (plano_mantido)`);
  conferir((await pagamentos(w.id)).length === 2, "os dois pagamentos ficam registrados em pagamentos_mp (o segundo para devolução pelo suporte)");
});

// ------------------------------------------------------------------------------------------------
t.cenario("aviso repetido (replay, também ao mesmo tempo) não duplica nada", async () => {
  const u = await novaConta("Rui Replay");
  const p = await checkoutPix(u, { produto: "studio", plano: "studio-start", ciclo: "mensal" });
  const s1 = await studio(u.id);
  const reps = await Promise.all([1, 2, 3].map(() => sim.repetirAviso(p.aviso.n)));
  conferir(reps.every((r) => r.status === 200), `3 repetições ao mesmo tempo → ${reps.map((r) => r.status).join(", ")}`);
  await sim.repetirAviso(p.aviso.n);
  const s2 = await studio(u.id);
  conferir((await saldoStudio(u.id)) === 50 && (await creditos(u.id)).length === 1, `créditos continuam 50 (uma linha só)`);
  conferir(s1.current_period_end === s2.current_period_end, "vencimento do Studio não mudou");
  conferir((await pagamentos(u.id)).length === 1, "pagamentos_mp com uma linha");
  const v = await novaConta("Rui Replay Pro");
  const pv = await checkoutPix(v, { plano: "pro", ciclo: "mensal" });
  const f1 = (await sub(v.id)).current_period_end;
  await Promise.all([1, 2].map(() => sim.repetirAviso(pv.aviso.n)));
  conferir((await sub(v.id)).current_period_end === f1, "Pro: vencimento igual depois de repetir o aviso");
});

// ------------------------------------------------------------------------------------------------
t.cenario("assinatura do aviso: errada e sem → 401; pagamento que a API não acha fica na fila; outros avisos → 200", async () => {
  const u = await novaConta("Sílvio Assina");
  const p = await checkoutPix(u, { plano: "pro", ciclo: "mensal" }, { aprovar: false });
  await sim.aprovarPagamento(p.id, { avisar: false });
  const errada = await sim.avisoMp({ tipo: "payment", dataId: p.id, assinatura: "errada" });
  const sem = await sim.avisoMp({ tipo: "payment", dataId: p.id, assinatura: "sem" });
  conferir(errada.status === 401 && sem.status === 401, `assinatura errada → ${errada.status}, sem assinatura → ${sem.status}`);
  conferir((await sub(u.id)).plan === "free", "e o plano não mudou");
  const certa = await sim.avisoMp({ tipo: "payment", dataId: p.id, assinatura: "certa" });
  conferir(certa.status === 200 && (await sub(u.id)).plan === "pro", `com a assinatura certa → ${certa.status}, plano pro`);
  const n404 = await sim.avisoMp({ tipo: "payment", dataId: "999999999", assinatura: "certa" });
  const naFila = await linha("select estado, tentativas from fila_pagamentos where ref_id = '999999999'");
  conferir(n404.status === 200 && naFila?.estado === "pendente", `pagamento que a API devolve 404 → ${n404.status}, gravado e ${naFila?.estado} (tentativa ${naFila?.tentativas})`);
  await sim.sql("delete from fila_pagamentos where ref_id = '999999999'");
  const pre = await sim.avisoMp({ tipo: "subscription_preapproval", dataId: "naoexiste123", assinatura: "certa" });
  conferir(pre.status === 200, `assinatura que o MP não conhece → ${pre.status} (não adianta repetir)`);
  const outro = await sim.avisoMp({ tipo: "merchant_order", dataId: "123", assinatura: "certa" });
  conferir(outro.status === 200, `tipo que não interessa → ${outro.status}`);
});

// ------------------------------------------------------------------------------------------------
t.cenario("clique duplo: a mesma tentativa devolve o mesmo Pix e a mesma assinatura; outra tentativa cria outra", async () => {
  const u = await novaConta("Duda Duplo");
  const tentativa = crypto.randomUUID();
  const pedirPix = (extra) => pedir(u, "/api/checkout", { ip: sim.novoIp(), json: { metodo: "pix", nome: "Duda", email: u.email, plano: "pro", ciclo: "mensal", tentativa, ...extra } }).then(json);
  const [a, b] = await Promise.all([pedirPix(), pedirPix()]);
  conferir(a.id && a.id === b.id, "dois pedidos ao mesmo tempo → um Pix só");
  conferir((await pedirPix({ tentativa: crypto.randomUUID() })).id !== a.id, "nova tentativa → outro Pix");
  conferir((await pedirPix({ ciclo: "anual" })).id !== a.id, "mudou o plano → outro Pix");
  const [c, d] = [await pedirPix({ metodo: "cartao" }), await pedirPix({ metodo: "cartao" })];
  conferir(c.url && c.url === d.url, "no cartão, uma assinatura só");
  const v = await novaConta("Vizinha Tentativa");
  const e = await pedir(v, "/api/checkout", { ip: sim.novoIp(), json: { metodo: "pix", nome: "Duda", email: u.email, plano: "pro", ciclo: "mensal", tentativa } }).then(json);
  conferir(e.id !== a.id, "outra conta com o mesmo número de tentativa não recebe o Pix alheio");
});

t.cenario("API do MP fora do ar: o aviso é guardado e o plano entra sozinho quando ela volta", async () => {
  const u = await novaConta("Fiona Fila");
  const p = await checkoutPix(u, { plano: "pro", ciclo: "mensal" }, { aprovar: false });
  await sim.falhasMp({ "GET /v1/payments": 503 });
  const r = await sim.aprovarPagamento(p.id);
  conferir(r.aviso.status === 200 && (await sub(u.id)).plan === "free", `API fora: aviso → ${r.aviso.status}, plano ainda ${(await sub(u.id)).plan}`);
  await sim.falhasMp({});
  await sim.esperarAte(async () => (await sub(u.id)).plan === "pro", { ms: 15_000 });
  const f = await linha("select estado, tentativas from fila_pagamentos where ref_id = $1", [p.id]);
  conferir(f.tentativas >= 2, `API de volta: plano pro sem novo aviso (${f.tentativas} tentativas)`);
});

t.cenario("aviso que nunca chegou: a tela do Pix aplica o plano; depois o aviso atrasado não dobra", async () => {
  const u = await novaConta("Perdida Aviso");
  const p = await checkoutPix(u, { plano: "pro", ciclo: "mensal" }, { aprovar: false });
  await sim.aprovarPagamento(p.id, { avisar: false });
  const st = await json(await pedir(u, `/api/checkout/status?id=${p.id}`));
  const s1 = await sub(u.id);
  conferir(st.status === "approved" && s1.plan === "pro", `status ${st.status} e plano ${s1.plan} na mesma hora`);
  const antes = await saldoStudio(u.id);
  await sim.avisoMp({ tipo: "payment", dataId: p.id, assinatura: "certa" });
  const s2 = await sub(u.id);
  conferir(s2.current_period_end === s1.current_period_end && (await saldoStudio(u.id)) === antes, "o aviso atrasado não muda vencimento nem créditos");
});

t.cenario("tudo ou nada: um erro no meio da gravação não deixa meio pagamento", async () => {
  const u = await novaConta("Tina Tudo");
  const base = await linha("select updated_at::text t from subscriptions where user_id = $1", [u.id]);
  const lote = (extra) => sim.sql("select aplicar_pagamento($1::jsonb) r", [JSON.stringify({ user: u.id, base: { chat: base.t, studio: null }, pagamento: { id: `t-${u.id.slice(0, 8)}`, status: "approved", produto: "plano" }, chat: { plan: "business", status: "active" }, credito: { delta: 50, motivo: "plano", ref: `mp:t-${u.id.slice(0, 8)}` }, ...extra })]);
  const erro = await lote({ equipe: { assentos: 9999, email: u.email } }).then(() => null, (e) => e); // 9999 lugares: o banco recusa, depois de já ter mudado plano e créditos
  conferir(erro && (await sub(u.id)).plan === "free" && (await saldoStudio(u.id)) === 0 && !(await pagamentos(u.id)).length, "erro na equipe desfez plano, créditos e registro");
  await sim.sql("update subscriptions set updated_at = now() where user_id = $1", [u.id]);
  conferir((await lote({}))[0].r === "conflito" && (await sub(u.id)).plan === "free", "conta mudou entre ler e gravar → conflito, nada gravado");
});

t.cenario("crédito debitado sem entrega volta na rotina; vídeo apagado depois de pronto não devolve", async () => {
  const u = await novaConta("Dora Débito");
  await sim.sql("insert into studio_creditos (user_id, delta, motivo, ref) values ($1, 40, 'pacote', $2)", [u.id, `teste-pacote:${u.id}`]);
  const [orfao, apagado] = [crypto.randomUUID(), crypto.randomUUID()];
  await sim.sql("select gastar_creditos_studio($1, 10, $2)", [u.id, `video:${orfao}`]);
  await sim.sql("select gastar_creditos_studio($1, 10, $2)", [u.id, `video:${apagado}`]);
  await sim.sql("update studio_creditos set a_confirmar = false where ref = $1", [`video:${apagado}`]); // entregue e depois apagado pela pessoa
  await sim.sql("update studio_creditos set created_at = now() - interval '2 hours' where user_id = $1 and delta < 0", [u.id]);
  const rotina = () => fetch(`${sim.URL_APP}/api/studio/rotina`, { headers: { Authorization: `Bearer ${CRON}` } });
  await rotina();
  conferir((await saldoStudio(u.id)) === 30, `saldo ${await saldoStudio(u.id)}: voltou só o que não foi entregue`);
  await rotina();
  conferir((await saldoStudio(u.id)) === 30, "rodar de novo não devolve outra vez");
});

// ------------------------------------------------------------------------------------------------
t.cenario("estorno e chargeback desfazem: plano, créditos, combinado, pacote extra e bônus de indicação", async () => {
  // Pro por Pix, estornado.
  const a = await novaConta("Estorno Pro");
  const pa = await checkoutPix(a, { plano: "pro", ciclo: "mensal" });
  await sim.mudarPagamento(pa.id, "estornar");
  const sa = await sub(a.id);
  conferir(sa.plan === "free" && sa.status === "refunded", `Pro estornado → ${sa.plan}/${sa.status}`);
  conferir((await sondaTop(a)) === 403, "e o chat volta a recusar as IAs top");
  const rep = await sim.mudarPagamento(pa.id, "estornar");
  conferir(rep.aviso.status === 200 && (await pagamentos(a.id)).map((x) => x.status).join(",") === "approved,refunded", "estorno repetido não refaz nada");
  // Pacote avulso do Studio, estornado.
  const b = await novaConta("Estorno Pacote");
  const pb = await checkoutPix(b, { produto: "studio", plano: "studio-pacote" });
  await sim.mudarPagamento(pb.id, "estornar");
  await sim.mudarPagamento(pb.id, "estornar");
  conferir((await saldoStudio(b.id)) === 0, `pacote estornado (2 avisos) → saldo ${await saldoStudio(b.id)}`);
  // Combinado, chargeback.
  const c = await novaConta("Chargeback Combo");
  const pc = await checkoutPix(c, { produto: "studio", plano: "combo" });
  await sim.mudarPagamento(pc.id, "chargeback");
  const sc = await sub(c.id);
  const st = await studio(c.id);
  conferir(sc.plan === "free" && st.status === "charged_back" && (await saldoStudio(c.id)) === 0, `combinado com chargeback → chat ${sc.plan}, Studio ${st.status}, saldo ${await saldoStudio(c.id)}`);
  // Pacote de mensagens extras (só Pro/Business), estornado.
  const d = await novaConta("Estorno Extra");
  await definirPlano(d.id, "pro");
  const naoPode = await novaConta("Extra Grátis");
  const rn = await pedir(naoPode, "/api/checkout", { ip: sim.novoIp(), json: { metodo: "pix", nome: "N", email: naoPode.email, produto: "pacote" } });
  conferir(rn.status === 400, `pacote extra numa conta grátis → ${rn.status}`);
  const pd = await checkoutPix(d, { produto: "pacote" });
  const ex = await linha("select usd::float8 usd from pacotes_extras where payment_id = $1", [pd.id]);
  conferir(ex?.usd === 2.4, `pacote extra: +US$ ${ex?.usd} no teto do mês`);
  await sim.mudarPagamento(pd.id, "estornar");
  conferir(!(await linha("select 1 from pacotes_extras where payment_id = $1", [pd.id])), "estornado → pacote extra removido");
  // Indicação paga e depois estornada: sai dos dois lados.
  const r = await novaConta("Quem Indica");
  const codigo = (await abrirStudio(r)).perfil.codigo;
  const n = await novaConta("Indicada");
  await abrirStudio(n, codigo);
  const perfil = await linha("select indicado_por from studio_perfil where user_id = $1", [n.id]);
  conferir(perfil.indicado_por === r.id, `cookie aura_ind=${codigo} ligou a indicação`);
  const pn = await checkoutPix(n, { produto: "studio", plano: "studio-pacote" });
  const saldoR = await saldoStudio(r.id);
  conferir((await saldoStudio(n.id)) === 3 + 30 + 10 && saldoR === 3 + 10, `bônus pago: indicada ${await saldoStudio(n.id)} (3 teste + 30 + 10), quem indicou ${saldoR} (3 + 10)`);
  conferir((await pagamentos(n.id))[0].premiou_indicacao === true, "pagamentos_mp.premiou_indicacao = true");
  await sim.mudarPagamento(pn.id, "estornar");
  conferir((await saldoStudio(n.id)) === 3 && (await saldoStudio(r.id)) === 3, `estorno → indicada ${await saldoStudio(n.id)}, quem indicou ${await saldoStudio(r.id)}`);
  // Pix vencido (cancelado sem ter sido aprovado) não desfaz nada.
  const e = await novaConta("Pix Vencido");
  await checkoutPix(e, { plano: "pro", ciclo: "mensal" });
  const pe = await checkoutPix(e, { plano: "pro", ciclo: "mensal" }, { aprovar: false });
  await sim.mudarPagamento(pe.id, "cancelar");
  conferir((await sub(e.id)).plan === "pro", "um segundo Pix que venceu sem pagar (cancelled) não derruba o Pro pago");
});

// ------------------------------------------------------------------------------------------------
t.cenario("assinatura no cartão: autorizar, renovar sem somar meses, pausar, cancelar e chargeback", async () => {
  const u = await novaConta("Carla Cartão");
  const c = await checkoutCartao(u, { plano: "pro", ciclo: "mensal" });
  const reg = await linha("select status, produto from assinaturas_mp where preapproval_id = $1", [c.id]);
  conferir(c.status === 200 && reg?.status === "pending", `checkout no cartão → assinatura ${c.id.slice(0, 8)}… guardada como ${reg?.status}`);
  const pend = await sim.avisoMp({ tipo: "subscription_preapproval", dataId: c.id });
  conferir(pend.status === 200 && (await sub(u.id)).plan === "free", "aviso de assinatura ainda pendente não muda nada");
  const aut = await sim.mudarAssinatura(c.id, "autorizar");
  let s = await sub(u.id);
  const mpA = () => sim.controle("/mp/assinaturas").then((l) => l.find((x) => x.id === c.id));
  conferir(s.plan === "pro" && s.provider_subscription_id === c.id && perto(s.current_period_end, (await mpA()).next_payment_date, 1), `autorizada (1ª cobrança ${aut.primeiraCobranca.avisos[0].status}) → ${s.plan}, vence na próxima cobrança (${diasAte(s.current_period_end).toFixed(1)} dias)`);
  const cob = await sim.mudarAssinatura(c.id, "cobrar", { semReferencia: true });
  s = await sub(u.id);
  const prox = (await mpA()).next_payment_date;
  conferir(cob.avisos[0].status === 200 && perto(s.current_period_end, prox, 1) && diasAte(s.current_period_end) < 65, `2ª cobrança (sem external_reference) → vence em ${diasAte(s.current_period_end).toFixed(0)} dias = próxima cobrança do MP (não soma 3 meses)`);
  const recusada = await sim.mudarAssinatura(c.id, "cobrar", { status: "rejected" });
  conferir(recusada.avisos[0].status === 200 && (await sub(u.id)).plan === "pro", "cobrança recusada não derruba (o MP tenta de novo)");
  await sim.mudarAssinatura(c.id, "pausar");
  s = await sub(u.id);
  conferir(s.plan === "free" && s.status === "paused", `pausada → ${s.plan}/${s.status}`);
  const v = await novaConta("Cancela Cartão");
  const cv = await checkoutCartao(v, { plano: "business", ciclo: "mensal", assentos: 2 });
  await sim.mudarAssinatura(cv.id, "autorizar");
  conferir((await sub(v.id)).plan === "business" && (await linha("select assentos from equipes where dono = $1", [v.id]))?.assentos === 2, "Business no cartão autorizado: equipe com 2 lugares");
  await sim.mudarAssinatura(cv.id, "cancelar");
  const sv = await sub(v.id);
  conferir(sv.plan === "free" && sv.status === "cancelled", `cancelada → ${sv.plan}/${sv.status}`);
  // Assinatura velha, abandonada (nunca autorizada), cancelada depois: não derruba o Pix que vale.
  const w = await novaConta("Velha Abandonada");
  const velha = await checkoutCartao(w, { plano: "pro", ciclo: "mensal" });
  await checkoutPix(w, { plano: "pro", ciclo: "mensal" });
  await sim.mudarAssinatura(velha.id, "cancelar");
  conferir((await sub(w.id)).plan === "pro", "cancelar uma assinatura que não é a da conta não rebaixa o Pro pago por Pix");
  // Chargeback de uma cobrança no cartão: derruba e cancela a assinatura no MP.
  const x = await novaConta("Chargeback Cartão");
  const cx = await checkoutCartao(x, { plano: "pro", ciclo: "mensal" });
  const ax = await sim.mudarAssinatura(cx.id, "autorizar");
  await sim.mudarPagamento(ax.primeiraCobranca.pagamento.id, "chargeback");
  const sx = await sub(x.id);
  const mx = (await sim.controle("/mp/assinaturas")).find((y) => y.id === cx.id);
  conferir(sx.plan === "free" && mx.status === "cancelled", `chargeback da cobrança → plano ${sx.plan}, assinatura no MP ${mx.status}`);
  // Studio no cartão: a cada cobrança, créditos.
  const y = await novaConta("Studio Cartão");
  const cy = await checkoutCartao(y, { produto: "studio", plano: "studio-start", ciclo: "mensal" });
  await sim.mudarAssinatura(cy.id, "autorizar");
  await sim.mudarAssinatura(cy.id, "cobrar");
  const sy = await studio(y.id);
  conferir(sy.status === "active" && sy.provider_subscription_id === cy.id && (await saldoStudio(y.id)) === 100, `Studio no cartão: ${sy.plano} ativo, 2 cobranças = ${await saldoStudio(y.id)} créditos`);
});

// ------------------------------------------------------------------------------------------------
t.cenario("segunda assinatura no cartão do mesmo plano com uma ativa é recusada (senão o cartão é cobrado duas vezes por mês)", async () => {
  const u = await novaConta("Duas no Cartão");
  const c = await checkoutCartao(u, { plano: "pro", ciclo: "mensal" });
  await sim.mudarAssinatura(c.id, "autorizar");
  const s = await sub(u.id);
  nota(`Pro no cartão autorizado: provider_subscription_id=${s.provider_subscription_id?.slice(0, 8)}…, current_period_end=${s.current_period_end ? "preenchido" : "vazio"}`);
  const r = await pedir(u, "/api/checkout", { ip: sim.novoIp(), json: { metodo: "cartao", nome: "U", email: u.email, plano: "pro", ciclo: "mensal" } });
  const j = await json(r);
  const y = await novaConta("Duas no Cartão Studio");
  const cy = await checkoutCartao(y, { produto: "studio", plano: "studio-start", ciclo: "mensal" });
  await sim.mudarAssinatura(cy.id, "autorizar");
  const ry = await pedir(y, "/api/checkout", { ip: sim.novoIp(), json: { metodo: "cartao", nome: "Y", email: y.email, produto: "studio", plano: "studio-start", ciclo: "mensal" } });
  const abertas = await sim.controle("/mp/assinaturas").then((l) => l.filter((a) => a.external_reference?.startsWith(u.id) || a.external_reference?.startsWith(y.id)).length);
  conferir(r.status === 409 && ry.status === 409 && abertas === 2, `segunda assinatura no cartão: chat Pro → ${r.status}${j?.erro ? ` "${j.erro}"` : ""}, Studio Start → ${ry.status} (${abertas} assinaturas criadas no MP para as 2 contas)`);
});

// ------------------------------------------------------------------------------------------------
t.cenario("tolerância de vencimento (3 dias Pix, 10 no cartão) e plano vencido volta ao grátis no chat e no Studio", async () => {
  const casos = [
    ["Pix vencido há 2 dias", { dias: -2 }, 200],
    ["Pix vencido há 4 dias", { dias: -4 }, 403],
    ["cartão vencido há 9 dias", { dias: -9, assinatura: "preapproval-teste-9" }, 200],
    ["cartão vencido há 11 dias", { dias: -11, assinatura: "preapproval-teste-11" }, 403],
    ["cartão autorizado sem data", { dias: null, assinatura: "preapproval-sem-data" }, 200],
    ["Pro cancelado (status cancelled) dentro do prazo", { dias: 20, status: "cancelled" }, 403],
  ];
  for (const [nome, opc, esperado] of casos) {
    const u = await novaConta(nome);
    await definirPlano(u.id, "pro", opc);
    const st = await sondaTop(u);
    const uso = await json(await pedir(u, "/api/uso"));
    conferir(st === esperado && uso.plano === (esperado === 200 ? "pro" : "free"), `${nome}: IA top → ${st}, /api/uso plano ${uso.plano}`);
  }
  const v = await novaConta("Vencido Limite");
  await definirPlano(v.id, "pro", { dias: -5 });
  await sim.sql("insert into usage (user_id, day, requests) values ($1, current_date, 30)", [v.id]);
  const r = await chat(v, { prompt: "Diga oi agora" });
  conferir(r.status === 429 && r.corpo?.error?.code === "daily_limit", `Pro vencido com 30 pedidos hoje → ${r.status} (limite do grátis; o Pro aceitaria 300)`);
  // Studio: plano vencido some da tela e as marcas voltam a zero.
  const s = await novaConta("Studio Vencido");
  await sim.sql("insert into studio_assinaturas (user_id, plano, status, current_period_end) values ($1, 'studio-start', 'active', $2)", [s.id, isoDaqui(-4)]);
  const g = await abrirStudio(s);
  conferir(g.plano === null && g.limiteMarcas === 0, `GET /api/studio com o Studio vencido há 4 dias → plano ${g.plano}, marcas ${g.limiteMarcas}`);
  const m = await pedir(s, "/api/studio/marcas", { json: { nome: "Minha Loja" } });
  conferir(m.status === 403 && (await json(m)).erro === "limite_marcas", `criar marca → ${m.status}`);
  await sim.sql("update studio_assinaturas set current_period_end = $2 where user_id = $1", [s.id, isoDaqui(-2)]);
  const g2 = await abrirStudio(s);
  const m2 = await pedir(s, "/api/studio/marcas", { json: { nome: "Minha Loja" } });
  conferir(g2.plano?.id === "studio-start" && m2.status === 200, `vencido há 2 dias (tolerância) → plano ${g2.plano?.id}, marca ${m2.status}`);
});

// ------------------------------------------------------------------------------------------------
t.cenario("autoindicação não ganha bônus (mesmo e-mail com +/pontos no Gmail, ou mesmo pagador)", async () => {
  const base = `ana.silva${Date.now()}`;
  const r = await novaConta("Ana Indica", `${base}@gmail.com`);
  const codigo = (await abrirStudio(r)).perfil.codigo;
  const n = await novaConta("Ana de Novo", `${base.replace(".", "")}+loja@gmail.com`);
  await abrirStudio(n, codigo);
  conferir((await linha("select indicado_por from studio_perfil where user_id = $1", [n.id])).indicado_por === r.id, "a indicação foi registrada (e-mails diferentes no texto)");
  await checkoutPix(n, { produto: "studio", plano: "studio-pacote" });
  const pf = await linha("select indicacao_paga from studio_perfil where user_id = $1", [n.id]);
  conferir((await saldoStudio(r.id)) === 3 && (await saldoStudio(n.id)) === 33 && pf.indicacao_paga, `Gmail com ponto e +apelido = mesma pessoa → sem bônus (quem indicou ${await saldoStudio(r.id)}, indicada ${await saldoStudio(n.id)}), indicação marcada como usada`);
  conferir((await pagamentos(n.id))[0].premiou_indicacao === false, "pagamentos_mp.premiou_indicacao = false");
  // Outra conta (e-mail diferente) pagando com o e-mail de quem indicou no Pix (mesmo pagador no MP).
  const q = await novaConta("Quem Indica 2");
  const cq = (await abrirStudio(q)).perfil.codigo;
  const o = await novaConta("Outra Conta");
  await abrirStudio(o, cq);
  const ro = await pedir(o, "/api/checkout", { ip: sim.novoIp(), json: { metodo: "pix", nome: "O", email: q.email, produto: "studio", plano: "studio-pacote" } });
  await sim.aprovarPagamento((await json(ro)).id);
  conferir((await saldoStudio(q.id)) === 3, `pagador do Pix com o e-mail de quem indicou → sem bônus (${await saldoStudio(q.id)})`);
  // A própria conta usando o próprio código: o perfil nem liga a indicação.
  const z = await novaConta("Eu Mesmo");
  const cz = (await abrirStudio(z)).perfil.codigo;
  await abrirStudio(z, cz);
  conferir(!(await linha("select indicado_por from studio_perfil where user_id = $1", [z.id])).indicado_por, "o próprio código não vale");
});

await t.rodar();
