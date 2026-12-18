/**
 * Área: conexões com serviços de fora (Brevo por chave; servidor MCP com login automático).
 *  - conectar com chave errada e certa; o navegador nunca vê o segredo; outra conta não vê nem usa;
 *  - login: cadastro automático do app, tela do serviço, volta com código e PKCE, token guardado cifrado;
 *  - chat: a IA consulta sozinha (leitura) e o que muda algo vira botão de confirmar; só a dona executa.
 */
import { area, conferir, sim, novaConta, pedir, json, chat, definirPlano } from "./base.mjs";

const t = area("conexoes");
const CHAVE = "xkeysib-simulacao-0123456789abcdef";
const URL_MCP = "http://127.0.0.1:54400/mcpfalso/mcp";

t.cenario("Brevo: chave, consulta no chat e ação só com confirmação", async () => {
  const u = await novaConta("Conexoes Brevo");
  await definirPlano(u.id, "pro");
  const errada = await pedir(u, "/api/conexoes", { json: { servico: "brevo", chave: "xkeysib-errada-000000000000000000" } });
  conferir(errada.status === 400 && (await json(errada)).erro === "chave", `chave errada é recusada (${errada.status})`);
  const r = await pedir(u, "/api/conexoes", { json: { servico: "brevo", chave: CHAVE } });
  const j = await json(r);
  conferir(r.ok && j.conexao?.estado === "ok" && j.conexao?.nome === "Padaria Simulada", `Brevo conectada (${JSON.stringify(j).slice(0, 120)})`);
  const lista = await json(await pedir(u, "/api/conexoes"));
  conferir(lista.conexoes?.length === 1 && !JSON.stringify(lista).includes(CHAVE) && !JSON.stringify(lista).includes("segredo"), "a lista não mostra a chave");
  const linha = (await sim.sql("select segredo from public.conexoes where id = $1", [j.conexao.id]))[0];
  conferir(linha?.segredo?.startsWith("v1.") && !linha.segredo.includes(CHAVE), "a chave fica cifrada no banco");

  const c = await chat(u, { prompt: "Como foi a minha última campanha?", persist: false, equipe: false, conexoes: [j.conexao.id] });
  conferir(c.eventos.some((e) => e.type === "etapa" && e.etapa === "conector" && e.revisor === "Brevo"), "o chat mostra que está consultando a Brevo");
  conferir(c.texto.includes("Promoção de Natal"), `a resposta usa os dados reais da Brevo (${c.texto.slice(0, 80)})`);

  const antes = (await sim.controle("/brevo/contatos")).length;
  const c2 = await chat(u, { prompt: "Adicione o contato do cliente", persist: false, equipe: false, conexoes: [j.conexao.id] });
  const acao = c2.eventos.find((e) => e.type === "acao")?.acao;
  conferir(acao?.token && acao.ferramenta === "criar_contato", "criar contato vira um pedido de confirmação");
  conferir((await sim.controle("/brevo/contatos")).length === antes, "nada foi criado antes da confirmação");

  const outra = await novaConta("Intrometida");
  const roubo = await pedir(outra, "/api/conexoes/executar", { json: { acao: acao.token } });
  conferir(roubo.status === 400, `outra conta não executa a ação (${roubo.status})`);
  const c3 = await chat(outra, { prompt: "Como foi a campanha?", persist: false, equipe: false, conexoes: [j.conexao.id] });
  conferir(!c3.eventos.some((e) => e.type === "etapa" && e.etapa === "conector") && !c3.texto.includes("Promoção de Natal"), "outra conta não usa a conexão alheia");
  const adulterada = acao.token.replace(/.$/, (x) => (x === "a" ? "b" : "a"));
  conferir((await pedir(u, "/api/conexoes/executar", { json: { acao: adulterada } })).status === 400, "pedido adulterado é recusado");

  const ok = await json(await pedir(u, "/api/conexoes/executar", { json: { acao: acao.token } }));
  conferir(ok.ok === true, `a dona confirma e a ação roda (${JSON.stringify(ok).slice(0, 80)})`);
  const contatos = await sim.controle("/brevo/contatos");
  conferir(contatos.length === antes + 1 && contatos.at(-1).email === "cliente@exemplo.com", "o contato foi criado na Brevo");

  conferir((await pedir(u, `/api/conexoes?id=${j.conexao.id}`, { metodo: "DELETE" })).ok, "desconectou");
  conferir((await json(await pedir(u, "/api/conexoes"))).conexoes.length === 0, "a conexão sumiu");
});

t.cenario("Servidor MCP com login automático (cadastro do app + PKCE) e ações no chat", async () => {
  const u = await novaConta("Conexoes MCP");
  await definirPlano(u.id, "pro");
  const semToken = await json(await pedir(u, "/api/conexoes", { json: { servico: "personalizado", url: URL_MCP } }));
  conferir(semToken.login === true, "servidor com login manda abrir a tela de login");

  const ini = await pedir(u, `/api/conexoes/login?servico=personalizado&url=${encodeURIComponent(URL_MCP)}`);
  const paraServico = ini.headers.get("location") ?? "";
  conferir(ini.status === 303 && paraServico.includes("/mcpfalso/authorize") && paraServico.includes("code_challenge="), `foi para o login do serviço com PKCE (${ini.status})`);
  const tela = await fetch(paraServico, { redirect: "manual" });
  const volta = new URL(tela.headers.get("location") ?? "");
  conferir(volta.pathname === "/api/conexoes/retorno", "o serviço devolveu para a Aura");

  const intrusa = await novaConta("Outra pessoa");
  const r0 = await pedir(intrusa, volta.pathname + volta.search);
  conferir((r0.headers.get("location") ?? "").includes("conexao_erro"), "outra conta não termina o login de ninguém");
  const r = await pedir(u, volta.pathname + volta.search);
  conferir((r.headers.get("location") ?? "").includes("conectado=personalizado"), `login concluído (${r.headers.get("location")})`);
  const lista = await json(await pedir(u, "/api/conexoes"));
  const con = lista.conexoes?.find((x) => x.servico === "personalizado");
  conferir(con?.estado === "ok", "conexão ativa");
  const repetir = await pedir(u, volta.pathname + volta.search);
  conferir((repetir.headers.get("location") ?? "").includes("conexao_erro"), "o mesmo retorno não vale duas vezes");

  const c = await chat(u, { prompt: "Quais são as minhas notas?", persist: false, equipe: false, conexoes: [con.id] });
  conferir(c.texto.includes("Reunião de segunda"), `consultou o servidor MCP (${c.texto.slice(0, 80)})`);
  const c2 = await chat(u, { prompt: "Crie uma nota com a ata", persist: false, equipe: false, conexoes: [con.id] });
  const acao = c2.eventos.find((e) => e.type === "acao")?.acao;
  conferir(acao?.ferramenta === "criar_nota", "criar nota pede confirmação");
  const feito = await json(await pedir(u, "/api/conexoes/executar", { json: { acao: acao.token } }));
  conferir(feito.ok && (await sim.controle("/mcpfalso/notas")).includes("Ata da reunião"), "confirmado, a nota foi criada no serviço");
});
await t.rodar();
