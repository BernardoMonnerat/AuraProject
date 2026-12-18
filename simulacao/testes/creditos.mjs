/**
 * Área: créditos do Aura Code, modo economia e cota maior do plano mensal (2.10.0).
 *  - compra por Pix (valor conferido), saldo, gasto no Code com reserva e acerto pelo custo real, estorno;
 *  - grátis com créditos usa a IA boa; sem créditos segue com a leve; saldo curto desce de IA ou recusa a escolha manual;
 *  - pedido pago com créditos não entra na cota do plano; outra conta não vê o saldo de ninguém;
 *  - modo economia desce um degrau de IA no chat e no Code; Pro mensal tem cota maior que o anual.
 */
import { area, conferir, sim, novaConta, pedir, json, chat, definirPlano, definirUso, checkoutPix } from "./base.mjs";

const t = area("creditos");

async function ia(u, corpo) {
  const r = await pedir(u, "/api/code/ia", { json: { arquivos: {}, conversa: [], lang: "pt", ...corpo } });
  if (!(r.headers.get("content-type") ?? "").includes("ndjson")) return { status: r.status, corpo: await json(r), fim: null };
  const ev = await sim.lerNdjson(r);
  return { status: r.status, fim: ev.find((e) => e.t === "fim") ?? null, erro: ev.find((e) => e.t === "erro") ?? null };
}
const saldo = async (u) => (await json(await pedir(u, "/api/code/creditos"))).saldo;
const ultimoModelo = async () => (await sim.chamadasOpenRouter()).filter((c) => c.tipo !== "moderacao").at(-1)?.modelo ?? (await sim.chamadasOpenRouter()).at(-1)?.model;

t.cenario("Créditos do Code: compra por Pix, gasto com acerto, grátis usa a IA boa, estorno", async () => {
  const u = await novaConta("Creditos Code");
  conferir((await saldo(u)) === 0, "começa sem créditos");
  const errado = await pedir(u, "/api/checkout", { ip: sim.novoIp(), json: { produto: "code", plano: "code-999", metodo: "pix", nome: "P", email: u.email, lang: "pt" } });
  conferir(errado.status === 400, `pacote que não existe é recusado (${errado.status})`);

  // Grátis sem créditos: criar site sai com a IA leve (como antes).
  const semCred = await ia(u, { pedido: "Crie um site para a minha padaria" });
  conferir(semCred.fim && ["claude-haiku", "gpt-mini"].includes(semCred.fim.modelo), `sem créditos, a grátis usa a IA leve (${semCred.fim?.modelo})`);

  const p = await checkoutPix(u, { produto: "code", plano: "code-200" });
  conferir(p.status === 200 && p.aviso?.status === 200, `pacote de 200 pago por Pix (${p.status})`);
  conferir((await saldo(u)) === 200, "saldo 200");
  const custoAntes = Number((await sim.sql("select coalesce(sum(estimated_cost),0) c from usage where user_id = $1", [u.id]))[0].c);

  const r = await ia(u, { pedido: "Crie um site para a minha padaria" });
  conferir(r.fim?.nivel === "top" && r.fim?.creditos >= 1, `com créditos, a grátis cria com a IA top (${r.fim?.modelo}, ${r.fim?.creditos} crédito(s))`);
  const depois = await saldo(u);
  conferir(depois === 200 - r.fim.creditos, `gastou só o custo real e a sobra da reserva voltou (saldo ${depois})`);
  const custoDepois = Number((await sim.sql("select coalesce(sum(estimated_cost),0) c from usage where user_id = $1", [u.id]))[0].c);
  conferir(custoDepois === custoAntes, "pedido pago com créditos não entra na cota do plano");
  const linhas = await sim.sql("select motivo, delta from code_creditos where user_id = $1 order by id", [u.id]);
  conferir(linhas.some((l) => l.motivo === "uso" && l.delta === -80) && linhas.some((l) => l.motivo === "devolucao"), "reservou 80 e devolveu a sobra");

  // Escolha manual da top com saldo curto: recusa; Auto com saldo curto desce de IA.
  await sim.sql("insert into code_creditos (user_id, delta, motivo, ref) values ($1, $2, 'ajuste', 'teste:zerar')", [u.id, -(depois - 5)]);
  const manual = await ia(u, { pedido: "Crie um site para a minha loja", ia: "claude-sonnet" });
  conferir(manual.status === 402 && manual.corpo?.erro === "creditos_poucos", `IA top escolhida sem saldo é recusada (${manual.status})`);
  const auto = await ia(u, { pedido: "Crie um site para a minha loja" });
  conferir(auto.fim && auto.fim.nivel !== "top", `no Auto, com pouco saldo, desce de IA (${auto.fim?.nivel})`);

  // Outra conta não vê o saldo de ninguém (a tabela só mostra as próprias linhas).
  const outra = await novaConta("Sem creditos");
  conferir((await saldo(outra)) === 0, "outra conta vê o próprio saldo (zero)");

  // Estorno: tira os 200 do pacote.
  const antesEstorno = await saldo(u);
  await sim.mudarPagamento(p.id, "estornar");
  conferir((await saldo(u)) === antesEstorno - 200, `estorno tira os créditos do pacote (${await saldo(u)})`);
});

t.cenario("Pro com cota usada: Code passa para os créditos; opção de gastar créditos antes", async () => {
  const u = await novaConta("Pro creditos");
  await definirPlano(u.id, "pro");
  await sim.sql("insert into code_creditos (user_id, delta, motivo, ref) values ($1, 100, 'ajuste', $2)", [u.id, `teste:${u.id}`]);
  const comCota = await ia(u, { pedido: "Mude a cor do botão para azul", arquivos: { "index.html": "<html><body><button>Oi</button></body></html>" } });
  conferir(comCota.fim && !comCota.fim.creditos && (await saldo(u)) === 100, "com cota no plano, não gasta créditos");
  const escolheu = await ia(u, { pedido: "Mude a cor do botão para azul", arquivos: { "index.html": "<html><body><button>Oi</button></body></html>" }, creditos: true });
  conferir(escolheu.fim?.creditos >= 1 && (await saldo(u)) < 100, "quando a pessoa escolhe, gasta créditos mesmo com cota");
  await definirUso(u.id, { custo: 50 });
  const semCota = await ia(u, { pedido: "Crie uma página de contato completa com formulário", arquivos: { "index.html": "<html><body>Oi</body></html>" } });
  conferir(semCota.fim?.creditos >= 1, `limite do mês batido: o Code segue com os créditos (${semCota.status})`);
});

t.cenario("Modo economia e cota maior no plano mensal", async () => {
  const u = await novaConta("Economia");
  await definirPlano(u.id, "pro");
  const dificil = "Faça uma análise completa e detalhada comparando três estratégias de marketing para uma padaria, com prós e contras de cada uma";
  const normal = await chat(u, { prompt: dificil, persist: false, equipe: false });
  const nivelNormal = normal.eventos.find((e) => e.type === "meta" || e.type === "done")?.nivel ?? normal.eventos.find((e) => e.nivel)?.nivel;
  const eco = await chat(u, { prompt: dificil, persist: false, equipe: false, economia: true });
  const nivelEco = eco.eventos.find((e) => e.nivel)?.nivel;
  conferir(nivelNormal === "top" && nivelEco === "medio", `economia desce um degrau no chat (${nivelNormal} → ${nivelEco})`);
  const code = await ia(u, { pedido: "Crie um site para a minha padaria", economia: true });
  conferir(code.fim?.nivel === "medio", `economia desce um degrau no Code (${code.fim?.nivel})`);

  // Pro mensal (sem proxima_recarga) tem cota top de US$ 9,15; o anual, US$ 7,50.
  await definirUso(u.id, { custo: 8 });
  const mensal = await json(await pedir(u, "/api/uso"));
  conferir(mensal.ciclo === "mensal" && mensal.premiumEsgotado === false && mensal.premiumPct >= 80, `mensal: US$ 8 ainda dentro da cota (${mensal.premiumPct}%)`);
  await sim.sql("update subscriptions set proxima_recarga = now() + interval '20 days' where user_id = $1", [u.id]);
  const anual = await json(await pedir(u, "/api/uso"));
  conferir(anual.ciclo === "anual" && anual.premiumEsgotado === true, "anual: US$ 8 já passa da cota");
});

await t.rodar();
