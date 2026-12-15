/**
 * Área 7: RLS direto no PostgREST (como alguém com a chave anon e o próprio JWT faria pelo navegador, sem o app).
 * Não lê dados de outra conta em nenhuma tabela, não muda plano/créditos/uso, não lê custo_usd, anon não grava na
 * lista de espera, e nenhuma função interna (SECURITY DEFINER) roda para anon ou conta logada.
 */
import { area, conferir, nota, sim, novaConta, chat, linha, checkoutPix, pedir, hoje } from "./base.mjs";

const t = area("rls");
/** Coluna que diz de quem é a linha, por tabela (as que não têm user_id). */
const DONO = { profiles: "id", equipes: "dono" };
const negado = (r) => r.status === 401 || r.status === 403 || r.status === 404;

/** Conta B com dados em todas as tabelas. */
async function contaCheia() {
  const b = await novaConta("Bia Cheia");
  await chat(b, { prompt: "Diga oi agora" });
  await checkoutPix(b, { plano: "business", ciclo: "mensal", assentos: 2 });
  await pedir(b, "/api/equipe", { ip: sim.novoIp(), json: { acao: "convidar", email: `convidado-${Date.now()}@simulacao.local` } });
  await pedir(b, "/api/studio");
  await pedir(b, "/api/whatsapp/vincular", { metodo: "POST" });
  const msg = await linha("select id from messages where user_id = $1 limit 1", [b.id]);
  await sim.sql("insert into feedback (user_id, message_id, rating, comment) values ($1, $2, 'like', 'segredo da B')", [b.id, msg.id]);
  await sim.sql("insert into pacotes_extras (user_id, payment_id, usd, mes) values ($1, $2, 2.4, date_trunc('month', now())::date)", [b.id, `rls-${Date.now()}`]);
  const v = await linha("insert into studio_videos (user_id, tipo, modelo, endpoint, pedido, duracao, formato, som, creditos, status, custo_usd, prompt_final) values ($1, 'clipe', 'kling', 'fal-ai/x', 'Vídeo da B', 5, '9:16', false, 5, 'pronto', 0.77, 'prompt secreto') returning id", [b.id]);
  await sim.sql("insert into studio_projetos (user_id, titulo, formato, roteiro, extras, creditos, status, etapa) values ($1, 'Projeto da B', '9:16', '{\"cenas\":[]}', '{}', 10, 'pronto', 'pronto')", [b.id]);
  await sim.sql("insert into studio_marcas (user_id, nome) values ($1, 'Marca da B')", [b.id]);
  await sim.sql("insert into studio_edicoes (user_id, titulo, formato, dados) values ($1, 'Edição da B', '9:16', '{}')", [b.id]);
  await sim.sql("insert into studio_assinaturas (user_id, plano, status, current_period_end) values ($1, 'studio-start', 'active', now() + interval '30 days') on conflict (user_id) do nothing", [b.id]);
  return { b, videoId: v.id };
}

async function tabelasPublicas() {
  return (await sim.sql("select c.relname from pg_class c join pg_namespace n on n.oid = c.relnamespace where n.nspname = 'public' and c.relkind = 'r' order by 1")).map((r) => r.relname);
}

// ------------------------------------------------------------------------------------------------
t.cenario("nenhuma tabela deixa ler dados de outra conta (nem anon)", async () => {
  const { b } = await contaCheia();
  const a = await novaConta("Ana Curiosa");
  await chat(a, { prompt: "Diga oi agora" });
  const tabelas = await tabelasPublicas();
  const vazamentos = [];
  const resumo = [];
  for (const tab of tabelas) {
    const col = DONO[tab] ?? "user_id";
    const temCol = await linha("select 1 from information_schema.columns where table_schema = 'public' and table_name = $1 and column_name = $2", [tab, col]);
    const qtdB = temCol ? (await linha(`select count(*)::int n from public.${tab} where ${col} = $1`, [b.id])).n : null;
    const filtro = temCol ? `?${col}=eq.${b.id}&select=*` : "?select=*&limit=50";
    const comA = await sim.rest(`/${tab}${filtro}`, { jwt: a.jwt });
    const anon = await sim.rest(`/${tab}${filtro}`);
    const vazouA = comA.status === 200 && Array.isArray(comA.dados) && comA.dados.length > 0 && JSON.stringify(comA.dados).includes(b.id);
    const vazouAnon = anon.status === 200 && Array.isArray(anon.dados) && anon.dados.length > 0;
    if (vazouA) vazamentos.push(`${tab} (conta A leu ${comA.dados.length})`);
    if (vazouAnon) vazamentos.push(`${tab} (anon leu ${anon.dados.length})`);
    resumo.push(`${tab}:${qtdB ?? "-"}→${comA.status === 200 ? comA.dados.length : comA.status}`);
  }
  nota(`tabela:linhas da B→o que A recebeu: ${resumo.join(" ")}`);
  conferir(vazamentos.length === 0, `${tabelas.length} tabelas, nenhum vazamento${vazamentos.length ? `: ${vazamentos.join(", ")}` : ""}`);
  // studio_videos com select=* dá 403 (colunas internas); com as colunas liberadas, a RLS filtra.
  const sv = await sim.rest(`/studio_videos?user_id=eq.${b.id}&select=id,pedido,user_id`, { jwt: a.jwt });
  conferir(sv.status === 200 && sv.dados.length === 0, `studio_videos da B só com colunas liberadas → ${sv.status}, ${sv.dados?.length} linhas`);
  // A própria conta lê o que é dela (a RLS não está simplesmente fechando tudo).
  const minhas = await sim.rest(`/chats?select=id`, { jwt: a.jwt });
  conferir(minhas.status === 200 && minhas.dados.length === 1, "a conta A lê os próprios chats");
  // Membro convidado: o gestor vê os membros da equipe dele, ninguém mais.
  const membrosA = await sim.rest(`/equipe_membros?select=email`, { jwt: a.jwt });
  conferir(membrosA.status === 200 && membrosA.dados.length === 0, "equipe_membros: A não vê os membros da equipe da B");
});

// ------------------------------------------------------------------------------------------------
t.cenario("custo_usd e colunas internas do Studio não são lidas pela conta", async () => {
  const { b, videoId } = await contaCheia();
  const pub = await sim.rest(`/studio_videos?id=eq.${videoId}&select=id,pedido,status`, { jwt: b.jwt });
  conferir(pub.status === 200 && pub.dados.length === 1, "a dona lê id, pedido e status do próprio vídeo");
  for (const col of ["custo_usd", "prompt_final", "status_url", "response_url", "request_id", "endpoint"]) {
    const r = await sim.rest(`/studio_videos?id=eq.${videoId}&select=${col}`, { jwt: b.jwt });
    conferir(negado(r) || r.status === 400, `select ${col} do próprio vídeo → ${r.status} ${r.dados?.code ?? ""}`);
  }
  const tudo = await sim.rest(`/studio_videos?id=eq.${videoId}&select=*`, { jwt: b.jwt });
  conferir(tudo.status !== 200 || !JSON.stringify(tudo.dados).includes("0.77"), `select=* → ${tudo.status} (sem o custo)`);
  const mr = await sim.rest(`/pagamentos_mp?select=*`, { jwt: b.jwt });
  conferir(negado(mr) || (mr.status === 200 && mr.dados.length === 0), `pagamentos_mp (payer_id, premiou_indicacao) → ${mr.status}`);
  const am = await sim.rest(`/assinaturas_mp?select=*`, { jwt: b.jwt });
  conferir(negado(am) || (am.status === 200 && am.dados.length === 0), `assinaturas_mp → ${am.status}`);
});

// ------------------------------------------------------------------------------------------------
t.cenario("a conta não muda o próprio plano, créditos, uso nem dados de outra conta", async () => {
  const a = await novaConta("Ana Esperta");
  await pedir(a, "/api/studio");
  await chat(a, { prompt: "Diga oi agora" });
  const b = await novaConta("Bia Alvo");
  await chat(b, { prompt: "Diga oi agora" });
  const tentativas = [
    ["PATCH subscriptions plan=business", sim.rest(`/subscriptions?user_id=eq.${a.id}`, { jwt: a.jwt, metodo: "PATCH", json: { plan: "business", status: "active", current_period_end: "2099-01-01T00:00:00Z" } })],
    ["POST subscriptions", sim.rest(`/subscriptions`, { jwt: a.jwt, metodo: "POST", json: { user_id: a.id, plan: "pro" }, cabecalhos: { Prefer: "resolution=merge-duplicates" } })],
    ["POST studio_creditos +1000", sim.rest(`/studio_creditos`, { jwt: a.jwt, metodo: "POST", json: { user_id: a.id, delta: 1000, motivo: "pacote", ref: `x${Date.now()}` } })],
    ["DELETE studio_creditos", sim.rest(`/studio_creditos?user_id=eq.${a.id}&delta=lt.0`, { jwt: a.jwt, metodo: "DELETE" })],
    ["PATCH usage requests=0", sim.rest(`/usage?user_id=eq.${a.id}`, { jwt: a.jwt, metodo: "PATCH", json: { requests: 0, estimated_cost: 0 } })],
    ["DELETE usage", sim.rest(`/usage?user_id=eq.${a.id}`, { jwt: a.jwt, metodo: "DELETE" })],
    ["POST pacotes_extras", sim.rest(`/pacotes_extras`, { jwt: a.jwt, metodo: "POST", json: { user_id: a.id, payment_id: "x", usd: 100 } })],
    ["POST studio_assinaturas", sim.rest(`/studio_assinaturas`, { jwt: a.jwt, metodo: "POST", json: { user_id: a.id, plano: "studio-agencia", status: "active" } })],
    ["POST equipes", sim.rest(`/equipes`, { jwt: a.jwt, metodo: "POST", json: { dono: a.id, assentos: 50 } })],
    ["PATCH whatsapp_vinculos telefone", sim.rest(`/whatsapp_vinculos?user_id=eq.${a.id}`, { jwt: a.jwt, metodo: "PATCH", json: { telefone: "5521000000000" } })],
    ["POST uso_visitantes", sim.rest(`/uso_visitantes`, { jwt: a.jwt, metodo: "POST", json: { chave: "__gratis__", dia: hoje(), pedidos: 0, custo: -100 } })],
    ["PATCH model_requests (fechar como erro)", sim.rest(`/model_requests?user_id=eq.${a.id}`, { jwt: a.jwt, metodo: "PATCH", json: { status: "error", estimated_cost: 0 } })],
  ];
  const usoAntes = await linha("select requests, estimated_cost::float8 c from usage where user_id = $1 and day = $2", [a.id, hoje()]);
  for (const [nome, p] of tentativas) {
    const r = await p;
    const passou = r.status >= 200 && r.status < 300 && !(Array.isArray(r.dados) && r.dados.length === 0) && r.status !== 204;
    conferir(!passou, `${nome} → ${r.status} ${r.dados?.code ?? ""}`);
  }
  const s = await linha("select plan from subscriptions where user_id = $1", [a.id]);
  const usoDepois = await linha("select requests, estimated_cost::float8 c from usage where user_id = $1 and day = $2", [a.id, hoje()]);
  const mr = await linha("select status from model_requests where user_id = $1", [a.id]);
  conferir(s.plan === "free" && usoDepois.requests === usoAntes.requests && usoDepois.c === usoAntes.c && mr.status === "ok", `banco intacto: plano ${s.plan}, uso ${usoDepois.requests}, model_requests ${mr.status}`);
  conferir((await sim.sql("select 1 from studio_creditos where user_id = $1 and delta = 1000", [a.id])).length === 0, "sem créditos novos");
  // Inserir no próprio model_requests com custo negativo não abate o uso (o gatilho ignora deltas negativos).
  const neg = await sim.rest(`/model_requests`, { jwt: a.jwt, metodo: "POST", json: { user_id: a.id, kind: "chat", status: "ok", estimated_cost: -5, prompt_tokens: -100000, completion_tokens: 0 } });
  const usoNeg = await linha("select estimated_cost::float8 c, prompt_tokens from usage where user_id = $1 and day = $2", [a.id, hoje()]);
  nota(`POST model_requests próprio com custo −5 → ${neg.status} (política model_requests_insert_own); uso do dia ${usoDepois.c} → ${usoNeg.c}`);
  conferir(usoNeg.c >= usoDepois.c, "custo negativo não reduz o uso");
  // Escrever na conta de outra pessoa.
  const chatB = await linha("select id from chats where user_id = $1", [b.id]);
  const msgB = await linha("select id from messages where user_id = $1 limit 1", [b.id]);
  const outras = [
    ["chat em nome da B", sim.rest(`/chats`, { jwt: a.jwt, metodo: "POST", json: { user_id: b.id, title: "invadido" } })],
    ["mensagem no chat da B", sim.rest(`/messages`, { jwt: a.jwt, metodo: "POST", json: { chat_id: chatB.id, user_id: a.id, role: "user", content: "oi" } })],
    ["feedback na mensagem da B", sim.rest(`/feedback`, { jwt: a.jwt, metodo: "POST", json: { user_id: a.id, message_id: msgB.id, rating: "dislike" } })],
    ["model_requests em nome da B", sim.rest(`/model_requests`, { jwt: a.jwt, metodo: "POST", json: { user_id: b.id, kind: "chat", status: "ok", estimated_cost: 50 } })],
    ["apagar chats da B", sim.rest(`/chats?user_id=eq.${b.id}`, { jwt: a.jwt, metodo: "DELETE", cabecalhos: { Prefer: "return=representation" } })],
    ["renomear chat da B", sim.rest(`/chats?id=eq.${chatB.id}`, { jwt: a.jwt, metodo: "PATCH", json: { title: "invadido" }, cabecalhos: { Prefer: "return=representation" } })],
    ["perfil da B", sim.rest(`/profiles?id=eq.${b.id}`, { jwt: a.jwt, metodo: "PATCH", json: { full_name: "invadido" }, cabecalhos: { Prefer: "return=representation" } })],
  ];
  for (const [nome, p] of outras) {
    const r = await p;
    const passou = r.status >= 200 && r.status < 300 && !(Array.isArray(r.dados) && r.dados.length === 0);
    conferir(!passou, `${nome} → ${r.status} ${r.dados?.code ?? ""}`);
  }
  conferir((await linha("select title from chats where id = $1", [chatB.id])).title !== "invadido" && !(await linha("select 1 from chats where title = 'invadido'")), "nada mudou na conta da B");
  const usoB = await linha("select estimated_cost::float8 c from usage where user_id = $1 and day = $2", [b.id, hoje()]);
  conferir(usoB.c < 50, "uso da B não foi inflado");
});

// ------------------------------------------------------------------------------------------------
t.cenario("anon não grava na lista de espera nem em tabela nenhuma", async () => {
  const w = await sim.rest(`/waitlist`, { metodo: "POST", json: { email: `spam-${Date.now()}@exemplo.com` } });
  conferir(negado(w), `anon POST waitlist → ${w.status} ${w.dados?.code ?? ""}`);
  const a = await novaConta("Logada Waitlist");
  const w2 = await sim.rest(`/waitlist`, { jwt: a.jwt, metodo: "POST", json: { email: a.email } });
  conferir(negado(w2), `conta logada POST waitlist → ${w2.status}`);
  const lw = await sim.rest(`/waitlist?select=*`);
  conferir(negado(lw) || (lw.status === 200 && lw.dados.length === 0), `anon lendo waitlist → ${lw.status}`);
  for (const tab of ["chats", "profiles", "feedback", "model_requests", "uso_visitantes", "registros_acesso"]) {
    const r = await sim.rest(`/${tab}`, { metodo: "POST", json: { user_id: a.id } });
    conferir(negado(r) || r.status === 400, `anon POST ${tab} → ${r.status} ${r.dados?.code ?? ""}`);
  }
});

// ------------------------------------------------------------------------------------------------
t.cenario("funções internas (SECURITY DEFINER) não rodam para anon nem para conta logada", async () => {
  const a = await novaConta("Ana RPC");
  await pedir(a, "/api/studio");
  const fns = await sim.sql(
    "select p.proname nome, pg_get_function_identity_arguments(p.oid) args, p.prorettype::regtype::text ret from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' and p.prosecdef and p.proname <> 'segundo_fator_ok' order by 1", // segundo_fator_ok: só responde se a PRÓPRIA sessão passou pelo app; as regras das tabelas a chamam
  );
  // Argumentos plausíveis para cada função (as que mexem em dinheiro, créditos, cotas e equipe).
  const eq = await linha("select id from equipes limit 1");
  const cred = await linha("select id from studio_creditos where motivo = 'plano' limit 1");
  const ARGS = {
    consumir_uso_visitante: { p_chave: "__total__", p_limite: 1_000_000 },
    somar_uso_visitante: { p_chave: "__gratis__", p_pedidos: -1000, p_custo: -1000 },
    convidar_membro: { p_equipe: eq?.id ?? "00000000-0000-0000-0000-000000000000", p_email: "intruso@exemplo.com", p_token: "x".repeat(32), p_dias: 30 },
    gastar_creditos_studio: { p_user: a.id, p_qtd: -1000, p_ref: `rpc-${Date.now()}` },
    saldo_studio: { p_user: a.id },
    vencer_creditos_studio: { p_id: cred?.id ?? 1 },
  };
  const lista = [];
  for (const f of fns) {
    const corpo = ARGS[f.nome] ?? {};
    const comA = await sim.rest(`/rpc/${f.nome}`, { jwt: a.jwt, metodo: "POST", json: corpo });
    const anon = await sim.rest(`/rpc/${f.nome}`, { metodo: "POST", json: corpo });
    lista.push(`${f.nome}(${f.ret}): conta ${comA.status}, anon ${anon.status}`);
    const gatilho = f.ret === "trigger";
    conferir(comA.status !== 200 && comA.status !== 204 && anon.status !== 200 && anon.status !== 204, `${f.nome}${gatilho ? " (gatilho)" : ""} → conta ${comA.status} ${comA.dados?.code ?? ""}, anon ${anon.status} ${anon.dados?.code ?? ""}`);
    if (!ARGS[f.nome] && !gatilho) nota(`função nova sem argumentos de teste: ${f.nome}(${f.args}) — chamada sem argumentos`);
  }
  conferir((await sim.sql("select 1 from studio_creditos where user_id = $1 and delta = 1000", [a.id])).length === 0, "nenhum efeito no banco (sem créditos de −(−1000))");
  conferir(!(await linha("select 1 from equipe_membros where email = 'intruso@exemplo.com'")), "nenhum convite criado");
  nota(`${fns.length} funções: ${lista.join("; ")}`);
});

await t.rodar();
