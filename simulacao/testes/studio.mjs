/**
 * Área 4: Studio. Clipe e vídeo completo até "pronto" (um envio ao fal por etapa, mesmo com o aviso do fal chegando
 * repetido e ao mesmo tempo), moderação reprovando e fora do ar sem cobrar, 402 sem créditos, editor (envio assinado,
 * tipos, cota, guardar só caminhos próprios, duração medida no arquivo, acabamento acima de 3 min), marcas, apagar
 * vídeo, rotina diária (CRON_SECRET) e painel de custos (STUDIO_ADMINS).
 */
import fs from "node:fs";
import { SEGREDOS, URL_SUPABASE, VIDEO_5S } from "../comum.mjs";
import { area, conferir, nota, sim, esperar, novaConta, pedir, json, linha, definirPlano, saldoStudio, darCreditos, esperarVideo, esperarProjeto, isoDaqui } from "./base.mjs";

const t = area("studio");
const CRON = SEGREDOS.cron;
const PEDIDO = "Uma xícara de café sendo servida numa mesa de madeira, vapor subindo devagar";
const clipe = (u, extra = {}) => pedir(u, "/api/studio", { json: { pedido: PEDIDO, modelo: "hailuo", duracao: 6, formato: "9:16", som: false, lang: "pt", ...extra } });
const abrir = async (u) => json(await pedir(u, "/api/studio"));
const rotina = (segredo = CRON) => fetch(`${sim.URL_APP}/api/studio/rotina`, { headers: segredo ? { Authorization: `Bearer ${segredo}` } : {} });
const objeto = (nome) => linha("select name, metadata from storage.objects where bucket_id = 'studio' and name = $1", [nome]);
const enviosDe = async (ids) => (await sim.controle("/fal/envios")).filter((e) => ids.some((id) => e.webhook?.includes(`v=${id}`)));

/** Termina, um a um, os trabalhos pendentes do fal dos vídeos de `userId`, mandando o aviso 3 vezes quase juntas. */
async function terminarComAvisosRepetidos(userId, pronto, ms = 120_000) {
  const feitos = new Set();
  const fim = Date.now() + ms;
  while (Date.now() < fim) {
    if (await pronto()) return feitos.size;
    const ids = (await sim.sql("select id from studio_videos where user_id = $1", [userId])).map((r) => r.id);
    const pend = (await enviosDe(ids)).filter((e) => e.status !== "COMPLETED" && !feitos.has(e.id));
    for (const e of pend) {
      feitos.add(e.id);
      const fim1 = sim.terminarFal(e.id); // marca COMPLETED na hora e manda o aviso
      await esperar(25);
      const extra = [1, 2].map(() => fetch(e.webhook, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ request_id: e.id, status: "OK" }) }).catch(() => null));
      await Promise.all([fim1, ...extra]);
    }
    await esperar(300);
  }
  throw new Error("tempo esgotado esperando o vídeo ficar pronto");
}

/** Pede um endereço de envio do editor e manda o arquivo por ele (como o navegador faz). */
async function enviarNoEditor(u, { tipo = "video/mp4", bytes = fs.readFileSync(VIDEO_5S), declarado, destino = "exportado", tipoEnviado } = {}) {
  const r = await pedir(u, "/api/studio/editor/envio", { json: { tipo, tamanho: declarado ?? bytes.length, destino } });
  const j = await json(r);
  if (r.status !== 200) return { status: r.status, j };
  const put = await fetch(j.envio, { method: "PUT", headers: { "Content-Type": tipoEnviado ?? tipo, "x-upsert": "false" }, body: bytes });
  return { status: r.status, j, envio: put.status, envioTexto: await put.text() };
}

// ------------------------------------------------------------------------------------------------
t.cenario("clipe até pronto: um envio por etapa, igual com o aviso do fal chegando 3 vezes ao mesmo tempo", async () => {
  // Referência: o mesmo clipe sem avisos repetidos.
  const a = await novaConta("Clipe Normal");
  const g = await abrir(a);
  conferir(g.saldo === 3 && g.gratis === true, `conta nova: ${g.saldo} créditos de teste, grátis`);
  const ra = await clipe(a);
  const ja = await json(ra);
  conferir(ra.status === 200 && ja.saldo === 0, `POST /api/studio → ${ra.status}, saldo ${ja.saldo}`);
  const va = await esperarVideo(ja.video.id);
  const na = (await enviosDe([va.id])).map((e) => e.endpoint);
  conferir(va.status === "pronto" && (await objeto(va.arquivo_path)), `referência pronta com ${na.length} envios (${na.join(", ")}) e o MP4 guardado`);
  // Com avisos repetidos.
  await sim.modoFal("manual");
  const b = await novaConta("Clipe Avisos");
  await abrir(b);
  const jb = await json(await clipe(b));
  await terminarComAvisosRepetidos(b.id, async () => ["pronto", "erro"].includes((await linha("select status from studio_videos where id = $1", [jb.video.id])).status));
  const vb = await linha("select * from studio_videos where id = $1", [jb.video.id]);
  const nb = (await enviosDe([vb.id])).map((e) => e.endpoint);
  conferir(vb.status === "pronto", `com 3 avisos por etapa: ${vb.status}`);
  conferir(nb.length === na.length && nb.join() === na.join(), `mesmos envios ao fal (${nb.length}: ${nb.join(", ")})`);
  conferir((await saldoStudio(b.id)) === 0, "nada devolvido nem cobrado em dobro (saldo 0)");
  const email = (await sim.emailsResend()).filter((e) => JSON.stringify(e.para).includes(b.email));
  conferir(email.length === 1, `um e-mail de "vídeo pronto" (${email.length})`);
  // Andamento pelo navegador (GET /api/studio/:id) de outra conta: 404.
  const outro = await pedir(a, `/api/studio/${vb.id}`);
  conferir(outro.status === 404, `andamento do vídeo de outra conta → ${outro.status}`);
});

// ------------------------------------------------------------------------------------------------
t.cenario("vídeo completo (2 cenas, narração, música, legenda) até pronto; avisos repetidos depois não mexem em nada", async () => {
  const u = await novaConta("Projeto Completo");
  await abrir(u);
  await darCreditos(u.id, 200);
  const corpo = {
    titulo: "Café da manhã", formato: "9:16", melhorar: true, lang: "pt",
    cenas: [{ ocasiao: "reels", pedido: "Pão saindo do forno numa padaria pela manhã", duracao: 5 }, { ocasiao: "produto", pedido: "Xícara de café com espuma em cima do balcão", duracao: 5 }],
    extras: { legenda: true, narracao: "Bom dia! O café está pronto na padaria do bairro.", musica: "violão calmo de manhã", telaFinal: false },
  };
  const r = await pedir(u, "/api/studio/projeto", { json: corpo });
  const j = await json(r);
  conferir(r.status === 200 && j.projeto?.id, `POST /api/studio/projeto → ${r.status}, ${j.projeto?.creditos} créditos`);
  const p = await esperarProjeto(j.projeto.id);
  conferir(p.status === "pronto" && (await objeto(p.arquivo_path)), `studio_projetos: ${p.status} (etapa ${p.etapa}), arquivo guardado`);
  const saldo = await saldoStudio(u.id);
  const debitos = await sim.sql("select delta from studio_creditos where user_id = $1 and ref = $2", [u.id, `projeto:${p.id}`]);
  conferir(saldo === 203 - j.projeto.creditos && debitos.length === 1, `cobrado uma vez (${debitos[0]?.delta}), saldo ${saldo}`);
  const ids = (await sim.sql("select id from studio_videos where projeto_id = $1", [p.id])).map((x) => x.id);
  const antes = await enviosDe(ids);
  const porPasso = Object.entries(antes.reduce((m, e) => ((m[e.endpoint] = (m[e.endpoint] ?? 0) + 1), m), {}));
  nota(`envios ao fal: ${porPasso.map(([k, n]) => `${k.split("/").slice(-2).join("/")}×${n}`).join(", ")}`);
  const avisos = (await sim.controle("/fal/avisos")).filter((a) => ids.some((id) => a.url.includes(`v=${id}`)));
  await Promise.all(avisos.flatMap((a) => [1, 2].map(() => fetch(a.url, { method: "POST", headers: { "Content-Type": "application/json" }, body: "{}" }))));
  await esperar(2000);
  const depois = await enviosDe(ids);
  const p2 = await linha("select status, arquivo_path, updated_at from studio_projetos where id = $1", [p.id]);
  conferir(depois.length === antes.length && p2.status === "pronto" && p2.arquivo_path === p.arquivo_path, `${avisos.length * 2} avisos repetidos ao mesmo tempo depois de pronto → nenhum envio novo (${depois.length}), projeto igual`);
  conferir((await saldoStudio(u.id)) === saldo, "saldo igual");
});

// ------------------------------------------------------------------------------------------------
t.cenario("moderação reprovando (422) e fora do ar (503): nada cobrado, nada enviado ao fal", async () => {
  const u = await novaConta("Mod Reprova");
  await abrir(u);
  await darCreditos(u.id, 50);
  const antes = (await sim.controle("/fal/envios")).length;
  await sim.modoOpenRouter({ moderacao: "reprovar" });
  const r1 = await clipe(u);
  const j1 = await json(r1);
  conferir(r1.status === 422 && j1.erro === "bloqueado", `clipe reprovado → ${r1.status} ${j1.erro}`);
  const r2 = await pedir(u, "/api/studio/projeto", { json: { cenas: [{ pedido: "Cena um do vídeo de teste" }, { pedido: "Cena dois do vídeo de teste" }], extras: {} } });
  conferir(r2.status === 422, `vídeo completo reprovado → ${r2.status}`);
  await sim.modoOpenRouter({ moderacao: "erro" });
  const r3 = await clipe(u);
  const j3 = await json(r3);
  conferir(r3.status === 503 && j3.erro === "moderacao", `moderação fora do ar → ${r3.status} ${j3.erro}`);
  await sim.modoOpenRouter({ moderacao: "invalida" });
  const r4 = await clipe(u);
  conferir(r4.status === 503, `moderação respondendo texto em vez de JSON → ${r4.status} (não passa sem conferir)`);
  await sim.modoOpenRouter({ moderacao: "aprovar" });
  const r5 = await clipe(u, { pedido: "Vídeo de sexo explícito na praia" });
  conferir(r5.status === 422, `palavra proibida (filtro local, sem IA) → ${r5.status}`);
  conferir((await saldoStudio(u.id)) === 53, `saldo intacto (${await saldoStudio(u.id)})`);
  conferir(!(await linha("select 1 from studio_creditos where user_id = $1 and delta < 0", [u.id])), "nenhum débito registrado");
  conferir((await sim.controle("/fal/envios")).length === antes, "nenhum envio ao fal");
});

// ------------------------------------------------------------------------------------------------
t.cenario("sem créditos: 402 sem enviar; falha no fal devolve os créditos", async () => {
  const u = await novaConta("Sem Créditos");
  await abrir(u);
  const j1 = await json(await clipe(u));
  conferir(j1.saldo === 0, "gastou os 3 de teste");
  const r = await clipe(u);
  const j = await json(r);
  conferir(r.status === 402 && j.erro === "sem_creditos" && j.precisa === 3 && j.saldo === 0, `segundo clipe → ${r.status} ${j.erro} (precisa ${j.precisa})`);
  const comp = await pedir(u, "/api/studio", { json: { acao: "comparar", pedido: PEDIDO, modelos: ["hailuo", "kling"], duracao: 5 } });
  conferir(comp.status === 402, `comparar sem créditos → ${comp.status}`);
  await esperarVideo(j1.video.id);
  await sim.modoFal("falhar", 1);
  const v = await novaConta("Fal Falha");
  await abrir(v);
  const jv = await json(await clipe(v));
  const fv = await esperarVideo(jv.video.id);
  conferir(fv.status === "erro" && (await saldoStudio(v.id)) === 3, `fal falhou → ${fv.status}, créditos devolvidos (${await saldoStudio(v.id)})`);
});

// ------------------------------------------------------------------------------------------------
t.cenario("editor: envio assinado, tipos (no app e no armazenamento), uso único, cota de 2 GB / 500 arquivos", async () => {
  const u = await novaConta("Editor Envio");
  const ok = await enviarNoEditor(u, { destino: "editor" });
  conferir(ok.status === 200 && ok.envio === 200 && ok.j.caminho.startsWith(`${u.id}/editor/`), `envio de MP4 → ${ok.status}, PUT no endereço assinado ${ok.envio}`);
  const o = await objeto(ok.j.caminho);
  conferir(o?.metadata?.size === fs.statSync(VIDEO_5S).size, `arquivo no armazenamento (${o?.metadata?.size} bytes)`);
  const repetido = await fetch(ok.j.envio, { method: "PUT", headers: { "Content-Type": "video/mp4" }, body: Buffer.from("outro") });
  conferir(repetido.status >= 400, `usar o mesmo endereço de novo → ${repetido.status}`);
  const html = await pedir(u, "/api/studio/editor/envio", { json: { tipo: "text/html", tamanho: 100 } });
  conferir(html.status === 400 && (await json(html)).erro === "tipo_arquivo", `pedir envio de text/html → ${html.status}`);
  const grande = await pedir(u, "/api/studio/editor/envio", { json: { tipo: "video/mp4", tamanho: 101 * 1024 * 1024 } });
  conferir(grande.status === 413, `101 MB → ${grande.status}`);
  const mentira = await enviarNoEditor(u, { tipo: "video/mp4", tipoEnviado: "text/html", bytes: Buffer.from("<script>alert(1)</script>") });
  conferir(mentira.envio === 415 || mentira.envio === 400, `pediu mp4 e mandou text/html → o armazenamento recusa (${mentira.envio} ${mentira.envioTexto?.slice(0, 60)})`);
  const svg = await enviarNoEditor(u, { tipo: "image/png", tipoEnviado: "image/svg+xml", bytes: Buffer.from("<svg/>") });
  conferir(svg.envio === 415 || svg.envio === 400, `pediu png e mandou image/svg+xml → ${svg.envio}`);
  const anon = await pedir(null, "/api/studio/editor/envio", { json: { tipo: "video/mp4", tamanho: 100 } });
  conferir(anon.status === 401, `sem conta → ${anon.status}`);
  // Cota: 2 GB.
  const c = await novaConta("Editor Cota");
  await sim.sql("insert into storage.objects (bucket_id, name, owner_id, metadata) values ('studio', $1, $2, $3::jsonb)", [`${c.id}/exportados/grande.mp4`, c.id, JSON.stringify({ size: 2 * 1024 ** 3 - 1024 ** 2, mimetype: "video/mp4" })]);
  const r1 = await pedir(c, "/api/studio/editor/envio", { json: { tipo: "video/mp4", tamanho: 512 * 1024 } });
  const r2 = await pedir(c, "/api/studio/editor/envio", { json: { tipo: "video/mp4", tamanho: 2 * 1024 ** 2 } });
  conferir(r1.status === 200 && r2.status === 413 && (await json(r2)).erro === "cota", `com 2 GB − 1 MB usados: 512 KB → ${r1.status}, 2 MB → ${r2.status}`);
  // Cota: 500 arquivos.
  const d = await novaConta("Editor Arquivos");
  await sim.sql("insert into storage.objects (bucket_id, name, owner_id, metadata) select 'studio', $1 || '/editor/f' || g || '.png', $2, '{\"size\": 10}'::jsonb from generate_series(1, 500) g", [d.id, d.id]);
  const r3 = await pedir(d, "/api/studio/editor/envio", { json: { tipo: "image/png", tamanho: 10 } });
  conferir(r3.status === 413, `com 500 arquivos → ${r3.status}`);
});

// ------------------------------------------------------------------------------------------------
t.cenario("editor: guardar só caminhos próprios (IDOR), duração medida no arquivo e acabamento acima de 3 min", async () => {
  const a = await novaConta("Guarda A");
  const b = await novaConta("Guarda B");
  const ea = await enviarNoEditor(a);
  const eb = await enviarNoEditor(b);
  const alheio = await pedir(a, "/api/studio/editor/guardar", { json: { caminho: eb.j.caminho, titulo: "Pego", duracao: 1 } });
  conferir(alheio.status === 400, `guardar o exportado de outra conta → ${alheio.status}`);
  const volta = await pedir(a, "/api/studio/editor/guardar", { json: { caminho: `${a.id}/exportados/../../${b.id}/exportados/x.mp4` } });
  conferir(volta.status === 400, `caminho com ".." → ${volta.status}`);
  const naoExiste = await pedir(a, "/api/studio/editor/guardar", { json: { caminho: `${a.id}/exportados/nao-existe.mp4` } });
  conferir(naoExiste.status === 404, `caminho próprio que não existe → ${naoExiste.status}`);
  const g = await pedir(a, "/api/studio/editor/guardar", { json: { caminho: ea.j.caminho, titulo: "Meu vídeo editado", duracao: 1, formato: "9:16" } });
  const jg = await json(g);
  const v = await linha("select duracao, tipo, creditos from studio_videos where id = $1", [jg.id]);
  conferir(g.status === 200 && v.duracao === 5 && v.tipo === "edicao" && v.creditos === 0, `guardado com a duração medida no arquivo: ${v?.duracao} s (o navegador disse 1)`);
  // Acabamento: a duração do banco não vale para vídeo do editor; clipe com mais de 3 min é recusado.
  await darCreditos(a.id, 100);
  await sim.sql("update studio_videos set duracao = 900 where id = $1", [jg.id]);
  const ac = await pedir(a, "/api/studio/projeto", { json: { acabamento: jg.id, extras: { legenda: true } } });
  const jac = await json(ac);
  conferir(ac.status === 200 && jac.projeto?.duracao <= 8, `acabamento de vídeo do editor marcado com 900 s no banco → ${ac.status}, usa a duração medida (${jac.projeto?.duracao} s)`);
  const longo = await linha(
    "insert into studio_videos (user_id, tipo, modelo, endpoint, pedido, duracao, formato, som, creditos, status, arquivo_path) values ($1, 'clipe', 'kling', 'x', 'Clipe longo', 200, '9:16', false, 0, 'pronto', $2) returning id",
    [a.id, ea.j.caminho],
  );
  const rl = await pedir(a, "/api/studio/projeto", { json: { acabamento: longo.id, extras: { legenda: true } } });
  conferir(rl.status === 400 && (await json(rl)).erro === "longo_acabamento", `acabamento de clipe com 200 s → ${rl.status}`);
  const alheioAc = await pedir(b, "/api/studio/projeto", { json: { acabamento: jg.id, extras: { legenda: true } } });
  conferir(alheioAc.status === 404, `acabamento do vídeo de outra conta → ${alheioAc.status}`);
  // Edição salva com caminho de outra conta: o caminho é descartado; apagar a edição não apaga o arquivo da outra conta.
  const ed = await pedir(a, "/api/studio/editor", { json: { titulo: "Edição", dados: { faixas: [{ caminho: eb.j.caminho, url: "x" }, { caminho: ea.j.caminho }] } } });
  const jed = await json(ed);
  const salvo = await linha("select dados from studio_edicoes where id = $1", [jed.id]);
  conferir(ed.status === 200 && !JSON.stringify(salvo.dados).includes(b.id), "o caminho da outra conta não foi guardado");
  const lido = await json(await pedir(a, `/api/studio/editor?id=${jed.id}`));
  conferir(!JSON.stringify(lido).includes(b.id), "e não ganha link assinado na leitura");
  await sim.sql("update studio_edicoes set dados = $2::jsonb where id = $1", [jed.id, JSON.stringify({ faixas: [{ caminho: eb.j.caminho }] })]);
  const lido2 = await json(await pedir(a, `/api/studio/editor?id=${jed.id}`));
  conferir(!JSON.stringify(lido2.edicao.dados).includes("/object/sign/"), "nem se o caminho alheio for gravado direto no banco");
  await pedir(a, `/api/studio/editor?id=${jed.id}`, { metodo: "DELETE" });
  conferir(!!(await objeto(eb.j.caminho)), "apagar a edição não apagou o arquivo da outra conta");
});

// ------------------------------------------------------------------------------------------------
t.cenario("apagar: edição libera os arquivos enviados; vídeo apaga o arquivo sem devolver créditos e não apaga em andamento", async () => {
  const u = await novaConta("Apaga Tudo");
  const e1 = await enviarNoEditor(u, { destino: "editor" });
  const e2 = await enviarNoEditor(u, { destino: "editor" });
  const s1 = await json(await pedir(u, "/api/studio/editor", { json: { titulo: "Uma", dados: { faixas: [{ caminho: e1.j.caminho }, { caminho: e2.j.caminho }] } } }));
  await pedir(u, "/api/studio/editor", { json: { titulo: "Outra", dados: { faixas: [{ caminho: e2.j.caminho }] } } });
  const d = await pedir(u, `/api/studio/editor?id=${s1.id}`, { metodo: "DELETE" });
  conferir(d.status === 200 && !(await objeto(e1.j.caminho)) && !!(await objeto(e2.j.caminho)), "apagar a edição apaga o arquivo só dela e mantém o que outra edição usa");
  // Vídeo pronto: apaga arquivo e linha, sem devolver créditos.
  await abrir(u);
  const jc = await json(await clipe(u));
  const v = await esperarVideo(jc.video.id);
  const outro = await novaConta("Apaga Alheio");
  const alheio = await pedir(outro, `/api/studio/${v.id}`, { metodo: "DELETE" });
  conferir(alheio.status === 404, `apagar vídeo de outra conta → ${alheio.status}`);
  const del = await pedir(u, `/api/studio/${v.id}`, { metodo: "DELETE" });
  const jd = await json(del);
  conferir(del.status === 200 && jd.saldo === 0 && !(await objeto(v.arquivo_path)) && !(await linha("select 1 from studio_videos where id = $1", [v.id])), `apagado (arquivo e linha), saldo continua ${jd.saldo}`);
  // Em andamento: 409.
  await sim.modoFal("manual");
  await darCreditos(u.id, 10);
  const jm = await json(await clipe(u));
  const em = await pedir(u, `/api/studio/${jm.video.id}`, { metodo: "DELETE" });
  conferir(em.status === 409 && (await json(em)).erro === "em_andamento", `vídeo em andamento → ${em.status}`);
  const fora = await pedir(u, `/api/studio/${jm.video.id}`, { metodo: "DELETE", origem: false, cabecalhos: { Origin: "https://outro.exemplo" } });
  conferir(fora.status === 403, `apagar chamado de outro site → ${fora.status}`);
  await sim.terminarFal();
});

// ------------------------------------------------------------------------------------------------
t.cenario("marcas: limite do plano; marca de outra conta não entra no vídeo nem é apagada", async () => {
  const u = await novaConta("Marca Start");
  await sim.sql("insert into studio_assinaturas (user_id, plano, status, current_period_end) values ($1, 'studio-start', 'active', $2)", [u.id, isoDaqui(30)]);
  const m1 = await pedir(u, "/api/studio/marcas", { json: { nome: "Padaria Central", contato: "@padaria", cor: "#AA0000" } });
  const m2 = await pedir(u, "/api/studio/marcas", { json: { nome: "Segunda Marca" } });
  const j1 = await json(m1);
  conferir(m1.status === 200 && m2.status === 403 && (await json(m2)).limite === 1, `Studio Start: 1ª marca ${m1.status}, 2ª ${m2.status}`);
  const g = await novaConta("Marca Grátis");
  const mg = await pedir(g, "/api/studio/marcas", { json: { nome: "Sem Plano" } });
  conferir(mg.status === 403, `sem plano do Studio → ${mg.status}`);
  const del = await pedir(g, `/api/studio/marcas?id=${j1.id}`, { metodo: "DELETE" });
  conferir(del.status === 200 && !!(await linha("select 1 from studio_marcas where id = $1", [j1.id])), "apagar a marca de outra conta não apaga");
  await abrir(g);
  await darCreditos(g.id, 100);
  const pj = await pedir(g, "/api/studio/projeto", { json: { cenas: [{ pedido: "Pão saindo do forno de manhã" }, { pedido: "Café passado na hora no balcão" }], extras: { telaFinal: true }, marcaId: j1.id } });
  const jp = await json(pj);
  const p = await linha("select marca_id, extras from studio_projetos where id = $1", [jp.projeto?.id]);
  conferir(pj.status === 200 && p.marca_id === null && p.extras.telaFinal === false, `vídeo com a marca de outra conta → marca_id ${p?.marca_id}, tela final ${p?.extras?.telaFinal}`);
  await esperarProjeto(jp.projeto.id);
});

// ------------------------------------------------------------------------------------------------
t.cenario("rotina (CRON_SECRET): envio parado há mais de 15 min vira falha e devolve; créditos de plano vencem", async () => {
  conferir((await rotina(null)).status === 401 && (await rotina("errado")).status === 401, "sem segredo ou com o errado → 401");
  const u = await novaConta("Rotina");
  await abrir(u);
  const parado = await linha(
    "insert into studio_videos (user_id, tipo, modelo, endpoint, pedido, duracao, formato, som, creditos, status, updated_at, created_at) values ($1, 'clipe', 'hailuo', 'fal-ai/x', 'Parado', 6, '9:16', false, 3, 'fila', now() - interval '20 minutes', now() - interval '20 minutes') returning id",
    [u.id],
  );
  const recente = await linha(
    "insert into studio_videos (user_id, tipo, modelo, endpoint, pedido, duracao, formato, som, creditos, status, updated_at, created_at) values ($1, 'clipe', 'hailuo', 'fal-ai/x', 'Recente', 6, '9:16', false, 3, 'fila', now() - interval '10 minutes', now() - interval '10 minutes') returning id",
    [u.id],
  );
  await sim.sql("insert into studio_creditos (user_id, delta, motivo, ref) values ($1, -3, 'video', $2), ($1, -3, 'video', $3)", [u.id, `video:${parado.id}`, `video:${recente.id}`]);
  // Vencimento: 50 de plano há 61 dias, 10 gastos depois.
  await sim.sql("insert into studio_creditos (user_id, delta, motivo, ref, created_at, expira_em) values ($1, 50, 'plano', $2, now() - interval '61 days', now() - interval '1 day')", [u.id, `teste:plano:${u.id}`]);
  await sim.sql("insert into studio_creditos (user_id, delta, motivo, ref, created_at) values ($1, -10, 'video', $2, now() - interval '30 days')", [u.id, `teste:gasto:${u.id}`]);
  conferir((await saldoStudio(u.id)) === 3 - 6 + 50 - 10, `saldo antes: ${await saldoStudio(u.id)}`);
  const r = await rotina();
  const j = await r.json();
  const p = await linha("select status, erro from studio_videos where id = $1", [parado.id]);
  const rc = await linha("select status from studio_videos where id = $1", [recente.id]);
  conferir(r.status === 200 && p.status === "erro" && p.erro === "envio" && rc.status === "fila", `rotina → ${r.status}: parado há 20 min ${p.status}/${p.erro}, há 10 min continua ${rc.status}`);
  const venc = await linha("select delta from studio_creditos where user_id = $1 and motivo = 'vencido'", [u.id]);
  // Os mais antigos contam como gastos primeiro: dos 50 de plano saem os 10 e os 6 dos dois vídeos (o parado só devolve
  // depois, como "devolucao", que não vence). Sobram 34 para vencer; os 3 de teste ficam.
  conferir(venc?.delta === -34 && j.vencidos >= 34, `vencidos: ${venc?.delta} (sobra dos 50 depois de 16 gastos)`);
  conferir((await saldoStudio(u.id)) === 6, `saldo depois: ${await saldoStudio(u.id)} (3 de teste + 3 devolvidos do parado)`);
  await rotina();
  conferir((await sim.sql("select 1 from studio_creditos where user_id = $1 and (motivo = 'vencido' or motivo = 'devolucao')", [u.id])).length === 2, "rodar de novo não vence nem devolve em dobro");
});

// ------------------------------------------------------------------------------------------------
t.cenario("painel de custos só para STUDIO_ADMINS", async () => {
  const comum = await novaConta("Não Admin");
  const r1 = await pedir(comum, "/api/studio/painel");
  conferir(r1.status === 403, `conta comum → ${r1.status}`);
  const anon = await pedir(null, "/api/studio/painel");
  conferir(anon.status === 403, `sem conta → ${anon.status}`);
  const quase = await novaConta("Quase Admin", `admin@simulacao.local.outro${Date.now()}.com`);
  conferir((await pedir(quase, "/api/studio/painel")).status === 403, "e-mail que só começa igual → 403");
  await sim.sql("delete from auth.users where email = 'admin@simulacao.local'");
  const adm = await novaConta("Admin", "admin@simulacao.local");
  const r2 = await pedir(adm, "/api/studio/painel");
  const j = await json(r2);
  conferir(r2.status === 200 && j && !j.erro, `admin → ${r2.status} (${Object.keys(j ?? {}).slice(0, 5).join(", ")})`);
});

await t.rodar();
