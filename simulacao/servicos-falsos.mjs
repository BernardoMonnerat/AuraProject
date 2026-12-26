/**
 * Serviços externos falsos da simulação (porta 54400). Cada um imita o formato real que o código da Aura espera:
 *   /openrouter/api/v1/...   OpenRouter (chat/completions com e sem stream, models)
 *   /mercadopago/...         Mercado Pago (Pix, preferência de cartão, assinatura preapproval, cobranças)
 *   /fal/queue/...           fila do fal.ai (enviar, status, resultado) — /fal/run/... chamada direta
 *   /whatsapp/v21.0/...      WhatsApp Cloud API (Graph): envio de mensagens
 *   /resend/emails           Resend
 *   /arquivos/...            os "arquivos de saída" do fal (um MP4 de verdade, 5 s)
 *   /_controle/...           controle dos testes (modos, aprovar pagamento, terminar vídeo, mandar WhatsApp, listas)
 * Rodar: node simulacao/servicos-falsos.mjs   (o subir.mjs já faz isso). Os endpoints de controle estão no README.
 */
import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import { createHash, createHmac, randomBytes, randomUUID } from "node:crypto";
import { HOST, PORTAS, RAIZ_APP, SEGREDOS, URL_APP, URL_SERVICOS, VIDEO_5S, esperar, lerJson, registrar, responderJson } from "./comum.mjs";

const SERVICO = "servicos";
const URL_DO_APP = process.env.AURA_SIM_APP_URL || URL_APP;
const CATALOGO = JSON.parse(fs.readFileSync(path.join(RAIZ_APP, "lib", "models.catalog.json"), "utf8"));
const MODELOS_VALIDOS = new Set([...CATALOGO.models.map((m) => m.openRouterId), CATALOGO.fallbackAuto ?? "openrouter/auto", "openrouter/auto"]);

const portador = (req) => {
  const a = String(req.headers.authorization ?? "");
  return a.toLowerCase().startsWith("bearer ") ? a.slice(7).trim() : a.toLowerCase().startsWith("key ") ? a.slice(4).trim() : null;
};
const agoraIso = () => new Date().toISOString();

// =====================================================================================================
// OpenRouter
// =====================================================================================================

const PADRAO_OR = { modo: "normal", moderacao: "aprovar", interprete: "normal", revisor: "aprovar", atrasoMs: 400, pedacos: 25, modelosIndisponiveis: [] };
const or = { ...PADRAO_OR, restantes: null, chamadas: [] };

/** Que etapa da Aura está chamando (pelo texto de sistema). */
function tipoDaChamada(mensagens) {
  const sis = mensagens.find((m) => m.role === "system")?.content ?? "";
  if (sis.startsWith("You moderate requests")) return "moderacao";
  if (sis.startsWith("You are the Aura help desk")) return "atendimento";
  if (sis.startsWith("You answer franchisees of a franchise network")) return "suporte_rede";
  if (sis.startsWith("You are the interpreter on Aura's AI team")) return "interprete";
  if (sis.startsWith("You are the director on Aura's AI team")) return "diretor";
  if (sis.startsWith("You are the reviewer on Aura's AI team, acting as a senior social video editor")) return "roteiro-revisor";
  if (sis.startsWith("You are the reviewer on Aura's AI team. Check a video prompt")) return "revisor-video";
  if (sis.startsWith("You are the reviewer on Aura's AI team")) return "revisor";
  if (sis.startsWith("You are a short-form video director")) return "roteiro";
  if (sis.startsWith("You compare answers from different AI models")) return "divergencia";
  if (sis.startsWith("Classify a WhatsApp message sent to an AI assistant that can build websites")) return "whatsapp-site";
  if (sis.startsWith("You are the creative director of Aura Atelier")) return "atelier-diretor";
  if (sis.startsWith("You are Aura Atelier")) return sis.includes("planning a change") ? "atelier-plano" : sis.includes("They only want to talk") ? "atelier-conversa" : "atelier";
  return "chat";
}

// Com foto ou áudio, o conteúdo vem em partes (texto + mídia): junta só os textos.
const textoDe = (c) => (Array.isArray(c) ? c.filter((p) => p?.type === "text").map((p) => p.text).join("\n") : String(c ?? ""));
const ultimaDoUsuario = (mensagens) => textoDe([...mensagens].reverse().find((m) => m.role === "user")?.content);

function textoDaResposta(tipo, mensagens, modelo) {
  const pedido = ultimaDoUsuario(mensagens);
  switch (tipo) {
    case "suporte_rede":
      // Suporte da rede: "simular-sem" no pedido faz a IA dizer que a base não cobre.
      return /simular-sem/i.test(pedido) ? "SEM_RESPOSTA" : "Pela base da franqueadora: peça a verba extra pelo formulário de marketing até o dia 20.";
    case "atendimento":
      // Central de atendimento: "simular-fora" no pedido faz a IA dizer que não é sobre a Aura.
      return /simular-fora/i.test(pedido) ? "[FORA]" : "Resposta da central simulada: vá em Configurações e tente de novo. Se continuar, abra um chamado.";
    case "moderacao":
      if (or.moderacao === "reprovar") return '{"ok": false, "motivo": "Pedido recusado pela moderação simulada."}';
      if (or.moderacao === "invalida") return "Claro! Posso ajudar com isso, parece tudo certo.";
      return '{"ok": true}';
    case "interprete": {
      if (or.interprete === "invalida") return "não sei responder em JSON";
      const perguntas =
        or.interprete === "perguntas"
          ? [
              { pergunta: "Para qual tipo de negócio é?", opcoes: ["Loja física", "Loja online", "Serviços"] },
              { pergunta: "Qual o tom?", opcoes: ["Formal", "Descontraído"] },
            ]
          : [];
      return JSON.stringify({
        grande: or.interprete === "perguntas",
        entendi: "Responder ao pedido da pessoa de forma clara (simulação).",
        briefing:
          "Simulated brief: answer the user's request directly, in the user's language, with a short structured answer and one concrete example. This text comes from the fake OpenRouter of the Aura simulation.",
        criterios: ["Answers the request", "Uses the user's language", "Has one example"],
        perguntas,
      });
    }
    case "revisor":
      return or.revisor === "ajustar" ? '{"nota": 6, "ajustes": ["Inclua um exemplo concreto."]}' : '{"nota": 9, "ajustes": []}';
    case "diretor":
      return `Cinematic vertical shot of ${pedido.replace(/\s+/g, " ").slice(0, 200)}, smooth dolly-in camera move, soft warm key light, shallow depth of field, natural motion, vibrant but realistic colors, professional look (simulated director prompt).`;
    case "revisor-video": {
      const m = /Prompt:\n([\s\S]*)$/.exec(pedido);
      return (m?.[1] ?? pedido).trim();
    }
    case "divergencia": {
      // Alerta de divergência (/api/divergencia): aponta um ponto em que as respostas discordam, com os nomes que vieram.
      const nomes = [...pedido.matchAll(/^### (.+)$/gm)].map((m) => m[1].trim());
      return JSON.stringify({
        nivel: "parcial",
        resumo: "As respostas concordam no geral, mas divergem num número (simulação).",
        pontos: [{ tema: "Valor citado", posicoes: nomes.slice(0, 2).map((n, i) => ({ modelo: n, diz: i ? "Diz 10." : "Diz 12." })) }],
        conferir: "Confira o valor numa fonte oficial.",
      });
    }
    case "whatsapp-site": {
      // Site pelo WhatsApp: decide pelo texto (determinístico para o teste).
      const t = pedido.toLowerCase();
      if (/quanto custa/.test(t)) return '{"acao":"conversa"}';
      if (/troca|muda|cor/.test(t)) return '{"acao":"mudar"}';
      if (/publica/.test(t)) return '{"acao":"publicar"}';
      return '{"acao":"novo"}';
    }
    case "atelier-plano":
      return "<plano>\n**Objetivo:** site simulado.\n\n## Página\n- Abertura com botão\n- Formulário de contato\n</plano>\n<mensagem>Plano simulado. Aprove para criar.</mensagem>";
    case "atelier-conversa":
      return "<mensagem>Resposta simulada sobre o seu site, sem mudar nada.</mensagem><sugestao>Troque a cor principal</sugestao>";
    case "atelier-diretor":
      return "<resumo>Vou criar um site de padaria com cardápio, encomendas e área do dono.</resumo>\n<briefing>\n1. Business: bakery.\n2. Pages: index.html (hero, menu, order form), admin.html.\n</briefing>";
    case "atelier":
      return respostaAtelier(pedido.includes("Creative brief") ? pedido : pedido);
    case "roteiro":
    case "roteiro-revisor":
      return JSON.stringify({
        titulo: "Vídeo simulado",
        cenas: [
          { ocasiao: "reels", pedido: "Close-up dinâmico do produto girando sobre uma mesa clara, câmera aproximando devagar, luz suave de janela, cores quentes e fundo desfocado.", duracao: 5, usaFoto: false },
          { ocasiao: "produto", pedido: "Pessoa sorrindo segura o produto em frente a uma vitrine iluminada, câmera estável na altura do peito, luz de fim de tarde, clima acolhedor.", duracao: 5, usaFoto: false },
        ],
        narracao: "Conheça a novidade da semana. Passe na loja e aproveite!",
        musica: "upbeat acoustic pop, warm",
      });
    default: {
      const curto = pedido.replace(/\s+/g, " ").slice(0, 120);
      return `**Resposta simulada** do modelo \`${modelo}\`.\n\nVocê pediu: "${curto}".\n\n- Este texto vem do OpenRouter falso da simulação.\n- Ele é determinístico, para os testes conferirem.\n\nFim da resposta simulada.`;
    }
  }
}

/** Aura Atelier falso: cria um site com área do dono na primeira vez; depois, muda por trecho. */
function respostaAtelier(pedido) {
  const existe = pedido.includes('<arquivo caminho="index.html">');
  if (pedido.includes("trecho-que-nao-existe"))
    return '<passo>Tentando</passo><editar caminho="css/estilo.css"><trocar><de>isto nao existe no arquivo</de><para>x</para></trocar></editar><mensagem>Tentei.</mensagem>';
  if (pedido.includes("erro-de-proposito"))
    return '<passo>Colocando um erro</passo><editar caminho="index.html"><trocar><de></body></de><para><script>funcaoQueNaoExiste()</script>\n</body></para></trocar></editar><mensagem>Feito.</mensagem>';
  if (existe)
    return '<passo>Trocando a cor</passo><editar caminho="css/estilo.css"><trocar><de>--cor: #2563eb;</de><para>--cor: #16a34a;</para></trocar></editar><mensagem>Troquei a cor principal para verde.</mensagem><sugestao>Adicione depoimentos</sugestao><sugestao>Mude o título</sugestao>';
  const cabeca = (titulo) =>
    `<!DOCTYPE html>\n<html lang="pt-BR">\n<head>\n<meta charset="utf-8">\n<meta name="viewport" content="width=device-width, initial-scale=1">\n<title>${titulo}</title>\n<meta name="description" content="Site de teste da simulação do Aura Atelier.">\n<meta property="og:title" content="${titulo}">\n<meta property="og:description" content="Site de teste.">\n<link rel="stylesheet" href="css/estilo.css">\n</head>\n`;
  return [
    "<passo>Montando a página</passo>",
    '<arquivo caminho="index.html">',
    cabeca("Padaria Teste") +
      '<body>\n<header><h1 id="titulo">Padaria Teste</h1><p class="sub">Pão quentinho todo dia</p></header>\n<main>\n<a class="botao" href="admin.html">Área do dono</a>\n<form id="form-contato"><input name="nome" placeholder="Nome" required><button>Enviar</button></form>\n<p id="ok"></p>\n</main>\n<script>\ndocument.getElementById("form-contato").addEventListener("submit", async (e) => {\n  e.preventDefault();\n  await Aura.dados("privado-contatos").adicionar({ nome: e.target.nome.value });\n  document.getElementById("ok").textContent = "Recebido!";\n});\n</script>\n</body>\n</html>',
    "</arquivo>",
    '<arquivo caminho="admin.html">',
    cabeca("Área do dono") +
      '<body>\n<h1>Área do dono</h1>\n<form id="entrar"><input type="password" name="senha"><button>Entrar</button></form>\n<ul id="lista"></ul>\n<script>\ndocument.getElementById("entrar").addEventListener("submit", async (e) => {\n  e.preventDefault();\n  const ok = await Aura.entrar(e.target.senha.value);\n  if (!ok) return (document.getElementById("lista").textContent = "Senha incorreta");\n  const itens = await Aura.dados("privado-contatos").listar();\n  document.getElementById("lista").innerHTML = itens.map((i) => "<li>" + i.nome + "</li>").join("");\n});\n</script>\n</body>\n</html>',
    "</arquivo>",
    '<arquivo caminho="css/estilo.css">',
    ":root {\n  --cor: #2563eb;\n  --fundo: #ffffff;\n}\nbody { font-family: sans-serif; background: var(--fundo); }\nh1 { color: var(--cor); }\n.botao { background: var(--cor); color: #fff; padding: 8px 12px; }\n",
    "</arquivo>",
    "<mensagem>Criei o site da padaria com formulário de contato e área do dono.</mensagem>",
    "<sugestao>Adicione o cardápio</sugestao>",
  ].join("\n");
}

/** Divide o texto em N pedaços (o último pedaço do stream leva o usage). */
function emPedacos(texto, n) {
  const tam = Math.max(1, Math.ceil(texto.length / n));
  const out = [];
  for (let i = 0; i < texto.length; i += tam) out.push(texto.slice(i, i + tam));
  return out;
}

function usoDe(caracteresEntrada, caracteresSaida) {
  const prompt = Math.ceil(caracteresEntrada / 4);
  const completion = Math.ceil(caracteresSaida / 4);
  // Preço fixo da simulação: US$ 1 por milhão de tokens de entrada e US$ 4 por milhão de saída.
  const cost = Math.round(((prompt * 1 + completion * 4) / 1_000_000) * 1e8) / 1e8;
  return { prompt_tokens: prompt, completion_tokens: completion, total_tokens: prompt + completion, cost, is_byok: false };
}

/**
 * O modo (lento, erro5xx, erro_no_meio) vale só para as respostas de chat (não para moderação, intérprete e revisor,
 * que têm os próprios ajustes). Com `vezes`, vale para as próximas N respostas de chat e depois volta ao normal.
 */
function modoAtual(tipo) {
  if (tipo !== "chat") return "normal";
  const modo = or.modo;
  if (or.restantes !== null && modo !== "normal") {
    or.restantes -= 1;
    if (or.restantes <= 0) {
      or.modo = "normal";
      or.restantes = null;
    }
  }
  return modo;
}

/**
 * IA falsa com ferramentas (conexões no chat): na primeira rodada escolhe uma ferramenta pelo pedido; depois que recebe o
 * resultado, responde com ele. "contato" → criar contato na Brevo; "nota" → Notion falso (criar ou listar);
 * senão, campanhas da Brevo.
 */
function responderComFerramentas(res, b, mensagens, registro, caracteres) {
  registro.tipo = "ferramentas";
  registro.ferramentas = (b.tools ?? []).map((t) => t.function?.name);
  registro.resultados = mensagens.filter((m) => m.role === "tool").map((m) => textoDe(m.content).slice(0, 300));
  const uso = usoDe(caracteres, 60);
  const base = { id: `gen-${Date.now()}`, provider: "Simulacao", model: b.model, object: "chat.completion", created: Math.floor(Date.now() / 1000), usage: uso };
  const ultima = mensagens[mensagens.length - 1];
  if (ultima?.role === "tool" || !b.tools?.length) {
    const r = registro.resultados.join(" | ");
    return responderJson(res, 200, { ...base, choices: [{ index: 0, finish_reason: "stop", message: { role: "assistant", content: `Resultado das conexões: ${r.slice(0, 400)}` } }] });
  }
  const pedido = ultimaDoUsuario(mensagens);
  const nomes = registro.ferramentas;
  const acha = (fim) => nomes.find((n) => n.endsWith(fim));
  let nome, args = {};
  if (/contato/i.test(pedido)) (nome = acha("__criar_contato")), (args = { email: "cliente@exemplo.com", nome: "Cliente Teste" });
  else if (/nota/i.test(pedido) && /crie|criar/i.test(pedido)) (nome = acha("criar_nota")), (args = { titulo: "Ata da reunião" });
  else if (/nota/i.test(pedido)) nome = acha("listar_notas");
  else (nome = acha("__campanhas")), (args = { limite: 5 });
  if (!nome) return responderJson(res, 200, { ...base, choices: [{ index: 0, finish_reason: "stop", message: { role: "assistant", content: "Sem ferramenta para isso." } }] });
  return responderJson(res, 200, { ...base, choices: [{ index: 0, finish_reason: "tool_calls", message: { role: "assistant", content: "", tool_calls: [{ id: `call_${randomBytes(4).toString("hex")}`, type: "function", function: { name: nome, arguments: JSON.stringify(args) } }] } }] });
}

// ---------------------------------------------------------------- Brevo (chave de API)

const CHAVE_BREVO = "xkeysib-simulacao-0123456789abcdef";
const brevoSim = { contatos: [] };
async function tratarBrevo(req, res, rota) {
  if (req.headers["api-key"] !== CHAVE_BREVO) {
    req.resume();
    return responderJson(res, 401, { code: "unauthorized", message: "Key not found" });
  }
  if (rota === "/account" && req.method === "GET") return responderJson(res, 200, { companyName: "Padaria Simulada", email: "dono@exemplo.com", plan: [{ type: "free", credits: 300 }] });
  if (rota.startsWith("/contacts/lists") && req.method === "GET") return responderJson(res, 200, { lists: [{ id: 2, name: "Clientes", uniqueSubscribers: 120 }], count: 1 });
  if (rota.startsWith("/contacts") && req.method === "GET") return responderJson(res, 200, { contacts: brevoSim.contatos, count: brevoSim.contatos.length });
  if (rota === "/contacts" && req.method === "POST") {
    const c = await lerJson(req);
    brevoSim.contatos.push(c);
    return responderJson(res, 201, { id: brevoSim.contatos.length });
  }
  if (rota.startsWith("/emailCampaigns") && req.method === "GET")
    return responderJson(res, 200, { campaigns: [{ id: 7, name: "Promoção de Natal", status: "sent", statistics: { globalStats: { sent: 1000, uniqueViews: 412, uniqueClicks: 88 } } }], count: 1 });
  if (rota === "/senders" && req.method === "GET") return responderJson(res, 200, { senders: [{ id: 1, name: "Padaria", email: "dono@exemplo.com", active: true }] });
  req.resume();
  return responderJson(res, 404, { code: "not_found" });
}

// ---------------------------------------------------------------- servidor MCP falso com login (cadastro automático + PKCE)

const mcpSim = { codigos: new Map(), tokens: new Set(), notas: ["Reunião de segunda", "Ideias de post"] };
const b64url = (buf) => buf.toString("base64url");
async function tratarMcpFalso(req, res, rota, url) {
  const base = `${URL_SERVICOS}/mcpfalso`;
  if (rota === "/register" && req.method === "POST") {
    const c = await lerJson(req);
    return responderJson(res, 201, { client_id: `cli-${randomBytes(4).toString("hex")}`, redirect_uris: c.redirect_uris });
  }
  if (rota === "/authorize" && req.method === "GET") {
    const codigo = `cod-${randomBytes(6).toString("hex")}`;
    mcpSim.codigos.set(codigo, url.searchParams.get("code_challenge"));
    const volta = new URL(url.searchParams.get("redirect_uri"));
    volta.searchParams.set("code", codigo);
    volta.searchParams.set("state", url.searchParams.get("state") ?? "");
    res.writeHead(302, { Location: volta.toString() });
    return res.end();
  }
  if (rota === "/token" && req.method === "POST") {
    const corpo = new URLSearchParams(await new Promise((ok) => { let d = ""; req.on("data", (x) => (d += x)); req.on("end", () => ok(d)); }));
    const desafio = mcpSim.codigos.get(corpo.get("code") ?? "");
    if (corpo.get("grant_type") !== "authorization_code" || !desafio || b64url(createHash("sha256").update(corpo.get("code_verifier") ?? "").digest()) !== desafio)
      return responderJson(res, 400, { error: "invalid_grant" });
    mcpSim.codigos.delete(corpo.get("code"));
    const token = `tk-${randomBytes(8).toString("hex")}`;
    mcpSim.tokens.add(token);
    return responderJson(res, 200, { access_token: token, token_type: "Bearer", expires_in: 3600, refresh_token: `rf-${randomBytes(6).toString("hex")}` });
  }
  if (rota === "/mcp" && req.method === "POST") {
    const token = String(req.headers.authorization ?? "").replace(/^Bearer /, "");
    if (!mcpSim.tokens.has(token)) {
      req.resume();
      res.writeHead(401, { "WWW-Authenticate": `Bearer resource_metadata="${URL_SERVICOS}/.well-known/oauth-protected-resource/mcpfalso/mcp"`, "Content-Type": "application/json" });
      return res.end('{"error":"invalid_token"}');
    }
    const m = await lerJson(req);
    if (m.method === "notifications/initialized") {
      res.writeHead(202);
      return res.end();
    }
    let result;
    if (m.method === "initialize") result = { protocolVersion: "2025-06-18", capabilities: { tools: {} }, serverInfo: { name: "notas-falsas", version: "1" } };
    else if (m.method === "tools/list")
      result = {
        tools: [
          { name: "listar_notas", description: "Lista as notas.", inputSchema: { type: "object", properties: {} }, annotations: { readOnlyHint: true } },
          { name: "criar_nota", description: "Cria uma nota.", inputSchema: { type: "object", properties: { titulo: { type: "string" } }, required: ["titulo"] } },
        ],
      };
    else if (m.method === "tools/call") {
      if (m.params?.name === "criar_nota") mcpSim.notas.push(String(m.params?.arguments?.titulo ?? ""));
      const texto = m.params?.name === "criar_nota" ? `Nota criada: ${m.params?.arguments?.titulo}` : `Notas: ${mcpSim.notas.join(", ")}`;
      // Resposta em fluxo de eventos, como muitos servidores MCP de verdade.
      res.writeHead(200, { "Content-Type": "text/event-stream", "Mcp-Session-Id": "sessao-falsa" });
      return res.end(`event: message\ndata: ${JSON.stringify({ jsonrpc: "2.0", id: m.id, result: { content: [{ type: "text", text: texto }] } })}\n\n`);
    } else return responderJson(res, 200, { jsonrpc: "2.0", id: m.id, error: { code: -32601, message: "method not found" } });
    res.writeHead(200, { "Content-Type": "application/json", "Mcp-Session-Id": "sessao-falsa" });
    return res.end(JSON.stringify({ jsonrpc: "2.0", id: m.id, result }));
  }
  req.resume();
  void base;
  return responderJson(res, 404, { erro: "rota mcp falsa" });
}

async function tratarOpenRouter(req, res, rota) {
  if (rota === "/api/v1/models" && req.method === "GET") {
    return responderJson(res, 200, { data: [...MODELOS_VALIDOS].map((id) => ({ id, name: id, context_length: 200000, pricing: { prompt: "0.000001", completion: "0.000004" } })) });
  }
  if (rota !== "/api/v1/chat/completions" || req.method !== "POST") return responderJson(res, 404, { error: { message: "Not Found", code: 404 } });
  if (portador(req) !== SEGREDOS.openrouter) return responderJson(res, 401, { error: { message: "No auth credentials found", code: 401 } });
  const b = await lerJson(req);
  const mensagens = Array.isArray(b.messages) ? b.messages : [];
  const tipo = tipoDaChamada(mensagens);
  const caracteres = mensagens.reduce((t, m) => t + textoDe(m.content).length, 0);
  const registro = {
    quando: agoraIso(),
    modelo: b.model,
    tipo,
    stream: !!b.stream,
    caracteresPrompt: caracteres,
    mensagens: mensagens.length,
    documentos: mensagens.flatMap((m) => [...textoDe(m.content).matchAll(/<documento caminho="[^"]+">\n?([\s\S]{0,200})/g)].map((x) => x[1])),
    imagens: mensagens.reduce((n, m) => n + (Array.isArray(m.content) ? m.content.filter((x) => x?.type === "image_url").length : 0), 0),
    max_tokens: b.max_tokens,
    web: Array.isArray(b.plugins) && b.plugins.some((p) => p?.id === "web"),
    referer: req.headers["http-referer"] ?? null,
    status: 200,
    modo: null,
  };
  or.chamadas.push(registro);

  if (!MODELOS_VALIDOS.has(b.model) || or.modelosIndisponiveis.includes(b.model)) {
    registro.status = 400;
    return responderJson(res, 400, { error: { message: `${b.model} is not a valid model ID`, code: 400 } });
  }
  if (Array.isArray(b.tools) || mensagens.some((m) => m.role === "tool")) return responderComFerramentas(res, b, mensagens, registro, caracteres);
  const modo = modoAtual(tipo);
  registro.modo = modo;
  if (modo === "erro5xx" || (tipo === "moderacao" && or.moderacao === "erro")) {
    registro.status = 502;
    return responderJson(res, 502, { error: { message: "Provider returned error (simulação)", code: 502 } });
  }

  const texto = textoDaResposta(tipo, mensagens, b.model);
  const uso = usoDe(caracteres, texto.length);
  const id = `gen-${Date.now()}-${randomBytes(6).toString("hex")}`;
  const criado = Math.floor(Date.now() / 1000);

  if (!b.stream) {
    if (modo === "lento") await esperar(or.atrasoMs * or.pedacos);
    return responderJson(res, 200, {
      id, provider: "Simulacao", model: b.model, object: "chat.completion", created: criado,
      choices: [{ index: 0, finish_reason: "stop", native_finish_reason: "stop", message: { role: "assistant", content: texto } }],
      usage: uso,
    });
  }

  res.writeHead(200, { "Content-Type": "text/event-stream", "Cache-Control": "no-cache", Connection: "keep-alive" });
  let fechado = false;
  req.on("close", () => (fechado = true));
  res.on("close", () => (fechado = true));
  const enviar = (obj) => !fechado && res.write(`data: ${JSON.stringify(obj)}\n\n`);
  const pedaco = (conteudo, extra = {}) => ({ id, provider: "Simulacao", model: b.model, object: "chat.completion.chunk", created: criado, choices: [{ index: 0, delta: { role: "assistant", content: conteudo }, finish_reason: null, native_finish_reason: null, logprobs: null }], ...extra });

  res.write(": OPENROUTER PROCESSING\n\n");
  const partes = emPedacos(texto, tipo === "chat" ? or.pedacos : 3);
  const atraso = modo === "lento" ? or.atrasoMs : tipo === "chat" ? 15 : 0;
  for (let i = 0; i < partes.length; i++) {
    if (fechado) {
      registro.status = 499;
      registro.parouNoPedaco = i;
      return;
    }
    if (atraso) await esperar(atraso);
    if (modo === "erro_no_meio" && i === Math.floor(partes.length / 2)) {
      enviar({ id, object: "chat.completion.chunk", created: criado, error: { code: "server_error", message: "Provider disconnected (simulação)" }, choices: [{ index: 0, delta: { content: "" }, finish_reason: "error" }] });
      registro.status = 502;
      return res.end();
    }
    enviar(pedaco(partes[i]));
  }
  if (registro.web) {
    enviar(pedaco("", { choices: [{ index: 0, delta: { content: "", annotations: [{ type: "url_citation", url_citation: { url: "https://exemplo.simulacao.local/fonte", title: "Fonte simulada", content: "" } }] }, finish_reason: null }] }));
  }
  enviar({ id, provider: "Simulacao", model: b.model, object: "chat.completion.chunk", created: criado, choices: [{ index: 0, delta: { role: "assistant", content: "" }, finish_reason: "stop", native_finish_reason: "stop" }] });
  enviar({ id, provider: "Simulacao", model: b.model, object: "chat.completion.chunk", created: criado, choices: [{ index: 0, delta: { role: "assistant", content: "" }, finish_reason: null }], usage: uso });
  if (!fechado) res.write("data: [DONE]\n\n");
  res.end();
}

// =====================================================================================================
// Mercado Pago
// =====================================================================================================

const mp = { pagamentos: new Map(), assinaturas: new Map(), cobrancas: new Map(), preferencias: new Map(), idempotencia: new Map(), avisos: [], chamadas: [], falhas: {},
  // Ids crescem com o relógio: o banco da simulação guarda os pagamentos de execuções anteriores (pagamentos_mp), e um id
  // repetido depois de reiniciar os serviços seria tratado pelo app como "aviso já processado".
  seq: Math.floor(Date.now() / 1000) * 1000, seqCobranca: 9_000_000_000_000 + Math.floor(Date.now() / 1000) * 1000 };
/** Falhas forçadas na API do MP (controle /_controle/mp/falhas): { "PUT /preapproval": 500, "GET /preapproval": 503, "GET /v1/payments": 500 }. */
const PADRAO_FALHAS_MP = {};
const AVISO_MP_PADRAO = `${URL_DO_APP}/api/pagamentos/aviso`;
// PNG 1x1 (o QR do Pix falso).
const QR_PNG = "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=";

const pagadorId = (email) => 100_000_000 + (Array.from(String(email ?? "")).reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7) % 899_999_999);

function novoPagamento(dados) {
  const id = ++mp.seq;
  const p = {
    id,
    date_created: agoraIso(),
    date_approved: null,
    date_last_updated: agoraIso(),
    money_release_date: null,
    operation_type: "regular_payment",
    payment_method_id: "pix",
    payment_type_id: "bank_transfer",
    status: "pending",
    status_detail: "pending_waiting_transfer",
    currency_id: "BRL",
    description: "",
    live_mode: false,
    transaction_amount: 0,
    external_reference: null,
    notification_url: null,
    payer: { id: null, email: null, first_name: null },
    ...dados,
  };
  mp.pagamentos.set(String(id), p);
  return p;
}

/** Manda o aviso (webhook) ao app com x-signature válida (ou errada, ou sem), como o MP faz. */
async function avisarMp({ tipo, dataId, url = AVISO_MP_PADRAO, assinatura = "certa", corpo = null, requestId = null, ts = null }) {
  const rid = requestId ?? randomUUID();
  const carimbo = ts ?? String(Date.now());
  const manifesto = `id:${String(dataId).toLowerCase()};request-id:${rid};ts:${carimbo};`;
  const v1 = createHmac("sha256", assinatura === "errada" ? "segredo-errado" : SEGREDOS.mercadopagoAviso).update(manifesto).digest("hex");
  const acao = tipo === "payment" ? "payment.updated" : "updated";
  const body = corpo ?? { action: acao, api_version: "v1", data: { id: String(dataId) }, date_created: agoraIso(), id: Date.now(), live_mode: false, type: tipo, user_id: "123456789" };
  const destino = new URL(url);
  destino.searchParams.set("data.id", String(dataId));
  destino.searchParams.set("type", tipo);
  const cabecalhos = { "Content-Type": "application/json", "x-request-id": rid };
  if (assinatura !== "sem") cabecalhos["x-signature"] = `ts=${carimbo},v1=${v1}`;
  const registro = { n: mp.avisos.length + 1, quando: agoraIso(), tipo, dataId: String(dataId), url: destino.toString(), assinatura, requestId: rid, ts: carimbo, corpo: body, cabecalhos, status: null, erro: null };
  mp.avisos.push(registro);
  try {
    const r = await fetch(destino, { method: "POST", headers: cabecalhos, body: JSON.stringify(body), signal: AbortSignal.timeout(60_000) });
    registro.status = r.status;
  } catch (err) {
    registro.erro = String(err?.cause?.message ?? err?.message ?? err);
  }
  registrar(SERVICO, `aviso MP ${tipo} ${dataId} (${assinatura}) → ${registro.status ?? registro.erro}`);
  return registro;
}

function somaMeses(d, meses) {
  const r = new Date(d);
  r.setMonth(r.getMonth() + meses);
  return r;
}

async function tratarMercadoPago(req, res, rota) {
  const metodo = req.method;
  // Páginas de pagamento (init_point): para testar no navegador, com botões que chamam o controle.
  let m = /^\/(checkout|assinatura)\/([\w-]+)$/.exec(rota);
  if (m && metodo === "GET") {
    const ehAssinatura = m[1] === "assinatura";
    const alvo = ehAssinatura ? mp.assinaturas.get(m[2]) : mp.preferencias.get(m[2]);
    if (!alvo) return responderJson(res, 404, { message: "not found" });
    const volta = ehAssinatura ? alvo.back_url : alvo.back_urls?.success;
    const acao = ehAssinatura ? `/_controle/mp/assinaturas/${m[2]}/autorizar` : `/_controle/mp/preferencias/${m[2]}/pagar`;
    const html = `<!doctype html><meta charset="utf-8"><title>Mercado Pago (simulação)</title>
<body style="font-family:sans-serif;max-width:480px;margin:40px auto">
<h1>Mercado Pago — simulação</h1><p>${ehAssinatura ? `Assinatura: ${alvo.reason}` : `Pagamento: ${alvo.items?.[0]?.title}`}</p>
<p>Valor: R$ ${(ehAssinatura ? alvo.auto_recurring?.transaction_amount : alvo.items?.[0]?.unit_price)?.toFixed(2)}</p>
<button id="ok">Aprovar</button> <button id="nao">Recusar</button><p id="s"></p>
<script>
async function ir(status){document.getElementById('s').textContent='processando...';
const r=await fetch(${JSON.stringify(acao)},{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({status})});
const j=await r.json();document.getElementById('s').textContent=JSON.stringify(j.aviso?{aviso:j.aviso.status}:j);
${volta ? `setTimeout(()=>location.href=${JSON.stringify(volta)},800);` : ""}}
document.getElementById('ok').onclick=()=>ir('approved');document.getElementById('nao').onclick=()=>ir('rejected');
</script></body>`;
    res.writeHead(200, { "Content-Type": "text/html; charset=utf-8" });
    return res.end(html);
  }

  if (portador(req) !== SEGREDOS.mercadopagoToken) {
    req.resume();
    return responderJson(res, 401, { message: "invalid access token", error: "unauthorized", status: 401, cause: [] });
  }
  const corpo = metodo === "POST" || metodo === "PUT" ? await lerJson(req) : null;
  mp.chamadas.push({ quando: agoraIso(), metodo, rota, corpo, idempotencia: req.headers["x-idempotency-key"] ?? null });
  // Falha forçada pelo teste: "<MÉTODO> <início da rota>" (ex.: "PUT /preapproval" faz o cancelamento da assinatura falhar).
  const falha = Object.entries(mp.falhas).find(([chave]) => {
    const [m, prefixo] = chave.split(" ");
    return m === metodo && rota.startsWith(prefixo);
  });
  if (falha) return responderJson(res, Number(falha[1]), { message: "falha simulada do Mercado Pago", error: "internal_error", status: Number(falha[1]), cause: [] });

  if (rota === "/v1/payments" && metodo === "POST") {
    const chave = req.headers["x-idempotency-key"];
    if (chave && mp.idempotencia.has(chave)) return responderJson(res, 200, mp.pagamentos.get(mp.idempotencia.get(chave)));
    if (corpo.payment_method_id !== "pix") return responderJson(res, 400, { message: "a simulação só cria Pix por /v1/payments", error: "bad_request", status: 400, cause: [] });
    if (!(Number(corpo.transaction_amount) > 0)) return responderJson(res, 400, { message: "transaction_amount inválido", error: "bad_request", status: 400, cause: [{ code: 4037 }] });
    const p = novoPagamento({
      description: corpo.description ?? "",
      transaction_amount: Number(corpo.transaction_amount),
      external_reference: corpo.external_reference ?? null,
      notification_url: corpo.notification_url ?? null,
      date_of_expiration: corpo.date_of_expiration ?? null,
      payer: { id: pagadorId(corpo.payer?.email), email: corpo.payer?.email ?? null, first_name: corpo.payer?.first_name ?? null },
    });
    p.point_of_interaction = {
      type: "PIX",
      transaction_data: {
        qr_code: `00020126580014br.gov.bcb.pix0136simulacao-aura-${p.id}520400005303986540${p.transaction_amount.toFixed(2).length}${p.transaction_amount.toFixed(2)}5802BR5913AURA SIMULACAO6009SAO PAULO62070503***6304ABCD`,
        qr_code_base64: QR_PNG,
        ticket_url: `${URL_SERVICOS}/mercadopago/pix/${p.id}`,
      },
    };
    if (chave) mp.idempotencia.set(chave, String(p.id));
    registrar(SERVICO, `MP: Pix ${p.id} criado (R$ ${p.transaction_amount}) ref=${p.external_reference}`);
    return responderJson(res, 201, p);
  }
  m = /^\/v1\/payments\/(\d+)$/.exec(rota);
  if (m && metodo === "GET") {
    const p = mp.pagamentos.get(m[1]);
    return p ? responderJson(res, 200, p) : responderJson(res, 404, { message: "Payment not found", error: "not_found", status: 404, cause: [{ code: 2000, description: "Payment not found" }] });
  }
  if (rota === "/checkout/preferences" && metodo === "POST") {
    const id = `123456789-${randomUUID()}`;
    const pref = { id, ...corpo, date_created: agoraIso(), init_point: `${URL_SERVICOS}/mercadopago/checkout/${id}`, sandbox_init_point: `${URL_SERVICOS}/mercadopago/checkout/${id}` };
    mp.preferencias.set(id, pref);
    return responderJson(res, 201, pref);
  }
  if (rota === "/preapproval" && metodo === "POST") {
    const chave = req.headers["x-idempotency-key"];
    if (chave && mp.idempotencia.has(chave)) return responderJson(res, 200, mp.assinaturas.get(mp.idempotencia.get(chave)));
    const id = randomBytes(16).toString("hex");
    const a = {
      id,
      payer_id: pagadorId(corpo.payer_email),
      payer_email: corpo.payer_email ?? "",
      back_url: corpo.back_url ?? null,
      collector_id: 123456789,
      application_id: 987654321,
      status: "pending",
      reason: corpo.reason ?? "",
      external_reference: corpo.external_reference ?? null,
      date_created: agoraIso(),
      last_modified: agoraIso(),
      init_point: `${URL_SERVICOS}/mercadopago/assinatura/${id}`,
      auto_recurring: { ...corpo.auto_recurring },
      next_payment_date: null,
      payment_method_id: null,
    };
    mp.assinaturas.set(id, a);
    if (chave) mp.idempotencia.set(chave, id);
    registrar(SERVICO, `MP: assinatura ${id} criada (pending) ref=${a.external_reference}`);
    return responderJson(res, 201, a);
  }
  m = /^\/preapproval\/([\w-]+)$/.exec(rota);
  if (m) {
    const a = mp.assinaturas.get(m[1]);
    if (!a) return responderJson(res, 404, { message: "Preapproval not found", error: "not_found", status: 404, cause: [] });
    if (metodo === "GET") return responderJson(res, 200, a);
    if (metodo === "PUT") {
      if (a.status === "cancelled") return responderJson(res, 400, { message: "You can not modify a cancelled preapproval", error: "bad_request", status: 400, cause: [] });
      if (typeof corpo.status === "string") a.status = corpo.status;
      a.last_modified = agoraIso();
      registrar(SERVICO, `MP: assinatura ${a.id} → ${a.status} (pelo app)`);
      // Como o MP: a mudança também gera aviso para o endereço do painel.
      setTimeout(() => avisarMp({ tipo: "subscription_preapproval", dataId: a.id }).catch(() => undefined), 50);
      return responderJson(res, 200, a);
    }
  }
  m = /^\/authorized_payments\/(\d+)$/.exec(rota);
  if (m && metodo === "GET") {
    const c = mp.cobrancas.get(m[1]);
    return c ? responderJson(res, 200, c) : responderJson(res, 404, { message: "Authorized payment not found", error: "not_found", status: 404, cause: [] });
  }
  return responderJson(res, 404, { message: `rota do Mercado Pago não imitada pela simulação: ${metodo} ${rota}`, error: "not_found", status: 404 });
}

/** Muda o status de um pagamento e avisa o app. */
async function mudarPagamento(p, status, opcoes = {}) {
  const detalhe = { approved: "accredited", rejected: "cc_rejected_other_reason", refunded: "refunded", charged_back: "settled", cancelled: "expired", in_mediation: "in_process" };
  p.status = status;
  p.status_detail = detalhe[status] ?? status;
  p.date_last_updated = agoraIso();
  if (status === "approved" && !p.date_approved) p.date_approved = opcoes.date_approved ?? agoraIso();
  if (Number(opcoes.transaction_amount) > 0) p.transaction_amount = Number(opcoes.transaction_amount);
  const aviso = opcoes.avisar === false ? null : await avisarMp({ tipo: "payment", dataId: p.id, url: p.notification_url ?? AVISO_MP_PADRAO, assinatura: opcoes.assinatura ?? "certa" });
  return { pagamento: p, aviso };
}

/** Cobrança recorrente de uma assinatura (authorized_payment + payment "recurring_payment"). */
async function cobrarAssinatura(a, opcoes = {}) {
  const status = opcoes.status ?? "approved";
  const p = novoPagamento({
    operation_type: "recurring_payment",
    payment_method_id: "visa",
    payment_type_id: "credit_card",
    description: a.reason,
    transaction_amount: Number(opcoes.transaction_amount) > 0 ? Number(opcoes.transaction_amount) : Number(a.auto_recurring?.transaction_amount ?? 0),
    // Como no MP real, a cobrança pode vir sem external_reference (o app usa a da assinatura).
    external_reference: opcoes.semReferencia ? null : a.external_reference,
    payer: { id: a.payer_id, email: a.payer_email },
    status,
    status_detail: status === "approved" ? "accredited" : "cc_rejected_other_reason",
    date_approved: status === "approved" ? agoraIso() : null,
  });
  const id = ++mp.seqCobranca;
  const c = {
    id,
    preapproval_id: a.id,
    type: "scheduled",
    status: status === "approved" ? "processed" : "recycling",
    date_created: agoraIso(),
    last_modified: agoraIso(),
    transaction_amount: p.transaction_amount,
    currency_id: "BRL",
    reason: a.reason,
    external_reference: a.external_reference,
    payment: { id: p.id, status: p.status, status_detail: p.status_detail },
    debit_date: agoraIso(),
  };
  mp.cobrancas.set(String(id), c);
  if (status === "approved" && !opcoes.primeira) {
    // A primeira cobrança (na autorização) já é a do período que a autorização marcou; as seguintes empurram a data.
    const freq = Number(a.auto_recurring?.frequency ?? 1) || 1;
    a.next_payment_date = somaMeses(a.next_payment_date ? new Date(a.next_payment_date) : new Date(), freq).toISOString();
    a.last_modified = agoraIso();
  }
  const avisos = [];
  if (opcoes.avisar !== false) {
    avisos.push(await avisarMp({ tipo: "subscription_authorized_payment", dataId: id, assinatura: opcoes.assinatura ?? "certa" }));
    if (opcoes.avisarPagamento) avisos.push(await avisarMp({ tipo: "payment", dataId: p.id }));
  }
  return { cobranca: c, pagamento: p, assinatura: a, avisos };
}

async function controleMp(req, res, rota) {
  const b = req.method === "POST" ? await lerJson(req) : {};
  if (rota === "/pagamentos" && req.method === "GET") return responderJson(res, 200, [...mp.pagamentos.values()]);
  if (rota === "/assinaturas" && req.method === "GET") return responderJson(res, 200, [...mp.assinaturas.values()]);
  if (rota === "/preferencias" && req.method === "GET") return responderJson(res, 200, [...mp.preferencias.values()]);
  if (rota === "/cobrancas" && req.method === "GET") return responderJson(res, 200, [...mp.cobrancas.values()]);
  if (rota === "/avisos" && req.method === "GET") return responderJson(res, 200, mp.avisos);
  if (rota === "/chamadas" && req.method === "GET") return responderJson(res, 200, mp.chamadas);
  if (rota === "/falhas") {
    // POST {"PUT /preapproval": 500} liga; POST {} desliga todas. GET mostra as ligadas.
    if (req.method === "POST") mp.falhas = Object.fromEntries(Object.entries(b).filter(([k, v]) => /^(GET|POST|PUT) \/\S*$/.test(k) && Number(v) >= 400));
    return responderJson(res, 200, mp.falhas);
  }

  let m = /^\/pagamentos\/(\d+)\/(aprovar|recusar|estornar|chargeback|cancelar|mediacao)$/.exec(rota);
  if (m) {
    const p = mp.pagamentos.get(m[1]);
    if (!p) return responderJson(res, 404, { erro: "pagamento não existe" });
    const status = { aprovar: "approved", recusar: "rejected", estornar: "refunded", chargeback: "charged_back", cancelar: "cancelled", mediacao: "in_mediation" }[m[2]];
    return responderJson(res, 200, await mudarPagamento(p, status, b));
  }
  m = /^\/assinaturas\/([\w-]+)\/(autorizar|pausar|cancelar|cobrar)$/.exec(rota);
  if (m) {
    const a = mp.assinaturas.get(m[1]);
    if (!a) return responderJson(res, 404, { erro: "assinatura não existe" });
    if (m[2] === "cobrar") return responderJson(res, 200, await cobrarAssinatura(a, b));
    if (m[2] === "autorizar" && b.status === "rejected") {
      return responderJson(res, 200, { assinatura: a, aviso: null, recusado: true });
    }
    const status = { autorizar: "authorized", pausar: "paused", cancelar: "cancelled" }[m[2]];
    a.status = status;
    a.last_modified = agoraIso();
    if (status === "authorized" && !a.next_payment_date) a.next_payment_date = somaMeses(new Date(), Number(a.auto_recurring?.frequency ?? 1) || 1).toISOString();
    const aviso = b.avisar === false ? null : await avisarMp({ tipo: "subscription_preapproval", dataId: a.id, assinatura: b.assinatura ?? "certa" });
    // Ao autorizar, o MP cobra a primeira parcela na hora (desligue com {"cobrar": false}).
    const primeira = status === "authorized" && b.cobrar !== false ? await cobrarAssinatura(a, { status: "approved", avisarPagamento: false, primeira: true }) : null;
    return responderJson(res, 200, { assinatura: a, aviso, primeiraCobranca: primeira });
  }
  m = /^\/preferencias\/([\w-]+)\/pagar$/.exec(rota);
  if (m) {
    const pref = mp.preferencias.get(m[1]);
    if (!pref) return responderJson(res, 404, { erro: "preferência não existe" });
    const p = novoPagamento({
      payment_method_id: "master",
      payment_type_id: "credit_card",
      description: pref.items?.[0]?.title ?? "",
      transaction_amount: Number(b.transaction_amount) > 0 ? Number(b.transaction_amount) : Number(pref.items?.[0]?.unit_price ?? 0),
      external_reference: pref.external_reference ?? null,
      notification_url: pref.notification_url ?? null,
      payer: { id: pagadorId(pref.payer?.email), email: pref.payer?.email ?? null },
    });
    return responderJson(res, 200, await mudarPagamento(p, b.status === "rejected" ? "rejected" : "approved", b));
  }
  m = /^\/avisos\/(\d+)\/repetir$/.exec(rota);
  if (m) {
    const a = mp.avisos[Number(m[1]) - 1];
    if (!a) return responderJson(res, 404, { erro: "aviso não existe" });
    // Repete exatamente o mesmo aviso (mesmo x-request-id, ts e assinatura): o app tem de tratar sem dobrar nada.
    const r = await avisarMp({ tipo: a.tipo, dataId: a.dataId, url: a.url, assinatura: a.assinatura, corpo: a.corpo, requestId: a.requestId, ts: a.ts });
    return responderJson(res, 200, r);
  }
  if (rota === "/aviso" && req.method === "POST") {
    // Aviso avulso: {tipo, dataId, assinatura: "certa"|"errada"|"sem", url?}
    return responderJson(res, 200, await avisarMp({ tipo: b.tipo ?? "payment", dataId: b.dataId ?? b.data_id, assinatura: b.assinatura ?? "certa", url: b.url ?? AVISO_MP_PADRAO }));
  }
  return responderJson(res, 404, { erro: "rota de controle do MP desconhecida" });
}

// =====================================================================================================
// fal.ai (fila e chamada direta)
// =====================================================================================================

const fal = { modo: "normal", segundos: 2, trabalhos: new Map(), envios: [], contagem: {}, avisos: [] };

const baseDoApp = (endpoint) => endpoint.split("/").slice(0, 2).join("/");
const urlArquivo = (id, ext = "mp4") => `${URL_SERVICOS}/arquivos/${id}.${ext}`;

/** Resultado no formato de cada ferramenta do fal (o app lê video.url / video_url / audio.url / images[0].url). */
function resultadoDe(t) {
  const e = t.endpoint;
  if (e.includes("extract-frame")) return { images: [{ url: urlArquivo(t.id, "png"), content_type: "image/png", width: 180, height: 320 }] };
  if (e.includes("ffmpeg-api/compose")) return { video_url: urlArquivo(t.id), thumbnail_url: urlArquivo(t.id, "png") };
  if (e.includes("speech")) return { audio: { url: urlArquivo(t.id, "mp3"), content_type: "audio/mpeg" }, duration_ms: 5000 };
  if (e.includes("stable-audio") || e.includes("text-to-audio")) return { audio_file: { url: urlArquivo(t.id, "wav") }, audio: { url: urlArquivo(t.id, "wav") } };
  if (e.includes("auto-subtitle")) return { video: { url: urlArquivo(t.id), content_type: "video/mp4" }, transcription: "texto simulado", subtitle_count: 3 };
  return { video: { url: urlArquivo(t.id), content_type: "video/mp4", file_name: `${t.id}.mp4`, file_size: fs.statSync(VIDEO_5S).size }, seed: 42 };
}

function statusDe(t) {
  if (t.status === "COMPLETED") return { status: "COMPLETED", request_id: t.id, response_url: t.response_url, logs: [], ...(t.erro ? { error: t.erro, error_type: t.erroTipo } : {}) };
  if (t.status === "IN_PROGRESS") return { status: "IN_PROGRESS", request_id: t.id, response_url: t.response_url, logs: [{ message: "gerando (simulação)", timestamp: agoraIso() }] };
  return { status: "IN_QUEUE", request_id: t.id, response_url: t.response_url, queue_position: 0 };
}

/** Termina um trabalho (ok ou erro) e chama o aviso (fal_webhook) que o app mandou no envio. */
async function concluirTrabalho(t, { erro = null } = {}) {
  if (t.status === "COMPLETED") return t;
  clearTimeout(t.timer);
  t.status = "COMPLETED";
  t.concluido = agoraIso();
  if (erro) {
    t.erro = erro;
    t.erroTipo = "simulacao_falhou";
  }
  if (t.webhook) {
    const corpo = t.erro
      ? { request_id: t.id, gateway_request_id: t.id, status: "ERROR", error: t.erro, payload: { detail: [{ msg: t.erro, type: t.erroTipo }] } }
      : { request_id: t.id, gateway_request_id: t.id, status: "OK", payload: resultadoDe(t) };
    const reg = { quando: agoraIso(), request_id: t.id, url: t.webhook, status: null, erro: null };
    fal.avisos.push(reg);
    try {
      const r = await fetch(t.webhook, { method: "POST", headers: { "Content-Type": "application/json", "X-Fal-Webhook-Request-Id": t.id }, body: JSON.stringify(corpo), signal: AbortSignal.timeout(60_000) });
      reg.status = r.status;
    } catch (err) {
      reg.erro = String(err?.cause?.message ?? err?.message ?? err);
    }
    registrar(SERVICO, `fal: aviso de ${t.id} → ${reg.status ?? reg.erro}`);
  }
  return t;
}

function agendar(t) {
  if (fal.modo === "manual") {
    t.status = "IN_PROGRESS";
    return;
  }
  const seg = fal.modo === "lento" ? Math.max(fal.segundos, 60) : fal.segundos;
  setTimeout(() => {
    if (t.status === "IN_QUEUE") t.status = "IN_PROGRESS";
  }, Math.min(500, seg * 250));
  t.timer = setTimeout(() => concluirTrabalho(t, { erro: fal.modo === "falhar" ? "Falha simulada do fal" : null }).catch(() => undefined), seg * 1000);
}

async function tratarFal(req, res, rota, url, direto) {
  if (portador(req) !== SEGREDOS.fal) {
    req.resume();
    return responderJson(res, 401, { detail: "Invalid Key Authorization header format. Expected '<key_id>:<key_secret>'." });
  }
  if (direto) {
    // fal.run: resposta na hora (ex.: transcrição da legenda do editor).
    const endpoint = rota.replace(/^\//, "");
    const entrada = await lerJson(req);
    fal.contagem[endpoint] = (fal.contagem[endpoint] ?? 0) + 1;
    const t = { id: randomUUID(), endpoint, entrada, direto: true, criado: agoraIso() };
    fal.envios.push(t);
    if (fal.modo === "falhar") return responderJson(res, 500, { detail: "Falha simulada do fal" });
    if (endpoint.includes("whisper") || endpoint.includes("wizper") || endpoint.includes("speech-to-text"))
      return responderJson(res, 200, { text: "texto simulado da legenda", chunks: [{ timestamp: [0, 1.5], text: "texto simulado" }, { timestamp: [1.5, 3], text: "da legenda" }] });
    return responderJson(res, 200, resultadoDe(t));
  }

  // GET .../requests/<id>/status  |  GET .../requests/<id>  |  PUT .../requests/<id>/cancel
  const m = /^\/(.+?)\/requests\/([\w-]+)(\/status|\/cancel)?$/.exec(rota);
  if (m) {
    const t = fal.trabalhos.get(m[2]);
    if (!t) return responderJson(res, 404, { detail: "Request not found" });
    if (m[3] === "/status") return responderJson(res, t.status === "COMPLETED" ? 200 : 202, statusDe(t));
    if (m[3] === "/cancel") {
      await concluirTrabalho(t, { erro: "cancelled" });
      return responderJson(res, 202, { status: "CANCELLATION_REQUESTED" });
    }
    if (t.status !== "COMPLETED") return responderJson(res, 400, { detail: "Request is still in progress" });
    if (t.erro) return responderJson(res, 422, { detail: [{ loc: ["body"], msg: t.erro, type: t.erroTipo }] });
    return responderJson(res, 200, resultadoDe(t));
  }

  if (req.method !== "POST") return responderJson(res, 405, { detail: "Method Not Allowed" });
  const endpoint = rota.replace(/^\//, "");
  const entrada = await lerJson(req);
  const id = randomUUID();
  const base = `${URL_SERVICOS}/fal/queue/${baseDoApp(endpoint)}/requests/${id}`;
  const t = {
    id,
    endpoint,
    entrada,
    webhook: url.searchParams.get("fal_webhook"),
    status: "IN_QUEUE",
    criado: agoraIso(),
    status_url: `${base}/status`,
    response_url: base,
    cancel_url: `${base}/cancel`,
  };
  fal.trabalhos.set(id, t);
  fal.envios.push(t);
  fal.contagem[endpoint] = (fal.contagem[endpoint] ?? 0) + 1;
  agendar(t);
  registrar(SERVICO, `fal: envio ${endpoint} (${id})${t.webhook ? " com aviso" : ""}`);
  return responderJson(res, 200, { request_id: id, response_url: t.response_url, status_url: t.status_url, cancel_url: t.cancel_url, queue_position: 0 });
}

const publicoTrabalho = ({ timer, ...t }) => t;

async function controleFal(req, res, rota) {
  const b = req.method === "POST" ? await lerJson(req) : {};
  if (rota === "/envios" && req.method === "GET") return responderJson(res, 200, fal.envios.map(publicoTrabalho));
  if (rota === "/contagem" && req.method === "GET") return responderJson(res, 200, fal.contagem);
  if (rota === "/avisos" && req.method === "GET") return responderJson(res, 200, fal.avisos);
  if (rota === "/modo" && req.method === "POST") {
    if (["normal", "lento", "falhar", "manual"].includes(b.modo)) fal.modo = b.modo;
    if (Number(b.segundos) > 0) fal.segundos = Number(b.segundos);
    return responderJson(res, 200, { modo: fal.modo, segundos: fal.segundos });
  }
  if (rota === "/terminar" || rota === "/falhar") {
    const alvos = b.request_id ? [fal.trabalhos.get(b.request_id)].filter(Boolean) : [...fal.trabalhos.values()].filter((t) => t.status !== "COMPLETED");
    const feitos = [];
    for (const t of alvos) feitos.push(publicoTrabalho(await concluirTrabalho(t, { erro: rota === "/falhar" ? (b.erro ?? "Falha simulada do fal") : null })));
    return responderJson(res, 200, { concluidos: feitos.length, trabalhos: feitos });
  }
  return responderJson(res, 404, { erro: "rota de controle do fal desconhecida" });
}

// =====================================================================================================
// WhatsApp (Graph API) e Resend
// =====================================================================================================

const wa = { enviadas: [], recebidas: [] };
const resend = { emails: [] };

// Foto de 1×1 pixel (JPEG) que a imitação devolve quando a Aura baixa uma mídia recebida.
const JPEG_1PX = Buffer.from("/9j/4AAQSkZJRgABAQEASABIAAD/2wBDAAMCAgICAgMCAgIDAwMDBAYEBAQEBAgGBgUGCQgKCgkICQkKDA8MCgsOCwkJDRENDg8QEBEQCgwSExIQEw8QEBD/yQALCAABAAEBAREA/8wABgAQEAX/2gAIAQEAAD8A0s8g/9k=", "base64");

async function tratarWhatsapp(req, res, rota) {
  // Mídia recebida: GET /v21.0/{id} → link temporário; GET /arquivo/{id} → os bytes (só com o token certo, como na Meta).
  const midia = /^\/v21\.0\/([\w.-]+)$/.exec(rota);
  const arquivo = /^\/arquivo\/([\w.-]+)$/.exec(rota);
  if ((midia || arquivo) && req.method === "GET") {
    if (portador(req) !== SEGREDOS.whatsappToken) return responderJson(res, 401, { error: { message: "Invalid OAuth access token", type: "OAuthException", code: 190 } });
    if (midia) return responderJson(res, 200, { url: `${URL_SERVICOS}/whatsapp/arquivo/${midia[1]}`, mime_type: "image/jpeg", file_size: JPEG_1PX.length, id: midia[1], messaging_product: "whatsapp" });
    res.writeHead(200, { "Content-Type": "image/jpeg", "Content-Length": JPEG_1PX.length });
    return res.end(JPEG_1PX);
  }
  // Subida de arquivo (o .ics da agenda): POST /v21.0/{phone}/media → id.
  const subida = /^\/v21\.0\/([\w]+)\/media$/.exec(rota);
  if (subida && req.method === "POST") {
    req.resume();
    if (portador(req) !== SEGREDOS.whatsappToken) return responderJson(res, 401, { error: { message: "Invalid OAuth access token", type: "OAuthException", code: 190 } });
    return responderJson(res, 200, { id: `midia.${randomBytes(6).toString("hex")}` });
  }
  const m = /^\/v21\.0\/([\w]+)\/messages$/.exec(rota);
  if (!m || req.method !== "POST") return responderJson(res, 404, { error: { message: "Unknown path components", type: "OAuthException", code: 2500 } });
  if (portador(req) !== SEGREDOS.whatsappToken) {
    req.resume();
    return responderJson(res, 401, { error: { message: "Invalid OAuth access token - Cannot parse access token", type: "OAuthException", code: 190 } });
  }
  if (m[1] !== SEGREDOS.whatsappPhoneId) {
    req.resume();
    return responderJson(res, 400, { error: { message: `Unsupported post request. Object with ID '${m[1]}' does not exist`, type: "GraphMethodException", code: 100 } });
  }
  const b = await lerJson(req);
  const id = `wamid.${randomBytes(12).toString("hex")}`;
  wa.enviadas.push({ quando: agoraIso(), id, para: b.to, tipo: b.type, texto: b.text?.body ?? null, corpo: b });
  registrar(SERVICO, `WhatsApp → ${b.to}: ${String(b.text?.body ?? "").slice(0, 60)}`);
  return responderJson(res, 200, { messaging_product: "whatsapp", contacts: [{ input: b.to, wa_id: b.to }], messages: [{ id }] });
}

/** Mensagem "recebida" na Aura: manda ao app o aviso da Meta, com X-Hub-Signature-256 certo, errado ou sem. */
async function receberWhatsapp(b) {
  const de = String(b.de ?? "5521988887777").replace(/\D/g, "");
  const mensagem = b.tipo === "imagem"
    ? { from: de, id: `wamid.${randomBytes(10).toString("hex")}`, timestamp: String(Math.floor(Date.now() / 1000)), type: "image", image: { id: "123", mime_type: "image/jpeg", ...(b.legenda ? { caption: String(b.legenda) } : {}) } }
    : { from: de, id: `wamid.${randomBytes(10).toString("hex")}`, timestamp: String(Math.floor(Date.now() / 1000)), text: { body: String(b.texto ?? "Oi") }, type: "text" };
  const corpo = JSON.stringify({
    object: "whatsapp_business_account",
    entry: [
      {
        id: "102030405060708",
        changes: [
          {
            value: {
              messaging_product: "whatsapp",
              metadata: { display_phone_number: SEGREDOS.whatsappNumero, phone_number_id: SEGREDOS.whatsappPhoneId },
              contacts: [{ profile: { name: b.nome ?? "Pessoa Simulada" }, wa_id: de }],
              messages: [mensagem],
            },
            field: "messages",
          },
        ],
      },
    ],
  });
  const cab = { "Content-Type": "application/json" };
  const assinatura = b.assinatura ?? "certa";
  if (assinatura !== "sem") cab["X-Hub-Signature-256"] = "sha256=" + createHmac("sha256", assinatura === "errada" ? "segredo-errado" : SEGREDOS.whatsappAppSecret).update(corpo).digest("hex");
  const reg = { quando: agoraIso(), de, texto: mensagem.text?.body ?? null, assinatura, status: null, erro: null };
  wa.recebidas.push(reg);
  try {
    const r = await fetch(`${URL_DO_APP}/api/whatsapp`, { method: "POST", headers: cab, body: corpo, signal: AbortSignal.timeout(30_000) });
    reg.status = r.status;
  } catch (err) {
    reg.erro = String(err?.cause?.message ?? err?.message ?? err);
  }
  return reg;
}

async function controleWhatsapp(req, res, rota) {
  if (rota === "/mensagens" && req.method === "GET") return responderJson(res, 200, wa.enviadas);
  if (rota === "/recebidas" && req.method === "GET") return responderJson(res, 200, wa.recebidas);
  if (rota === "/mensagens" && req.method === "DELETE") {
    wa.enviadas.length = 0;
    return responderJson(res, 200, { ok: true });
  }
  if (rota === "/receber" && req.method === "POST") return responderJson(res, 200, await receberWhatsapp(await lerJson(req)));
  if (rota === "/verificar" && req.method === "POST") {
    const b = await lerJson(req);
    const u = new URL(`${URL_DO_APP}/api/whatsapp`);
    u.searchParams.set("hub.mode", "subscribe");
    u.searchParams.set("hub.verify_token", b.token ?? SEGREDOS.whatsappVerify);
    u.searchParams.set("hub.challenge", b.desafio ?? "123456");
    const r = await fetch(u);
    return responderJson(res, 200, { status: r.status, corpo: await r.text() });
  }
  return responderJson(res, 404, { erro: "rota de controle do WhatsApp desconhecida" });
}

async function tratarResend(req, res, rota) {
  if (rota !== "/emails" || req.method !== "POST") return responderJson(res, 404, { statusCode: 404, message: "Not found", name: "not_found" });
  if (portador(req) !== SEGREDOS.resend) {
    req.resume();
    return responderJson(res, 401, { statusCode: 401, message: "API key is invalid", name: "validation_error" });
  }
  const b = await lerJson(req);
  const id = randomUUID();
  resend.emails.push({ quando: agoraIso(), id, de: b.from, para: b.to, assunto: b.subject, texto: b.text, html: b.html });
  registrar(SERVICO, `Resend → ${[].concat(b.to).join(", ")}: ${b.subject}`);
  return responderJson(res, 200, { id });
}

// =====================================================================================================
// Servidor
// =====================================================================================================

function servirArquivo(req, res, nome) {
  // Todo arquivo de saída é o mesmo MP4 de 5 s (imagens e áudios também: a simulação não confere o conteúdo).
  const tam = fs.statSync(VIDEO_5S).size;
  const tipo = nome.endsWith(".png") ? "image/png" : nome.endsWith(".mp3") ? "audio/mpeg" : nome.endsWith(".wav") ? "audio/wav" : "video/mp4";
  const faixa = /^bytes=(\d+)-(\d*)$/.exec(String(req.headers.range ?? ""));
  const cab = { "Content-Type": tipo, "Accept-Ranges": "bytes", "Access-Control-Allow-Origin": "*" };
  if (faixa) {
    const ini = Number(faixa[1]);
    const fim = faixa[2] ? Math.min(Number(faixa[2]), tam - 1) : tam - 1;
    res.writeHead(206, { ...cab, "Content-Range": `bytes ${ini}-${fim}/${tam}`, "Content-Length": fim - ini + 1 });
    return fs.createReadStream(VIDEO_5S, { start: ini, end: fim }).pipe(res);
  }
  res.writeHead(200, { ...cab, "Content-Length": tam });
  if (req.method === "HEAD") return res.end();
  fs.createReadStream(VIDEO_5S).pipe(res);
}

async function controle(req, res, rota) {
  if (rota === "/saude") return responderJson(res, 200, { ok: true, servico: "servicos-falsos", app: URL_DO_APP });
  if (rota === "/openrouter/modo" && req.method === "POST") {
    const b = await lerJson(req);
    if (["normal", "lento", "erro5xx", "erro_no_meio"].includes(b.modo)) or.modo = b.modo;
    if (["aprovar", "reprovar", "invalida", "erro"].includes(b.moderacao)) or.moderacao = b.moderacao;
    if (["normal", "perguntas", "invalida"].includes(b.interprete)) or.interprete = b.interprete;
    if (["aprovar", "ajustar"].includes(b.revisor)) or.revisor = b.revisor;
    if (Number(b.atrasoMs) >= 0 && b.atrasoMs !== undefined) or.atrasoMs = Number(b.atrasoMs);
    if (Number(b.pedacos) > 0) or.pedacos = Number(b.pedacos);
    if (Array.isArray(b.modelosIndisponiveis)) or.modelosIndisponiveis = b.modelosIndisponiveis.map(String);
    or.restantes = Number(b.vezes) > 0 ? Number(b.vezes) : null;
    const { chamadas, ...estado } = or;
    return responderJson(res, 200, estado);
  }
  if (rota === "/openrouter/modo" && req.method === "GET") {
    const { chamadas, ...estado } = or;
    return responderJson(res, 200, estado);
  }
  if (rota === "/openrouter/chamadas" && req.method === "GET") return responderJson(res, 200, or.chamadas);
  if (rota === "/openrouter/chamadas" && req.method === "DELETE") {
    or.chamadas.length = 0;
    return responderJson(res, 200, { ok: true });
  }
  if (rota.startsWith("/mp/")) return controleMp(req, res, rota.slice(3));
  if (rota.startsWith("/fal/")) return controleFal(req, res, rota.slice(4));
  if (rota.startsWith("/whatsapp/")) return controleWhatsapp(req, res, rota.slice(9));
  if (rota === "/resend/emails" && req.method === "GET") return responderJson(res, 200, resend.emails);
  if (rota === "/brevo/contatos" && req.method === "GET") return responderJson(res, 200, brevoSim.contatos);
  if (rota === "/mcpfalso/notas" && req.method === "GET") return responderJson(res, 200, mcpSim.notas);
  if (rota === "/zerar" && req.method === "POST") {
    Object.assign(or, PADRAO_OR, { restantes: null, chamadas: [] });
    for (const k of ["pagamentos", "assinaturas", "cobrancas", "preferencias", "idempotencia"]) mp[k].clear();
    mp.avisos.length = 0;
    mp.chamadas.length = 0;
    mp.falhas = { ...PADRAO_FALHAS_MP };
    for (const t of fal.trabalhos.values()) clearTimeout(t.timer);
    fal.trabalhos.clear();
    fal.envios.length = 0;
    fal.avisos.length = 0;
    fal.contagem = {};
    fal.modo = "normal";
    fal.segundos = 2;
    wa.enviadas.length = 0;
    wa.recebidas.length = 0;
    resend.emails.length = 0;
    return responderJson(res, 200, { ok: true });
  }
  return responderJson(res, 404, { erro: "rota de controle desconhecida" });
}

const servidor = http.createServer(async (req, res) => {
  const url = new URL(req.url ?? "/", URL_SERVICOS);
  const p = url.pathname;
  res.setHeader("Access-Control-Allow-Origin", req.headers.origin || "*");
  res.setHeader("Access-Control-Allow-Headers", req.headers["access-control-request-headers"] || "content-type, authorization");
  res.setHeader("Access-Control-Allow-Methods", "GET, POST, PUT, DELETE, OPTIONS");
  if (req.method === "OPTIONS") {
    res.writeHead(204);
    return res.end();
  }
  try {
    if (p.startsWith("/_controle")) return await controle(req, res, p.slice("/_controle".length));
    if (p.startsWith("/openrouter")) return await tratarOpenRouter(req, res, p.slice("/openrouter".length));
    if (p.startsWith("/mercadopago")) return await tratarMercadoPago(req, res, p.slice("/mercadopago".length));
    if (p.startsWith("/fal/queue")) return await tratarFal(req, res, p.slice("/fal/queue".length), url, false);
    if (p.startsWith("/fal/run")) return await tratarFal(req, res, p.slice("/fal/run".length), url, true);
    if (p.startsWith("/whatsapp")) return await tratarWhatsapp(req, res, p.slice("/whatsapp".length));
    if (p.startsWith("/resend")) return await tratarResend(req, res, p.slice("/resend".length));
    if (p.startsWith("/brevo/v3")) return await tratarBrevo(req, res, p.slice("/brevo/v3".length));
    if (p === "/.well-known/oauth-protected-resource/mcpfalso/mcp") return responderJson(res, 200, { resource: `${URL_SERVICOS}/mcpfalso/mcp`, authorization_servers: [`${URL_SERVICOS}/mcpfalso`] });
    if (p === "/.well-known/oauth-authorization-server/mcpfalso")
      return responderJson(res, 200, { issuer: `${URL_SERVICOS}/mcpfalso`, authorization_endpoint: `${URL_SERVICOS}/mcpfalso/authorize`, token_endpoint: `${URL_SERVICOS}/mcpfalso/token`, registration_endpoint: `${URL_SERVICOS}/mcpfalso/register`, code_challenge_methods_supported: ["S256"] });
    if (p.startsWith("/mcpfalso")) return await tratarMcpFalso(req, res, p.slice("/mcpfalso".length), url);
    const arq = /^\/arquivos\/([\w-]+\.(mp4|png|mp3|wav))$/.exec(p);
    if (arq && (req.method === "GET" || req.method === "HEAD")) return servirArquivo(req, res, arq[1]);
    req.resume();
    return responderJson(res, 404, { erro: "rota não imitada pela simulação" });
  } catch (err) {
    registrar(SERVICO, "erro", req.method, p, err?.stack ?? err);
    if (!res.headersSent) responderJson(res, 500, { erro: String(err?.message ?? err) });
    else res.destroy();
  }
});

servidor.listen(PORTAS.servicos, HOST, () => registrar(SERVICO, `serviços falsos em ${URL_SERVICOS} (avisos vão para ${URL_DO_APP})`));
const fechar = () => {
  servidor.close();
  process.exit(0);
};
process.on("SIGINT", fechar);
process.on("SIGTERM", fechar);
