/**
 * Área: botão de cancelar assinatura. Cartão (cancela no MP, vale até a data paga, aviso "cancelled" não derruba),
 * Pix (só registra), combinado (uma assinatura para chat e Studio), falha do MP (nada muda), voltar a assinar.
 */
import { area, conferir, sim, novaConta, pedir, json, linha, diasAte, checkoutPix, checkoutCartao } from "./base.mjs";

const t = area("cancelar");
const sub = (id) => linha("select plan, status, current_period_end, provider_subscription_id, cancela_no_fim from subscriptions where user_id = $1", [id]);
const mpA = (id) => sim.controle("/mp/assinaturas").then((l) => l.find((x) => x.id === id));
const cancelar = async (u) => { const r = await pedir(u, "/api/conta/cancelar", { json: {} }); return { status: r.status, corpo: await json(r) }; };

t.cenario("cartão: cancela no MP e continua até a data paga", async () => {
  const u = await novaConta("Cartão Cancela");
  const c = await checkoutCartao(u, { plano: "pro", ciclo: "mensal" });
  await sim.mudarAssinatura(c.id, "autorizar");
  const antes = await sub(u.id);
  const g = await json(await pedir(u, "/api/conta/cancelar"));
  conferir(g.itens?.length === 1 && g.itens[0].cartao && !g.itens[0].cancelado, "mostra o Pro que renova no cartão");
  const r = await cancelar(u);
  conferir(r.status === 200 && r.corpo.itens[0].cancelado, `cancelou (${r.status})`);
  conferir((await mpA(c.id)).status === "cancelled", "assinatura cancelada no Mercado Pago");
  let s = await sub(u.id);
  conferir(s.plan === "pro" && s.status === "active" && s.cancela_no_fim && !s.provider_subscription_id, "continua Pro, marcado para acabar");
  conferir(Math.abs(new Date(s.current_period_end) - new Date(antes.current_period_end)) < 86_400_000 && diasAte(s.current_period_end) > 20, `vale até a próxima cobrança (${diasAte(s.current_period_end).toFixed(1)} dias)`);
  await sim.avisoMp({ tipo: "subscription_preapproval", dataId: c.id });
  s = await sub(u.id);
  conferir(s.plan === "pro" && s.status === "active", "aviso 'cancelled' do MP não derruba o plano antes da hora");
  const uso = await json(await pedir(u, "/api/uso"));
  conferir(uso.plano === "pro", "o app ainda trata a conta como Pro");
  conferir((await cancelar(u)).status === 200, "cancelar de novo não dá erro");
  // Venceu: volta ao grátis sozinho.
  await sim.sql("update subscriptions set current_period_end = now() - interval '5 days' where user_id = $1", [u.id]);
  conferir((await json(await pedir(u, "/api/uso"))).plano === "free", "depois da data paga → grátis");
  conferir((await json(await pedir(u, "/api/conta/cancelar"))).itens.length === 0, "botão some sem plano ativo");
});

t.cenario("Pix: não há cobrança a cancelar, só registra; pagar de novo desfaz", async () => {
  const u = await novaConta("Pix Cancela");
  await checkoutPix(u, { plano: "pro", ciclo: "mensal" });
  const r = await cancelar(u);
  const s = await sub(u.id);
  conferir(r.status === 200 && s.cancela_no_fim && s.plan === "pro" && diasAte(s.current_period_end) > 25, "Pix: marcado, vale até o fim do mês pago");
  await checkoutPix(u, { plano: "pro", ciclo: "mensal" });
  conferir(!(await sub(u.id)).cancela_no_fim, "pagou de novo → não está mais cancelado");
});

t.cenario("combinado Pro + Studio no cartão: cancela uma vez e os dois continuam até a data", async () => {
  const u = await novaConta("Combo Cancela");
  const c = await checkoutCartao(u, { produto: "studio", plano: "combo" });
  await sim.mudarAssinatura(c.id, "autorizar");
  const g = await json(await pedir(u, "/api/conta/cancelar"));
  conferir(g.itens?.length === 2, `mostra chat e Studio (${g.itens?.length})`);
  const r = await cancelar(u);
  conferir(r.status === 200 && r.corpo.itens.every((i) => i.cancelado), "os dois cancelados");
  const st = await linha("select plano, status, cancela_no_fim, provider_subscription_id from studio_assinaturas where user_id = $1", [u.id]);
  conferir(st.status === "active" && st.cancela_no_fim && !st.provider_subscription_id, "Studio continua até a data");
  conferir((await mpA(c.id)).status === "cancelled", "MP cancelado");
});

t.cenario("Mercado Pago fora do ar: nada é marcado como cancelado", async () => {
  const u = await novaConta("MP Fora");
  const c = await checkoutCartao(u, { plano: "pro", ciclo: "mensal" });
  await sim.mudarAssinatura(c.id, "autorizar");
  await sim.falhasMp({ "PUT /preapproval": 500 });
  const r = await cancelar(u);
  await sim.falhasMp({});
  const s = await sub(u.id);
  conferir(r.status === 502 && !s.cancela_no_fim && s.provider_subscription_id === c.id, `falha → 502 e conta igual (${r.status})`);
  conferir((await mpA(c.id)).status === "authorized", "assinatura segue ativa no MP (a pessoa pode tentar de novo)");
  conferir((await cancelar(u)).status === 200 && (await mpA(c.id)).status === "cancelled", "segunda tentativa funciona");
  conferir((await pedir(null, "/api/conta/cancelar", { json: {} })).status === 401, "sem conta → 401");
});

await t.rodar();
