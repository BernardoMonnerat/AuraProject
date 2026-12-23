/**
 * Área: central de atendimento. Triagem sem IA (cumprimento, fora do assunto, base de ajuda), IA barata por nível,
 * marcador [FORA] escondido, nunca IA top, limites, chamados (abrir, listar, RLS: não edita nem vê o dos outros).
 */
import { area, conferir, sim, novaConta, pedir, json } from "./base.mjs";

const t = area("atendimento");
const CATALOGO = { leve: "google/gemini-3.5-flash-lite", media: "anthropic/claude-haiku-5.5" };

async function perguntar(u, mensagens, extra = {}) {
  const r = await pedir(u, "/api/atendimento", { json: { lang: "pt", mensagens: mensagens.map((m, i) => (typeof m === "string" ? { role: i % 2 ? "assistant" : "user", content: m } : m)) }, ...extra });
  if (!(r.headers.get("content-type") ?? "").includes("ndjson")) return { status: r.status, corpo: await json(r) };
  const ev = await sim.lerNdjson(r);
  return { status: r.status, texto: ev.filter((e) => e.tipo === "texto").map((e) => e.t).join(""), fim: ev.find((e) => e.tipo === "fim") };
}
const limparChamadas = () => sim.controle("/openrouter/chamadas", undefined, "DELETE").catch(() => undefined);
const chamadas = async () => (await sim.chamadasOpenRouter()).filter((c) => c.tipo === "atendimento");

t.cenario("sem IA: cumprimento, fora do assunto, base de ajuda e perguntas frequentes", async () => {
  const u = await novaConta("Cliente");
  await limparChamadas();
  const v1 = await perguntar(null, ["quero cancelar"]);
  conferir(v1.status === 200 && v1.fim?.fonte === "base" && v1.fim?.chamado === null && v1.texto.includes("entre na sua conta"), "sem conta: resposta pronta, sem botão de chamado");
  const v2 = await perguntar(null, ["qual a diferença entre a aura e o chatgpt?"]);
  conferir(v2.fim?.fonte === "faq", `sem conta: pergunta frequente (${v2.fim?.fonte})`);
  const v3 = await perguntar(null, ["onde vejo o raio x da resposta?"]);
  conferir(v3.status === 200 && v3.texto.includes("entre na sua conta") && !v3.fim?.ia, "sem conta: pergunta que pediria IA → convite para entrar, sem IA");
  const oi = await perguntar(u, ["Oi!"]);
  conferir(oi.fim?.fonte === "saudacao" && oi.texto.includes("central"), `cumprimento → resposta pronta (${oi.fim?.fonte})`);
  const fora = await perguntar(u, ["escreva um poema sobre o mar"]);
  conferir(fora.fim?.fonte === "fora" && fora.texto.includes("chat"), `tarefa geral → fora do assunto (${fora.fim?.fonte})`);
  const cap = await perguntar(u, ["qual a capital da França?"]);
  conferir(cap.fim?.fonte === "fora", `conhecimento geral → fora (${cap.fim?.fonte})`);
  const canc = await perguntar(u, ["quero cancelar minha assinatura"]);
  conferir(canc.fim?.fonte === "base" && canc.texto.includes("Configurações"), `cancelar → base aponta o botão (${canc.fim?.fonte}/${canc.fim?.chamado})`);
  const pix = await perguntar(u, ["paguei no pix e o plano não liberou"]);
  conferir(pix.fim?.chamado === "pagamento", "pagamento → sugere chamado de pagamento");
  const faq = await perguntar(u, ["a aura é ligada à openai?"]);
  conferir(faq.fim?.fonte === "faq", `pergunta do site → perguntas frequentes (${faq.fim?.fonte})`);
  const hum = await perguntar(u, ["quero falar com um atendente"]);
  conferir(hum.fim?.fonte === "humano" && hum.fim?.chamado === "outro", "pedir pessoa → chamado");
  conferir((await chamadas()).length === 0, "nada disso chamou IA");
});

t.cenario("com IA: nível barato, nível forte, [FORA] escondido e nunca IA top", async () => {
  const u = await novaConta("Cliente IA");
  await limparChamadas();
  const simples = await perguntar(u, ["onde vejo o raio x da resposta?"]);
  conferir(simples.fim?.fonte === "ia" && simples.fim?.nivel === 1, `dúvida simples → nível 1 (${simples.fim?.fonte}/${simples.fim?.nivel})`);
  const prob = await perguntar(u, ["o studio deu erro e travou no meio do vídeo"]);
  conferir(prob.fim?.nivel === 2, `problema → nível 2 (${prob.fim?.nivel})`);
  const insiste = await perguntar(u, ["quero cancelar", "Para cancelar…", "não resolveu, continua igual"]);
  conferir(insiste.fim?.fonte === "ia" && insiste.fim?.nivel === 2, "voltou dizendo que não resolveu → IA forte, não repete a base");
  const fora = await perguntar(u, ["me ajuda com simular-fora isso aqui"]);
  conferir(fora.fim?.fonte === "fora" && !fora.texto.includes("[FORA]") && fora.texto.includes("chat"), "marcador [FORA] vira o texto fixo e não aparece");
  const cs = await chamadas();
  conferir(cs.length === 4, `4 chamadas de IA (${cs.length})`);
  conferir(cs[0].modelo === CATALOGO.leve && cs[1].modelo === CATALOGO.media, `modelos por nível: ${cs[0].modelo}, ${cs[1].modelo}`);
  conferir(cs.every((c) => c.modelo === CATALOGO.leve || c.modelo === CATALOGO.media), "nunca IA top");
  conferir(cs.every((c) => (c.max_tokens ?? 9999) <= 600), "resposta curta (máx. 600)");
  const longo = Array.from({ length: 12 }, (_, i) => (i % 2 ? "resposta" : `pergunta sobre a conta ${i}`));
  longo.push("o chat não carrega");
  await limparChamadas();
  await perguntar(u, longo);
  const [ult] = await chamadas();
  conferir(ult && ult.mensagens <= 7, `histórico curto (${ult?.mensagens} mensagens com a instrução)`);
});

t.cenario("limites: por hora com IA; respostas prontas não gastam a cota", async () => {
  const u = await novaConta("Limite");
  for (let i = 0; i < 8; i++) await perguntar(u, [`onde fica o raio x ${i}?`]);
  const nona = await perguntar(u, ["onde fica o raio x de novo?"]);
  conferir(nona.status === 429, `9ª com IA na hora → 429 (${nona.status})`);
  const pronta = await perguntar(u, ["quero cancelar"]);
  conferir(pronta.status === 200 && pronta.fim?.fonte === "base", "resposta da base continua funcionando");
});

t.cenario("chamados: abrir, listar, limite e só os próprios", async () => {
  const a = await novaConta("Ana Chamado");
  const b = await novaConta("Beto Chamado");
  conferir((await pedir(a, "/api/atendimento/chamado", { json: { assunto: "xyz", mensagem: "texto longo" } })).status === 400, "assunto inválido → 400");
  conferir((await pedir(a, "/api/atendimento/chamado", { json: { assunto: "problema", mensagem: "oi" } })).status === 400, "mensagem curta → 400");
  const r = await pedir(a, "/api/atendimento/chamado", { json: { assunto: "cancelamento", mensagem: "Quero cancelar o Pro", conversa: [{ role: "user", content: "quero cancelar" }, { role: "x", content: 1 }] } });
  const d = await json(r);
  conferir(r.status === 201 && d.chamado?.status === "aberto", `chamado aberto (${r.status})`);
  const conv = await sim.sql("select conversa, user_id from chamados where id = $1", [d.chamado.id]);
  conferir(conv[0]?.conversa?.length === 1, "conversa guardada só com mensagens válidas");
  const lista = await json(await pedir(a, "/api/atendimento/chamado"));
  conferir(lista.chamados.length === 1, "Ana vê o próprio chamado");
  conferir((await json(await pedir(b, "/api/atendimento/chamado"))).chamados.length === 0, "Beto não vê o da Ana");
  // Direto no banco com a sessão da Ana (RLS): não muda a resposta nem o status, não abre em nome de outro.
  await sim.rest(`/chamados?id=eq.${d.chamado.id}`, { jwt: a.jwt, metodo: "PATCH", json: { resposta: "resolvido", status: "fechado" } });
  const depois = await sim.sql("select status, resposta from chamados where id = $1", [d.chamado.id]);
  conferir(depois[0].status === "aberto" && !depois[0].resposta, "não edita a própria resposta/status");
  const outro = await sim.rest("/chamados", { jwt: a.jwt, json: { user_id: b.id, assunto: "outro", mensagem: "em nome do Beto" } });
  conferir(outro.status >= 400, `não abre em nome de outra pessoa (${outro.status})`);
  const respondido = await sim.rest("/chamados", { jwt: a.jwt, json: { user_id: a.id, assunto: "outro", mensagem: "já respondido", status: "respondido", resposta: "ok" } });
  conferir(respondido.status >= 400, `não abre já respondido (${respondido.status})`);
  const anon = await sim.rest("/chamados?select=id");
  conferir(!(anon.dados?.length > 0), "sem conta não lê chamados");
  for (let i = 0; i < 6; i++) await pedir(b, "/api/atendimento/chamado", { json: { assunto: "duvida", mensagem: `dúvida número ${i}` }, ip: sim.novoIp() });
  const n = (await json(await pedir(b, "/api/atendimento/chamado"))).chamados.length;
  conferir(n <= 5, `limite de chamados por dia/rajada (${n})`);
});

await t.rodar();
