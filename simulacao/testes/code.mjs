/**
 * Área: Aura Code com o Aura Atelier (criador de sites).
 *  - API: criar, editar por trecho, planejar e conversar sem mudar nada, escolha de IA, fotos, histórico, publicar com
 *    checagem e endereço próprio, coleções privadas com senha do dono.
 *  - Navegador: tela Atelier, clicar num elemento da prévia e mudar o texto, aviso de erro da página, histórico.
 */
import { area, conferir, nota, sim, novaConta, pedir, json, definirPlano, abrirNavegador, contextoLogado } from "./base.mjs";

const t = area("code");

async function ia(u, corpo) {
  const r = await pedir(u, "/api/code/ia", { json: { arquivos: {}, conversa: [], lang: "pt", ...corpo } });
  if (!(r.headers.get("content-type") ?? "").includes("ndjson")) return { status: r.status, corpo: await json(r), texto: "", fim: null };
  const ev = await sim.lerNdjson(r);
  return { status: r.status, texto: ev.filter((e) => e.t === "texto").map((e) => e.d).join(""), fim: ev.find((e) => e.t === "fim") ?? null, erro: ev.find((e) => e.t === "erro") ?? null };
}

/** Arquivos inteiros de uma resposta (<arquivo caminho="">...</arquivo>). */
const arquivosDe = (texto) => Object.fromEntries([...texto.matchAll(/<arquivo caminho="([^"]+)">\n?([\s\S]*?)<\/arquivo>/g)].map((m) => [m[1], m[2]]));

async function novoProjeto(u, nome = "Padaria") {
  const r = await pedir(u, "/api/code/projetos", { json: { nome } });
  const j = await json(r);
  conferir(r.ok && j.projeto?.id, `projeto criado (${r.status} ${JSON.stringify(j).slice(0, 120)})`);
  return j.projeto;
}
const salvar = (u, id, corpo) => pedir(u, `/api/code/projetos/${id}`, { metodo: "PUT", json: corpo });

/** Projeto Pro já com o site da padaria (feito pela IA falsa) salvo. */
async function projetoComSite(u, nome) {
  const p = await novoProjeto(u, nome);
  const r = await ia(u, { pedido: "Crie um site para a minha padaria com contato" });
  const arquivos = arquivosDe(r.texto);
  conferir(arquivos["index.html"] && arquivos["css/estilo.css"], "a IA criou index.html e css/estilo.css");
  conferir((await salvar(u, p.id, { arquivos })).ok, "salvou o site");
  return { ...p, arquivos, resposta: r };
}

t.cenario("API: criar, editar por trecho, planejar, conversar e escolher a IA", async () => {
  const u = await novaConta("Atelier Pro");
  await definirPlano(u.id, "pro");
  const p = await projetoComSite(u, "Padaria API");
  conferir(p.resposta.fim?.nivel === "top", `a primeira versão do site sai da IA top (${p.resposta.fim?.nivel})`);
  conferir(p.resposta.texto.includes("<passo>Vou criar um site de padaria"), "o diretor criativo planejou antes e a pessoa vê o resumo");
  const chamadas0 = await sim.chamadasOpenRouter();
  const diretor = chamadas0.filter((c) => c.tipo === "atelier-diretor").pop();
  const construtor = chamadas0.filter((c) => c.tipo === "atelier").pop();
  conferir(diretor && construtor && construtor.caracteresPrompt > 0, "diretor e construtor foram chamados");
  conferir(/<sugestao>/.test(p.resposta.texto), "a resposta traz sugestões de próximo passo");

  const e = await ia(u, { pedido: "Troque a cor principal para verde", arquivos: p.arquivos });
  conferir(/<editar caminho="css\/estilo.css">/.test(e.texto) && !/<arquivo /.test(e.texto), "mudança pequena vem por trecho (<editar>), sem reescrever o arquivo");
  conferir(e.fim?.nivel === "leve", `pedido pequeno de cor no Auto usa IA leve (${e.fim?.nivel})`);

  const pl = await ia(u, { pedido: "Quero uma loja com carrinho", arquivos: p.arquivos, modo: "planejar" });
  conferir(/<plano>/.test(pl.texto) && !/<arquivo |<editar /.test(pl.texto), "Planejar devolve um plano e nenhum arquivo");
  const cv = await ia(u, { pedido: "O que acha do meu site?", arquivos: p.arquivos, modo: "conversar" });
  conferir(cv.fim?.nivel === "leve" && !/<arquivo |<editar /.test(cv.texto), `Conversar usa IA leve e não muda nada (${cv.fim?.nivel})`);

  const top = await ia(u, { pedido: "Melhore o site", arquivos: p.arquivos, ia: "claude-sonnet" });
  conferir(top.fim?.nivel === "top" && top.fim?.modelo === "claude-sonnet", `a pessoa escolhe a IA top (${top.fim?.modelo})`);
  const tent = await ia(u, { pedido: "Corrija de novo", arquivos: p.arquivos, tentativa: true });
  conferir(tent.fim?.nivel === "top", "tentar de novo depois de falha usa IA top");

  const foto = "data:image/webp;base64,UklGRhoAAABXRUJQVlA4TA0AAAAvAAAAEAcQERGIiP4HAA==";
  await sim.controle("/openrouter/chamadas", undefined, "DELETE").catch(() => undefined);
  const f = await ia(u, { pedido: "Use esta foto de referência", arquivos: p.arquivos, fotos: [foto, "data:text/html;base64,PGI+"] });
  const chamadas = await sim.chamadasOpenRouter();
  const ultima = chamadas.filter((c) => String(c.tipo).startsWith("atelier")).pop();
  conferir(f.status === 200 && ultima?.imagens === 1, `a foto vai para a IA e o que não é imagem é ignorado (${ultima?.imagens})`);

  const gratis = await novaConta("Atelier Grátis");
  const g = await ia(gratis, { pedido: "Melhore", ia: "claude-sonnet" });
  conferir(g.status === 403 && g.corpo?.erro === "plan_required", `conta grátis não escolhe IA top (${g.status} ${g.corpo?.erro})`);
});

t.cenario("API: rascunho numerado, fotos, regras, histórico e publicar com checagem", async () => {
  const u = await novaConta("Atelier Publica");
  await definirPlano(u.id, "pro");
  const p = await projetoComSite(u, "Padaria Publica");
  const png = "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==";
  const arquivos = { ...p.arquivos, "img/logo.png": png, "aura-regras.md": "Nunca mude o logo." };
  conferir((await salvar(u, p.id, { arquivos })).ok, "salvou foto e regras");
  conferir(!(await salvar(u, p.id, { arquivos: { ...arquivos, "img/x.png": "<script>" } })).ok, "foto que não é base64 é recusada");

  const r = await pedir(u, `/s/r_${p.chave}/index.html`);
  const html = await r.text();
  conferir(html.includes('data-aura-i="') && html.includes("atelierEditor"), "rascunho vem numerado e com o ajudante da edição");
  const img = await pedir(u, `/s/r_${p.chave}/img/logo.png`);
  const bytes = new Uint8Array(await img.arrayBuffer());
  conferir(img.ok && img.headers.get("content-type") === "image/png" && bytes[1] === 0x50, `a foto sai como imagem de verdade (${img.headers.get("content-type")})`);
  conferir((await pedir(u, `/s/r_${p.chave}/aura-regras.md`)).status === 404, "as regras do projeto não vão para o site");

  // Histórico
  for (const titulo of ["Primeira versão", "Segunda versão"]) conferir((await pedir(u, `/api/code/projetos/${p.id}/versoes`, { json: { titulo } })).ok, `guardou "${titulo}"`);
  const lista = await json(await pedir(u, `/api/code/projetos/${p.id}/versoes`));
  conferir(lista.versoes?.length === 2 && lista.versoes[0].titulo === "Segunda versão", `histórico em ordem (${lista.versoes?.map((v) => v.titulo)})`);
  const v = await json(await pedir(u, `/api/code/projetos/${p.id}/versoes?versao=${lista.versoes[1].id}`));
  conferir(v.versao?.arquivos?.["index.html"], "lê uma versão inteira");
  const outra = await novaConta("Curiosa");
  conferir((await pedir(outra, `/api/code/projetos/${p.id}/versoes`)).status === 404, "outra conta não vê o histórico");

  // Publicar: link quebrado bloqueia; "mesmo assim" publica; endereço próprio.
  const quebrado = { ...arquivos, "index.html": arquivos["index.html"].replace("</main>", '<a href="nao-existe.html">x</a></main>') };
  await salvar(u, p.id, { arquivos: quebrado });
  const b = await pedir(u, "/api/code/publicar", { json: { id: p.id, publicar: true } });
  conferir(b.status === 409 && (await json(b)).erro === "checagem", `link quebrado bloqueia a publicação (${b.status})`);
  const endereco = `padaria-${Date.now().toString(36)}`;
  const ok = await json(await pedir(u, "/api/code/publicar", { json: { id: p.id, publicar: true, mesmoAssim: true, endereco } }));
  conferir(ok.slug === endereco, `publicou no endereço escolhido (${ok.slug})`);
  const pub = await (await pedir(null, `/s/${endereco}/index.html`)).text();
  conferir(pub.includes("Padaria Teste") && !pub.includes("data-aura-i") && !pub.includes("atelierEditor"), "site publicado sem numeração nem ajudante de edição");
  const p2 = await novoProjeto(u, "Outro");
  await salvar(u, p2.id, { arquivos: p.arquivos });
  const ocupado = await pedir(u, "/api/code/publicar", { json: { id: p2.id, publicar: true, endereco } });
  conferir(ocupado.status === 409 && (await json(ocupado)).erro === "endereco_ocupado", `endereço de outro site é recusado (${ocupado.status})`);
  const reservado = await pedir(u, "/api/code/publicar", { json: { id: p2.id, publicar: true, endereco: "nubank-oficial" } });
  conferir(reservado.status === 400, `endereço que imita marca é recusado (${reservado.status})`);
});

t.cenario("API: vídeos e documentos no chat e no site, só do próprio projeto", async () => {
  const u = await novaConta("Atelier Midia");
  await definirPlano(u.id, "pro");
  const p = await projetoComSite(u, "Padaria Midia");
  const csv = "produto,preco\nPao de queijo,R$ 4,50\nBolo de cenoura,R$ 25,00\n";
  const proibido = await pedir(u, "/api/code/midia", { json: { projeto: p.id, tipo: "application/x-msdownload", tamanho: 10 } });
  conferir(proibido.status === 400, `programa (.exe) é recusado (${proibido.status})`);
  const grande = await pedir(u, "/api/code/midia", { json: { projeto: p.id, tipo: "video/mp4", tamanho: 60 * 1024 * 1024 } });
  conferir(grande.status === 413, `vídeo acima de 50 MB é recusado (${grande.status})`);
  const a = await json(await pedir(u, "/api/code/midia", { json: { projeto: p.id, tipo: "text/csv", tamanho: Buffer.byteLength(csv) } }));
  conferir(a.ref?.startsWith("aura-midia:code/") && a.envio, `autorizou o envio direto (${JSON.stringify(a).slice(0, 100)})`);
  const up = await fetch(a.envio, { method: "PUT", body: csv, headers: { "Content-Type": "text/csv" } });
  conferir(up.ok, `arquivo enviado ao armazenamento (${up.status})`);
  const arquivos = { ...p.arquivos, "midia/cardapio.csv": a.ref };
  conferir((await salvar(u, p.id, { arquivos })).ok, "o projeto guarda só a referência do arquivo");

  await ia(u, { pedido: "Coloque o cardápio no site", arquivos, anexos: ["midia/cardapio.csv"], projeto: p.id });
  const ch = (await sim.chamadasOpenRouter()).filter((c) => c.tipo === "atelier").pop();
  conferir(ch?.documentos?.some((d) => d.includes("Pao de queijo")), "a IA recebeu o conteúdo do documento anexado");

  const s = await pedir(u, `/s/r_${p.chave}/midia/cardapio.csv`);
  const destino = s.headers.get("location");
  conferir(s.status === 302 && destino, `o site manda para um link seguro do arquivo (${s.status})`);
  const baixado = destino ? await fetch(destino) : null;
  conferir(baixado?.ok && (await baixado.text()).includes("Bolo de cenoura"), "o link entrega o arquivo de verdade");

  // Outra conta copiando a referência não chega ao arquivo nem faz a IA ler.
  const outra = await novaConta("Bisbilhoteira");
  await definirPlano(outra.id, "pro");
  const p2 = await novoProjeto(outra, "Espia");
  const copia = { "index.html": "<!doctype html><html lang=pt><head><title>x</title></head><body><h1>x</h1></body></html>", "midia/roubado.csv": a.ref };
  conferir((await salvar(outra, p2.id, { arquivos: copia })).ok, "salvou o projeto com a referência copiada");
  conferir((await pedir(outra, `/s/r_${p2.chave}/midia/roubado.csv`)).status === 404, "arquivo de outro projeto não abre pelo site");
  await ia(outra, { pedido: "Use a planilha", arquivos: copia, anexos: ["midia/roubado.csv"], projeto: p.id });
  const ch2 = (await sim.chamadasOpenRouter()).filter((c) => c.tipo === "atelier").pop();
  conferir(!ch2?.documentos?.some((d) => d.includes("Pao de queijo")), "a IA não lê documento de projeto de outra conta");

  // Apagar o projeto apaga os arquivos dele.
  conferir((await pedir(u, `/api/code/projetos/${p.id}`, { metodo: "DELETE" })).ok, "apagou o projeto");
  const depois = destino ? await fetch(destino) : null;
  conferir(depois && !depois.ok, `o arquivo sumiu do armazenamento junto com o projeto (${depois?.status})`);
});

t.cenario("API: coleção privada só abre com a senha do dono", async () => {
  const u = await novaConta("Atelier Dados");
  await definirPlano(u.id, "pro");
  const p = await projetoComSite(u, "Padaria Dados");
  const { slug } = await json(await pedir(u, "/api/code/publicar", { json: { id: p.id, publicar: true } }));
  conferir(slug, "publicado");
  const visitante = { ip: sim.novoIp() };
  const add = await pedir(null, `/api/code/dados/${slug}/privado-contatos`, { json: { nome: "Maria" }, ip: visitante.ip, origem: false });
  conferir(add.ok, `visitante consegue mandar o formulário (${add.status})`);
  const ler = await pedir(null, `/api/code/dados/${slug}/privado-contatos`, { ip: visitante.ip });
  conferir(ler.status === 401, `visitante NÃO lê a coleção privada (${ler.status})`);
  const semSenha = await pedir(null, `/api/code/dados/${slug}/_entrar`, { json: { senha: "qualquer" }, ip: visitante.ip, origem: false });
  conferir(semSenha.status === 403, `sem senha criada, ninguém entra (${semSenha.status})`);

  conferir((await salvar(u, p.id, { senhaPainel: "123" })).status === 400, "senha curta é recusada");
  conferir((await salvar(u, p.id, { senhaPainel: "padaria-segura-1" })).ok, "dono criou a senha");
  const proj = await json(await pedir(u, `/api/code/projetos/${p.id}`));
  conferir(proj.projeto?.temSenha === true && !JSON.stringify(proj).includes("painel_hash"), "a tela sabe que há senha, mas o resumo dela não sai do servidor");

  const dono = { ip: sim.novoIp() };
  conferir((await pedir(null, `/api/code/dados/${slug}/_entrar`, { json: { senha: "errada" }, ip: dono.ip, origem: false })).status === 401, "senha errada não entra");
  conferir((await pedir(null, `/api/code/dados/${slug}/_entrar`, { json: { senha: "padaria-segura-1" }, ip: dono.ip, origem: false })).ok, "senha certa entra");
  const itens = await json(await pedir(null, `/api/code/dados/${slug}/privado-contatos`, { ip: dono.ip, cabecalhos: { "X-Aura-Senha": "padaria-segura-1" } }));
  conferir(itens.itens?.length === 1 && itens.itens[0].nome === "Maria", "com a senha, o dono lê os contatos");
  const rascunho = await json(await pedir(u, `/api/code/dados/r_${p.chave}/privado-contatos`));
  conferir(rascunho.itens?.length === 1, "no editor (rascunho), o dono vê sem digitar senha");

  // Tentativas: 8 por minuto por IP.
  const atacante = sim.novoIp();
  let bloqueou = false;
  for (let i = 0; i < 10; i++) {
    const r = await pedir(null, `/api/code/dados/${slug}/_entrar`, { json: { senha: `chute${i}` }, ip: atacante, origem: false });
    if (r.status === 429) bloqueou = true;
  }
  conferir(bloqueou, "muitas tentativas de senha são bloqueadas");
  const depois = await pedir(null, `/api/code/dados/${slug}/_entrar`, { json: { senha: "padaria-segura-1" }, ip: atacante, origem: false });
  conferir(depois.status === 429, `bloqueado, nem a senha certa passa até esperar (${depois.status})`);
});

t.cenario("navegador: Atelier, clicar na prévia, mudar texto, erro da página e histórico", async () => {
  const u = await novaConta("Atelier Tela");
  await definirPlano(u.id, "pro");
  const p = await projetoComSite(u, "Padaria Tela");
  await pedir(u, `/api/code/projetos/${p.id}/versoes`, { json: { titulo: "Site criado" } });
  const nav = await abrirNavegador();
  const erros = [];
  try {
    const ctx = await contextoLogado(nav, u, { tema: "light" });
    await ctx.addInitScript((id) => {
      try {
        localStorage.setItem("aura-code-ultimo", id);
      } catch {}
    }, p.id);
    const pg = await ctx.newPage();
    // A prévia é isolada (sem armazenamento): o script do tema que o teste injeta em todas as molduras falha lá dentro.
    pg.on("pageerror", (e) => !/sandboxed and lacks the 'allow-same-origin'|funcaoQueNaoExiste/.test(e.message) && erros.push(e.message));
    await pg.setViewportSize({ width: 1440, height: 900 });
    await pg.goto(`${sim.URL_APP}/app/code`, { waitUntil: "networkidle" });
    await pg.getByText("Aura Atelier").first().waitFor({ timeout: 20_000 });
    const quadro = pg.frameLocator('iframe[title="Prévia"]');
    await quadro.locator("h1").waitFor({ timeout: 20_000 });
    await pg.getByRole("button", { name: "Editar" }).click();
    await pg.waitForTimeout(400);
    await quadro.locator("h1").click();
    const caixa = pg.locator("textarea").filter({ hasText: "Padaria Teste" });
    await caixa.waitFor({ timeout: 10_000 });
    await caixa.fill("Padaria Nova");
    await quadro.locator("h1").filter({ hasText: "Padaria Nova" }).waitFor({ timeout: 5_000 });
    await pg.locator("body").click({ position: { x: 5, y: 5 } });
    await pg.waitForTimeout(1_800);
    const salvo = await json(await pedir(u, `/api/code/projetos/${p.id}`));
    conferir(salvo.projeto.arquivos["index.html"].includes(">Padaria Nova</h1>"), "o texto mudado na prévia foi salvo no código");
    await pg.screenshot({ path: "/tmp/claude-1000/s/236433893009/scratchpad/atelier-inspetor.png" }).catch(() => undefined);

    // Erro na página → aviso com "Corrigir com a Aura"
    const comErro = { ...salvo.projeto.arquivos, "index.html": salvo.projeto.arquivos["index.html"].replace("</body>", "<script>funcaoQueNaoExiste()</script></body>") };
    await salvar(u, p.id, { arquivos: comErro });
    await pg.reload({ waitUntil: "networkidle" });
    await pg.getByText("A página mostrou 1 erro").waitFor({ timeout: 20_000 });
    conferir(await pg.getByRole("button", { name: "Corrigir com a Aura" }).isVisible(), "aviso de erro com botão para corrigir");

    await pg.getByRole("button", { name: "Histórico" }).click();
    await pg.getByText("Site criado").waitFor({ timeout: 10_000 });
    nota("histórico abre com as versões");
    await pg.screenshot({ path: "/tmp/claude-1000/s/236433893009/scratchpad/atelier-historico.png" }).catch(() => undefined);
    await pg.keyboard.press("Escape");
  } finally {
    await nav.close();
  }
  conferir(!erros.length, `sem erro de JavaScript na tela (${erros.join(" | ").slice(0, 200)})`);
}, { tempo: 300_000 });

await t.rodar();
