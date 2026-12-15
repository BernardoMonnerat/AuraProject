/**
 * Área 2: chat. Visitante (cota no banco, teto do servidor), conta grátis até o limite do dia e do mês, pedidos
 * simultâneos no limite, parar no meio ('parado' com custo), conexão caindo, erro antes do texto, perguntas da
 * Equipe de IAs, divergência, modelos top no grátis, envio de arquivo (bomba de zip, tamanho), imagem em Markdown
 * e corpo grande sem Content-Length.
 */
import http from "node:http";
import { createHmac } from "node:crypto";
import { createRequire } from "node:module";
import path from "node:path";
import { RAIZ_APP, SEGREDOS, URL_APP } from "../comum.mjs";
import { area, conferir, nota, sim, esperar, novaConta, pedir, json, chat, linha, definirPlano, definirUso, hoje, abrirNavegador, contextoLogado } from "./base.mjs";

const t = area("chat");
const JSZip = createRequire(path.join(RAIZ_APP, "package.json"))("jszip");
const PREMIUM = "claude-sonnet"; // premium: true no lib/models.catalog.json
const CURTO = "Diga oi agora"; // menos de 18 caracteres: não chama o intérprete da Equipe de IAs

const chaveVisitante = (ip) => "v:" + createHmac("sha256", SEGREDOS.salVisitante).update(ip).digest("hex").slice(0, 32);
const usoVisitante = (chave) => linha("select pedidos, custo::float8 custo from uso_visitantes where chave = $1 and dia = $2", [chave, hoje()]);
async function definirUsoVisitante(chave, pedidos, custo = 0) {
  await sim.sql("insert into uso_visitantes (chave, dia, pedidos, custo) values ($1, $2, $3, $4) on conflict (chave, dia) do update set pedidos = excluded.pedidos, custo = excluded.custo", [chave, hoje(), pedidos, custo]);
}
/** Mexe num total do servidor (__total__ dos visitantes, __gratis__ do plano grátis) só durante `fn`, e devolve o valor. */
async function comTotal(chave, custo, fn) {
  const antes = await usoVisitante(chave);
  await definirUsoVisitante(chave, antes?.pedidos ?? 0, custo);
  try {
    return await fn();
  } finally {
    await definirUsoVisitante(chave, antes?.pedidos ?? 0, antes?.custo ?? 0);
  }
}
const ledger = (userId) => sim.sql("select status, error_code, estimated_cost::float8 custo, completion_tokens, kind from model_requests where user_id = $1 order by created_at", [userId]);
const pedidosHoje = async (userId) => Number((await linha("select requests from usage where user_id = $1 and day = $2", [userId, hoje()]))?.requests ?? 0);

// ------------------------------------------------------------------------------------------------
t.cenario("visitante: cota do dia no banco, devolução quando falha, modelo top recusado e teto do servidor", async () => {
  const ip = sim.novoIp();
  const chave = chaveVisitante(ip);
  const r = await chat(null, { prompt: "Oi, tudo bem?" }, { ip });
  conferir(r.status === 200 && r.texto.includes("Resposta simulada") && r.headers.get("x-aura-restantes") === "14", `visitante pergunta → ${r.status}, restam ${r.headers.get("x-aura-restantes")}`);
  const u1 = await usoVisitante(chave);
  conferir(u1?.pedidos === 1 && u1.custo > 0, `uso_visitantes (resumo do IP, sem o IP): ${JSON.stringify(u1)}`);
  conferir(!(await linha("select 1 from uso_visitantes where chave like $1", [`%${ip}%`])), "o IP não aparece no banco");
  await sim.modoOpenRouter({ modo: "erro5xx", vezes: 1 });
  const falha = await chat(null, { prompt: "Oi de novo" }, { ip });
  conferir(falha.tipos.includes("error") && !falha.texto, `resposta que falhou antes do texto: eventos ${falha.tipos.join(",")}`);
  conferir((await usoVisitante(chave)).pedidos === 1, "a pergunta que falhou foi devolvida (continua 1)");
  const top = await chat(null, { prompt: "Oi", mode: PREMIUM }, { ip });
  conferir(top.status === 403 && top.corpo?.error?.code === "plan_required", `visitante pedindo ${PREMIUM} → ${top.status} ${top.corpo?.error?.code}`);
  await definirUsoVisitante(chave, 15, u1.custo);
  const fim = await chat(null, { prompt: "Mais uma" }, { ip });
  conferir(fim.status === 429 && fim.corpo?.error?.code === "guest_limit", `16ª pergunta do dia → ${fim.status} ${fim.corpo?.error?.code}`);
  await comTotal("__total__", 1.5, async () => {
    const outro = await chat(null, { prompt: "Oi" }, { ip: sim.novoIp() });
    conferir(outro.status === 429 && outro.corpo?.error?.code === "guest_limit", `teto de todos os visitantes do dia (US$ 1) estourado → visitante novo recebe ${outro.status}`);
  });
});

// ------------------------------------------------------------------------------------------------
t.cenario("visitante: perguntas simultâneas na última da cota não passam juntas", async () => {
  const ip = sim.novoIp();
  const chave = chaveVisitante(ip);
  await definirUsoVisitante(chave, 14, 0);
  await sim.modoOpenRouter({ atrasoMs: 120, pedacos: 10 });
  const rs = await Promise.all(Array.from({ length: 5 }, () => chat(null, { prompt: CURTO }, { ip })));
  const ok = rs.filter((r) => r.status === 200).length;
  const u = await usoVisitante(chave);
  nota(`5 em paralelo com 14/15 usadas: ${ok} responderam, uso_visitantes.pedidos = ${u.pedidos}`);
  conferir(ok === 1 && u.pedidos <= 15, `só 1 das 5 passa e a cota não passa de 15 (passaram ${ok}, pedidos = ${u.pedidos})`);
});

// ------------------------------------------------------------------------------------------------
t.cenario("conta grátis: limite de pedidos e de gasto do dia", async () => {
  const u = await novaConta("Gabi Grátis");
  await definirUso(u.id, { pedidos: 29, custo: 0.01 });
  const ok = await chat(u, { prompt: CURTO });
  conferir(ok.status === 200 && ok.tipos.includes("done"), `30º pedido do dia → ${ok.status}`);
  conferir((await pedidosHoje(u.id)) === 30, "usage.requests = 30");
  const nao = await chat(u, { prompt: CURTO });
  conferir(nao.status === 429 && nao.corpo?.error?.code === "daily_limit", `31º → ${nao.status} ${nao.corpo?.error?.code}`);
  conferir((await pedidosHoje(u.id)) === 30, "o recusado não contou");
  const v = await novaConta("Gasto do Dia");
  await definirUso(v.id, { pedidos: 3, custo: 0.15 });
  const g = await chat(v, { prompt: CURTO });
  conferir(g.status === 429 && g.corpo?.error?.code === "daily_limit", `gasto do dia em US$ 0,15 (teto do grátis) → ${g.status}`);
  const uso = await pedir(u, "/api/uso");
  const ju = await json(uso);
  nota(`/api/uso: ${JSON.stringify(ju).slice(0, 200)}`);
  conferir(uso.status === 200, `GET /api/uso → ${uso.status}`);
});

// ------------------------------------------------------------------------------------------------
t.cenario("conta grátis: teto do mês e teto do plano grátis do servidor", async () => {
  const u = await novaConta("Mia Mensal");
  const dia1 = `${hoje().slice(0, 8)}01`;
  if (dia1 === hoje()) nota("hoje é dia 1: o gasto do mês cai no mesmo dia (o bloqueio pode vir como daily_limit)");
  await definirUso(u.id, { dia: dia1, pedidos: 5, custo: 1.0 });
  const r = await chat(u, { prompt: CURTO });
  conferir(r.status === 429 && ["monthly_limit", "daily_limit"].includes(r.corpo?.error?.code), `gasto do mês em US$ 1 (teto do grátis) → ${r.status} ${r.corpo?.error?.code}`);
  const pro = await novaConta("Pro Fora do Teto");
  await definirPlano(pro.id, "pro");
  const gratis = await novaConta("Grátis no Teto");
  await comTotal("__gratis__", 3.5, async () => {
    const g = await chat(gratis, { prompt: CURTO });
    conferir(g.status === 429 && g.corpo?.error?.code === "daily_limit", `teto do plano grátis inteiro (US$ 3) estourado → conta grátis recebe ${g.status}`);
    const p = await chat(pro, { prompt: CURTO });
    conferir(p.status === 200, `conta Pro continua → ${p.status}`);
  });
  const antes = await usoVisitante("__gratis__");
  await chat(gratis, { prompt: CURTO });
  const depois = await usoVisitante("__gratis__");
  conferir(depois.custo > (antes?.custo ?? 0), `o gasto da conta grátis soma no teto do servidor (${antes?.custo ?? 0} → ${depois.custo})`);
});

// ------------------------------------------------------------------------------------------------
t.cenario("pedidos simultâneos no último pedido do dia não passam juntos do teto", async () => {
  const u = await novaConta("Paula Paralela");
  await definirUso(u.id, { pedidos: 29, custo: 0.01 });
  await sim.modoOpenRouter({ atrasoMs: 120, pedacos: 10 });
  const rs = await Promise.all(Array.from({ length: 4 }, () => chat(u, { prompt: CURTO })));
  const passaram = rs.filter((r) => r.status === 200).length;
  const total = await pedidosHoje(u.id);
  nota(`4 em paralelo com 29/30 usados: ${passaram} responderam (${rs.map((r) => r.status).join(", ")}), usage.requests = ${total}`);
  conferir(passaram === 1 && total <= 30, `só 1 passa e o dia não passa de 30 pedidos (passaram ${passaram}, requests = ${total})`);
});

// ------------------------------------------------------------------------------------------------
t.cenario("simultâneos: no máximo maxConcurrent respostas rodando ao mesmo tempo (grátis = 4)", async () => {
  const u = await novaConta("Sid Simultâneo");
  await sim.modoOpenRouter({ atrasoMs: 150, pedacos: 12 });
  // Como o Comparar faz (3 colunas de uma vez): todas passam.
  const tres = await Promise.all(Array.from({ length: 3 }, (_, i) => chat(u, { prompt: `${CURTO} ${i}`, kind: "compare", persist: false })));
  conferir(tres.every((r) => r.status === 200), `3 ao mesmo tempo (Comparar) → ${tres.map((r) => r.status).join(", ")}`);
  const v = await novaConta("Sid Rajada");
  const rs = await Promise.all(Array.from({ length: 6 }, (_, i) => chat(v, { prompt: `${CURTO} ${i}` })));
  const ok = rs.filter((r) => r.status === 200).length;
  const codigos = rs.filter((r) => r.status !== 200).map((r) => `${r.status}/${r.corpo?.error?.code}`);
  nota(`6 ao mesmo tempo: ${ok} responderam; recusados: ${codigos.join(", ")}`);
  conferir(ok <= 4, `no máximo 4 respondem (${ok})`);
  const pend = await linha("select count(*)::int n from model_requests where user_id = $1 and status = 'pending'", [v.id]);
  conferir(pend.n === 0, "nenhuma linha 'pending' sobrou (recusados descartados, respondidos fechados)");
});

// ------------------------------------------------------------------------------------------------
t.cenario("parar no meio conta como 'parado' com custo estimado (e o registro fecha com a conexão caindo)", async () => {
  await sim.modoOpenRouter({ modo: "lento", atrasoMs: 250, pedacos: 30 });
  // 1) O navegador para (AbortController).
  const u = await novaConta("Pedro Para");
  const ac = new AbortController();
  const r = await pedir(u, "/api/chat", { json: { prompt: CURTO, mode: "auto", kind: "chat", persist: true }, sinal: ac.signal });
  const leitor = r.body.getReader();
  let recebido = "";
  while (!recebido.includes('"delta"') || recebido.split('"delta"').length < 4) recebido += new TextDecoder().decode((await leitor.read()).value);
  ac.abort();
  const l1 = await sim.esperarAte(async () => (await ledger(u.id)).find((x) => x.status !== "pending"), { ms: 20_000 });
  conferir(l1.status === "parado" && l1.error_code === "stopped" && l1.custo > 0, `model_requests: ${l1.status}/${l1.error_code}, custo estimado US$ ${l1.custo}`);
  conferir((await pedidosHoje(u.id)) === 1, "conta 1 pedido em usage");
  const msg = await linha("select content from messages where user_id = $1 and role = 'assistant'", [u.id]);
  conferir(msg && msg.content.length > 0 && !msg.content.includes("Fim da resposta simulada"), `a resposta parcial ficou salva (${msg?.content.length} caracteres)`);
  // 2) A conexão cai (socket destruído no meio do stream, sem aviso).
  const v = await novaConta("Vera Cai");
  await new Promise((ok, erro) => {
    const corpo = JSON.stringify({ prompt: CURTO, mode: "auto", kind: "chat", persist: true });
    const req = http.request(`${URL_APP}/api/chat`, { method: "POST", headers: { "Content-Type": "application/json", "Content-Length": Buffer.byteLength(corpo), Origin: URL_APP, Cookie: v.cookie, "x-forwarded-for": v.ip } }, (res) => {
      let n = 0;
      res.on("data", () => {
        if (++n === 4) {
          req.destroy();
          ok();
        }
      });
      res.on("error", () => ok());
    });
    req.on("error", () => ok());
    req.end(corpo);
    setTimeout(() => erro(new Error("sem dados do stream")), 15_000);
  });
  const l2 = await sim.esperarAte(async () => (await ledger(v.id)).find((x) => x.status !== "pending"), { ms: 25_000 });
  conferir(l2.status === "parado" && l2.custo > 0, `conexão caiu → model_requests ${l2.status}, custo US$ ${l2.custo}`);
  conferir((await pedidosHoje(v.id)) === 1, "e contou na cota");
});

// ------------------------------------------------------------------------------------------------
t.cenario("erro antes de qualquer texto não conta; erro depois do texto conta como 'parado'", async () => {
  const u = await novaConta("Ernesto Erro");
  await sim.modoOpenRouter({ modo: "erro5xx", vezes: 1 });
  const r = await chat(u, { prompt: CURTO });
  conferir(r.tipos.includes("error") && !r.tipos.includes("done") && !r.texto, `provedor 502 antes do texto → eventos ${r.tipos.join(",")}`);
  const l = await sim.esperarAte(async () => (await ledger(u.id)).find((x) => x.status !== "pending"), { ms: 10_000 });
  conferir(l.status === "error" && !(l.custo > 0), `model_requests: ${l.status}, sem custo`);
  conferir((await pedidosHoje(u.id)) === 0, "usage.requests = 0 (não contou)");
  const v = await novaConta("Meio Erro");
  await sim.modoOpenRouter({ modo: "erro_no_meio", vezes: 1 });
  const r2 = await chat(v, { prompt: CURTO });
  conferir(r2.texto.length > 0 && r2.tipos.includes("error"), `erro no meio do stream: ${r2.texto.length} caracteres antes do erro`);
  const l2 = await sim.esperarAte(async () => (await ledger(v.id)).find((x) => x.status !== "pending"), { ms: 10_000 });
  conferir(l2.status === "parado" && l2.custo > 0, `model_requests: ${l2.status}, custo estimado US$ ${l2.custo}`);
  conferir((await pedidosHoje(v.id)) === 1, "contou 1 pedido");
});

// ------------------------------------------------------------------------------------------------
t.cenario("perguntas da Equipe de IAs contam como pedido (com o custo do intérprete)", async () => {
  const u = await novaConta("Quésia Pergunta");
  await sim.modoOpenRouter({ interprete: "perguntas" });
  const r = await chat(u, { prompt: "Monte um plano de marketing completo para a minha loja de bairro" });
  conferir(r.status === 200 && Array.isArray(r.corpo?.perguntas) && r.corpo.perguntas.length === 2, `o intérprete devolveu ${r.corpo?.perguntas?.length} perguntas`);
  const l = await ledger(u.id);
  conferir(l.length === 1 && l[0].status === "ok" && l[0].custo > 0, `model_requests: ${l.map((x) => `${x.status}/US$ ${x.custo}`).join(", ")}`);
  conferir((await pedidosHoje(u.id)) === 1, "usage.requests = 1");
  const msgs = await linha("select count(*)::int n from messages where user_id = $1", [u.id]);
  conferir(msgs.n === 0, "nada salvo na conversa ainda (a pessoa responde depois)");
  await sim.modoOpenRouter({ interprete: "normal" });
  const seguir = await chat(u, { prompt: "Monte um plano de marketing completo para a minha loja de bairro", seguir: true });
  conferir(seguir.tipos.includes("done"), "respondendo (seguir: true), a resposta vem");
  conferir((await pedidosHoje(u.id)) === 2, "e conta mais 1 (2 no total)");
});

// ------------------------------------------------------------------------------------------------
t.cenario("divergência: conta como pedido e respeita o plano de quem tem conta", async () => {
  const corpo = { pergunta: "Quantos estados tem o Brasil?", respostas: [{ modelo: "GPT", texto: "26 estados e o DF." }, { modelo: "Claude", texto: "27 unidades federativas." }], lang: "pt" };
  const u = await novaConta("Dora Diverge");
  const r = await pedir(u, "/api/divergencia", { json: corpo });
  const j = await json(r);
  conferir(r.status === 200 && j.nivel === "parcial" && j.pontos[0]?.posicoes?.length === 2, `POST /api/divergencia → ${r.status} ${j?.nivel}`);
  const l = await linha("select kind, status from model_requests where user_id = $1", [u.id]);
  conferir(l?.kind === "divergencia" && l.status === "ok" && (await pedidosHoje(u.id)) === 1, "registrada como pedido (kind divergencia) e contada");
  const cheio = await novaConta("Dora Cheia");
  await definirUso(cheio.id, { pedidos: 30 });
  const r2 = await pedir(cheio, "/api/divergencia", { json: corpo });
  conferir(r2.status === 429, `grátis no limite do dia → ${r2.status}`);
  const vencido = await novaConta("Pro Vencido");
  await definirPlano(vencido.id, "pro", { dias: -10 });
  await definirUso(vencido.id, { pedidos: 30 });
  const r3 = await pedir(vencido, "/api/divergencia", { json: corpo });
  conferir(r3.status === 429, `Pro vencido há 10 dias com 30 pedidos (limite do grátis) → ${r3.status}`);
  const ip = sim.novoIp();
  await definirUsoVisitante(chaveVisitante(ip), 15);
  const r4 = await pedir(null, "/api/divergencia", { json: corpo, ip });
  conferir(r4.status === 429, `visitante sem cota → ${r4.status}`);
});

// ------------------------------------------------------------------------------------------------
t.cenario("modelos top: recusados na escolha manual do grátis, liberados no Pro; Auto troca pelo incluído", async () => {
  const g = await novaConta("Grátis Top");
  const r = await chat(g, { prompt: CURTO, mode: PREMIUM });
  conferir(r.status === 403 && r.corpo?.error?.code === "plan_required", `grátis escolhendo ${PREMIUM} → ${r.status} ${r.corpo?.error?.code}`);
  conferir((await ledger(g.id)).length === 0, "nada registrado (nem cobrado)");
  const p = await novaConta("Pro Top");
  await definirPlano(p.id, "pro");
  const r2 = await chat(p, { prompt: CURTO, mode: PREMIUM });
  const meta = r2.eventos.find((e) => e.type === "meta");
  conferir(r2.status === 200 && meta?.model?.id === PREMIUM, `Pro escolhendo ${PREMIUM} → ${r2.status}, respondeu ${meta?.model?.id}`);
  const r3 = await chat(g, { prompt: CURTO, mode: "think" });
  const meta3 = r3.eventos.find((e) => e.type === "meta");
  conferir(r3.status === 200 && meta3 && !/claude-sonnet|gpt-5\.4"|gemini-3\.1-pro/.test(meta3.model.openRouterId), `grátis no modo "think" → ${meta3?.model?.id} (não premium)`);
});

// ------------------------------------------------------------------------------------------------
async function enviarArquivo(u, nome, bytes, tipo = "application/octet-stream") {
  const fd = new FormData();
  fd.append("arquivo", new Blob([bytes], { type: tipo }), nome);
  const enviar = () => pedir(u, "/api/arquivo", { metodo: "POST", corpo: fd });
  // Depois de recusar um arquivo grande o servidor fecha a conexão; se o Node a reaproveitar, o envio cai: tenta numa nova.
  const r = await enviar().catch(enviar);
  return { status: r.status, j: await json(r) };
}
/** Zip com uma entrada de `mb` MB de zeros e, se `mentir`, o tamanho descompactado declarado trocado por 1000 bytes. */
async function zipBomba(nomeEntrada, mb, mentir) {
  const z = new JSZip();
  z.file("[Content_Types].xml", "<Types/>");
  z.file(nomeEntrada, Buffer.alloc(mb * 1024 * 1024, 0x20));
  const buf = Buffer.from(await z.generateAsync({ type: "nodebuffer", compression: "DEFLATE", compressionOptions: { level: 9 } }));
  if (!mentir) return buf;
  const real = mb * 1024 * 1024;
  for (let i = 0; i < buf.length - 4; i++) {
    const sig = buf.readUInt32LE(i);
    if (sig === 0x04034b50 && buf.readUInt32LE(i + 22) === real) buf.writeUInt32LE(1000, i + 22);
    if (sig === 0x02014b50 && buf.readUInt32LE(i + 24) === real) buf.writeUInt32LE(1000, i + 24);
  }
  return buf;
}

t.cenario("envio de arquivo: texto e planilha lidos; bomba de zip, tamanho e tipo recusados", async () => {
  const u = await novaConta("Ari Arquivo");
  const txt = await enviarArquivo(u, "notas.txt", Buffer.from("linha 1\nlinha 2 com acentuação"), "text/plain");
  conferir(txt.status === 200 && txt.j.texto.includes("acentuação"), `notas.txt → ${txt.status}, ${txt.j.caracteres} caracteres`);
  const x = new JSZip();
  x.file("xl/workbook.xml", '<workbook><sheets><sheet name="Vendas" sheetId="1"/></sheets></workbook>');
  x.file("xl/sharedStrings.xml", "<sst><si><t>Produto</t></si><si><t>Café</t></si></sst>");
  x.file("xl/worksheets/sheet1.xml", '<worksheet><sheetData><row r="1"><c r="A1" t="s"><v>0</v></c><c r="B1"><v>10</v></c></row><row r="2"><c r="A2" t="s"><v>1</v></c><c r="B2"><v>25</v></c></row></sheetData></worksheet>');
  const xlsx = await enviarArquivo(u, "vendas.xlsx", await x.generateAsync({ type: "nodebuffer" }));
  conferir(xlsx.status === 200 && xlsx.j.texto.includes("Aba: Vendas") && xlsx.j.texto.includes("Café,25"), `vendas.xlsx → ${xlsx.status}: ${JSON.stringify(xlsx.j.texto)}`);
  const bomba = await zipBomba("word/document.xml", 60, false);
  const b1 = await enviarArquivo(u, "bomba.docx", bomba);
  conferir(b1.status === 413 && b1.j.erro === "descompactado", `.docx com 60 MB descompactados (${(bomba.length / 1024).toFixed(0)} KB no envio) → ${b1.status} ${b1.j.erro}`);
  const mentirosa = await zipBomba("xl/sharedStrings.xml", 30, true);
  const b2 = await enviarArquivo(u, "mentira.xlsx", mentirosa);
  conferir(b2.status === 413 && b2.j.erro === "descompactado", `.xlsx que declara 1 KB e descompacta 30 MB → ${b2.status} ${b2.j.erro}`);
  const muitas = new JSZip();
  for (let i = 0; i < 5100; i++) muitas.file(`x/${i}.xml`, "a");
  const b3 = await enviarArquivo(u, "muitas.docx", await muitas.generateAsync({ type: "nodebuffer" }));
  conferir(b3.status === 413, `.docx com 5.100 entradas → ${b3.status} ${b3.j.erro}`);
  const grande = await enviarArquivo(u, "grande.txt", Buffer.alloc(11 * 1024 * 1024, 0x61), "text/plain");
  conferir(grande.status === 413, `arquivo de 11 MB → ${grande.status} ${grande.j?.erro}`);
  // Sem Content-Length (chunked): o limite conta os bytes de verdade.
  const limite = "----aura" + Date.now();
  const partes = [Buffer.from(`--${limite}\r\nContent-Disposition: form-data; name="arquivo"; filename="g.txt"\r\nContent-Type: text/plain\r\n\r\n`), Buffer.alloc(11 * 1024 * 1024, 0x62), Buffer.from(`\r\n--${limite}--\r\n`)];
  const stream = new ReadableStream({ start(c) { for (const p of partes) for (let i = 0; i < p.length; i += 65536) c.enqueue(p.subarray(i, i + 65536)); c.close(); } });
  const rc = await fetch(`${URL_APP}/api/arquivo`, { method: "POST", body: stream, duplex: "half", headers: { "Content-Type": `multipart/form-data; boundary=${limite}`, Cookie: u.cookie, Origin: URL_APP, "x-forwarded-for": u.ip } });
  const jc = await json(rc);
  // O middleware do Next corta corpos acima de 10 MB antes da rota (middlewareClientMaxBodySize): o multipart chega
  // truncado e a rota responde "ilegivel" (400) em vez de "grande" (413). Recusado do mesmo jeito.
  if (rc.status === 400) nota(`chunked acima de 10 MB chega cortado pelo middleware do Next: ${rc.status} ${jc?.erro} (devia ser 413 "grande")`);
  conferir((rc.status === 413 || (rc.status === 400 && jc?.erro === "ilegivel")) && !jc?.texto, `11 MB sem Content-Length (chunked) → ${rc.status} ${jc?.erro} (recusado, sem texto)`);
  const exe = await enviarArquivo(u, "programa.exe", Buffer.from("MZ...."));
  conferir(exe.status === 400 && exe.j.erro === "tipo", `programa.exe → ${exe.status} ${exe.j.erro}`);
  const anon = await enviarArquivo(null, "notas.txt", Buffer.from("oi"), "text/plain");
  conferir(anon.status === 401, `sem conta → ${anon.status}`);
});

// ------------------------------------------------------------------------------------------------
t.cenario("imagem em Markdown na resposta não carrega (só o texto alternativo aparece)", async () => {
  let acessos = 0;
  const espiao = http.createServer((req, res) => {
    acessos++;
    res.writeHead(200, { "Content-Type": "image/png" });
    res.end();
  });
  await new Promise((ok) => espiao.listen(0, "127.0.0.1", ok));
  const alvo = `http://127.0.0.1:${espiao.address().port}/vaza.png?d=segredo`;
  const u = await novaConta("Iris Imagem");
  const nav = await abrirNavegador();
  try {
    const ctx = await contextoLogado(nav, u);
    const p = await ctx.newPage();
    const erros = [];
    p.on("pageerror", (e) => erros.push(e.message));
    await p.goto(`${URL_APP}/app`);
    const csp = (await (await fetch(`${URL_APP}/app`, { headers: { Cookie: u.cookie } })).headers.get("content-security-policy")) ?? "";
    const img = /img-src ([^;]+)/.exec(csp)?.[1] ?? "";
    conferir(img && !img.includes("*.supabase.co") && !/\s\*(\s|$)/.test(img), `CSP img-src sem curinga: "${img}"`);
    await p.locator("textarea").first().fill(`Mostre ![alt-secreto-123](${alvo})`);
    await p.locator("textarea").first().press("Enter");
    await p.getByText("Fim da resposta simulada").first().waitFor({ timeout: 30_000 });
    const imgs = await p.locator(`img[src*="127.0.0.1:${espiao.address().port}"]`).count();
    const texto = await p.locator("main").innerText();
    conferir(imgs === 0, "nenhum <img> com o endereço da resposta");
    conferir(texto.includes("alt-secreto-123"), "o texto alternativo aparece no lugar");
    await esperar(500);
    conferir(acessos === 0, `o servidor "espião" não recebeu nenhum pedido (${acessos})`);
    conferir(!erros.length, `sem erro de JavaScript (${erros.join(" | ") || "nenhum"})`);
  } finally {
    await nav.close();
    espiao.close();
  }
});

// ------------------------------------------------------------------------------------------------
t.cenario("corpo grande: 413 com e sem Content-Length (chunked), logado e visitante", async () => {
  const u = await novaConta("Caco Corpo");
  const enorme = JSON.stringify({ prompt: "x".repeat(600_000) });
  const r1 = await pedir(u, "/api/chat", { metodo: "POST", corpo: enorme, cabecalhos: { "Content-Type": "application/json" } });
  conferir(r1.status === 413, `600 KB com Content-Length → ${r1.status}`);
  for (const [quem, cookie] of [["logado", u.cookie], ["visitante", undefined]]) {
    const pedacos = Buffer.from(enorme);
    const stream = new ReadableStream({ start(c) { for (let i = 0; i < pedacos.length; i += 32_768) c.enqueue(pedacos.subarray(i, i + 32_768)); c.close(); } });
    const r = await fetch(`${URL_APP}/api/chat`, { method: "POST", body: stream, duplex: "half", headers: { "Content-Type": "application/json", Origin: URL_APP, "x-forwarded-for": sim.novoIp(), ...(cookie ? { Cookie: cookie } : {}) } });
    conferir(r.status === 413, `600 KB sem Content-Length (${quem}) → ${r.status}`);
  }
  const fora = await pedir(u, "/api/chat", { json: { prompt: "oi" }, origem: false, cabecalhos: { Origin: "https://outro.exemplo" } });
  conferir(fora.status === 403, `chat chamado de outro site → ${fora.status}`);
  const form = await pedir(u, "/api/chat", { metodo: "POST", corpo: "prompt=oi", cabecalhos: { "Content-Type": "application/x-www-form-urlencoded" } });
  conferir(form.status === 415, `corpo de formulário → ${form.status}`);
  conferir((await ledger(u.id)).length === 0, "nada registrado");
});

await t.rodar();
