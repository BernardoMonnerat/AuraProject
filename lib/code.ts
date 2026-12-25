/**
 * Aura Code: peças comuns ao navegador e ao servidor.
 *
 * Um projeto é um conjunto de arquivos de texto (HTML, CSS, JS, JSON, SVG, MD). A IA responde num formato com
 * marcações, mais seguro que JSON para código grande:
 *
 *   <mensagem>o que fiz, em linguagem simples</mensagem>
 *   <passo>Criando a página inicial</passo>
 *   <arquivo caminho="index.html">...conteúdo inteiro...</arquivo>
 *   <editar caminho="css/estilo.css"><trocar><de>trecho atual</de><para>trecho novo</para></trocar></editar>
 *   <apagar caminho="velho.css"/>
 *   <plano>...</plano> (modo Planejar) e <sugestao>próximo passo</sugestao>
 *
 * O "servidor" dos sistemas é o Aura Dados: coleções de registros por projeto, usadas pelo site com window.Aura
 * (o ajudante injetado nas páginas; ver ajudanteAura).
 */

export type Arquivos = Record<string, string>;

export type MensagemCode = {
  papel: "voce" | "aura";
  texto: string;
  /** Arquivos criados ou mudados nesta resposta (só da Aura). */
  mudou?: string[];
  apagou?: string[];
  /** Arquivos como estavam ANTES desta resposta, para "voltar a esta versão" (só no navegador). */
  antes?: Arquivos;
  quando: string;
  erro?: boolean;
  /** Modo Planejar: o plano que espera a aprovação da pessoa. */
  plano?: string;
  /** Próximos passos sugeridos (viram botões). */
  sugestoes?: string[];
  /** Pedido para tentar de novo (quando um trecho não foi encontrado). Só no navegador. */
  tentar?: string;
};

export type ProjetoCode = {
  id: string;
  nome: string;
  arquivos: Arquivos;
  conversa: MensagemCode[];
  chave: string;
  slug: string | null;
  publicadoEm: string | null;
  atualizado: string;
  /** A área do dono (coleções privadas) já tem senha? */
  temSenha?: boolean;
};

export const LIMITES_CODE = {
  arquivos: 60,
  bytesArquivo: 300_000,
  bytesProjeto: 3_000_000,
  /** Fotos da pessoa guardadas no projeto (em base64). */
  imagens: 20,
  /** Vídeos, áudios e documentos por projeto; tamanho de cada um; total guardado por projeto. */
  midias: 30,
  bytesMidia: 50 * 1024 * 1024,
  cotaMidia: 500 * 1024 * 1024,
  /** Sem banco, a mídia fica dentro do projeto: até ~1,5 MB cada (em base64). */
  bytesMidiaLocal: 2_100_000,
  /** Versões guardadas no histórico (as favoritas não contam). */
  versoes: 30,
  pedido: 4_000,
  /** Mensagens guardadas no banco (as mais novas). */
  conversaGuardada: 40,
  /** Mensagens que vão para a IA junto com os arquivos. */
  conversaParaIa: 8,
  projetosGratis: 3,
  projetosPagos: 50,
  // Aura Dados (o "servidor" dos sistemas)
  colecoes: 20,
  registrosPorColecao: 2_000,
  bytesRegistro: 8_000,
} as const;

/** Caminhos aceitos: letras, números, - _ . e pastas; sem "..", sem começar com "/". */
export const CAMINHO_OK = /^(?!.*\.\.)(?!\/)[a-zA-Z0-9_\-./]{1,120}\.(html|css|js|json|svg|md|txt|webp|png|jpg|mp4|webm|mov|mp3|m4a|wav|ogg|pdf|docx|xlsx|pptx|csv|gif)$/;

/**
 * Vídeos, áudios e documentos da pessoa (pasta midia/). Com banco, o arquivo fica no armazenamento privado "code" e o
 * projeto guarda só a referência "aura-midia:code/<projeto>/<id>.<ext>|<bytes>"; o site recebe um link assinado.
 * Sem banco (vitrine), arquivos pequenos ficam dentro do projeto como "data:<tipo>;base64,...".
 */
export const MIDIA: Record<string, string> = {
  mp4: "video/mp4", webm: "video/webm", mov: "video/quicktime",
  mp3: "audio/mpeg", m4a: "audio/mp4", wav: "audio/wav", ogg: "audio/ogg",
  pdf: "application/pdf", csv: "text/csv", gif: "image/gif",
  docx: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  xlsx: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  pptx: "application/vnd.openxmlformats-officedocument.presentationml.presentation",
};
export const ehMidia = (c: string) => c.startsWith("midia/") && extensao(c) in MIDIA;
export const tipoDaMidia = (c: string): "video" | "audio" | "documento" | "imagem" => {
  const m = MIDIA[extensao(c)] ?? "";
  return m.startsWith("video/") ? "video" : m.startsWith("audio/") ? "audio" : m.startsWith("image/") ? "imagem" : "documento";
};
const REF_MIDIA = /^aura-midia:(code\/[0-9a-f-]{36}\/[0-9a-f-]{36}\.[a-z0-9]{2,4})\|(\d{1,9})$/;
const LOCAL_MIDIA = /^data:([\w.+/-]{3,90});base64,([A-Za-z0-9+/]+=*)$/;
export const refMidia = (caminho: string, bytes: number) => `aura-midia:${caminho}|${bytes}`;
/** Lê o valor guardado de um arquivo de mídia. */
export function lerMidia(v: string): { onde: "armazenamento"; caminho: string; bytes: number } | { onde: "local"; tipo: string; base64: string; bytes: number } | null {
  const r = REF_MIDIA.exec(v);
  if (r) return { onde: "armazenamento", caminho: r[1], bytes: Number(r[2]) };
  const l = v.length <= LIMITES_CODE.bytesMidiaLocal ? LOCAL_MIDIA.exec(v) : null;
  return l ? { onde: "local", tipo: l[1], base64: l[2], bytes: Math.floor((l[2].length * 3) / 4) } : null;
}

/** Fotos: no projeto ficam em base64 (sem o "data:"); o servidor devolve a imagem de verdade. */
export const ehImagem = (c: string) => /\.(webp|png|jpg)$/.test(c);
/** Regras que a pessoa definiu para o projeto: a IA segue sempre, e o arquivo não vai ao ar. */
export const ARQUIVO_REGRAS = "aura-regras.md";

export const TIPOS: Record<string, string> = {
  html: "text/html; charset=utf-8",
  css: "text/css; charset=utf-8",
  js: "text/javascript; charset=utf-8",
  json: "application/json; charset=utf-8",
  svg: "image/svg+xml",
  md: "text/markdown; charset=utf-8",
  txt: "text/plain; charset=utf-8",
  webp: "image/webp",
  png: "image/png",
  jpg: "image/jpeg",
  ...MIDIA,
};
export const extensao = (c: string) => c.slice(c.lastIndexOf(".") + 1).toLowerCase();

/** Só o texto do projeto (o que a IA lê; fotos ficam de fora). */
export const tamanhoTexto = (a: Arquivos) => Object.entries(a).reduce((n, [k, v]) => n + (ehImagem(k) ? 0 : ehMidia(k) ? (v.startsWith("aura-midia:") ? 0 : v.length) : k.length + v.length), 0);

export function tamanhoProjeto(a: Arquivos) {
  let n = 0;
  for (const [k, v] of Object.entries(a)) n += k.length + v.length;
  return n;
}

/** Confere e limpa os arquivos vindos de fora (navegador ou IA). Devolve null se algo estiver fora dos limites. */
export function arquivosValidos(x: unknown): Arquivos | null {
  if (!x || typeof x !== "object" || Array.isArray(x)) return null;
  const out: Arquivos = {};
  const entradas = Object.entries(x as Record<string, unknown>);
  if (entradas.length > LIMITES_CODE.arquivos) return null;
  let fotos = 0;
  let midias = 0;
  for (const [k, v] of entradas) {
    if (!CAMINHO_OK.test(k) || typeof v !== "string") return null;
    if (ehMidia(k)) {
      if (!lerMidia(v) || ++midias > LIMITES_CODE.midias) return null;
      out[k] = v;
      continue;
    }
    if (k.startsWith("midia/") || v.length > LIMITES_CODE.bytesArquivo) return null;
    if (ehImagem(k) && (!/^[A-Za-z0-9+/]+=*$/.test(v) || ++fotos > LIMITES_CODE.imagens)) return null;
    out[k] = v;
  }
  return tamanhoProjeto(out) <= LIMITES_CODE.bytesProjeto ? out : null;
}

export type Troca = { de: string; para: string };
export type RespostaIa = {
  mensagem: string; passos: string[]; arquivos: Arquivos; edicoes: Record<string, Troca[]>; apagar: string[]; escrevendo: string | null;
  plano: string; sugestoes: string[];
};

/**
 * Lê a resposta da IA, inteira ou ainda chegando (durante o streaming mostra o arquivo que está sendo escrito).
 * Arquivo sem a marcação de fim é ignorado (resposta cortada não estraga o projeto).
 */
export function lerResposta(texto: string): RespostaIa {
  const mensagem = (texto.match(/<mensagem>([\s\S]*?)(<\/mensagem>|$)/)?.[1] ?? "").trim();
  const passos = [...texto.matchAll(/<passo>([\s\S]*?)<\/passo>/g)].map((m) => m[1].trim()).filter(Boolean).slice(0, 12);
  const arquivos: Arquivos = {};
  for (const m of texto.matchAll(/<arquivo caminho="([^"]+)">\n?([\s\S]*?)<\/arquivo>/g)) {
    const caminho = m[1].trim().replace(/^\.?\//, "");
    if (CAMINHO_OK.test(caminho) && !ehImagem(caminho) && !caminho.startsWith("midia/")) arquivos[caminho] = limparCerca(m[2]);
  }
  const edicoes: Record<string, Troca[]> = {};
  for (const m of texto.matchAll(/<editar caminho="([^"]+)">([\s\S]*?)<\/editar>/g)) {
    const caminho = m[1].trim().replace(/^\.?\//, "");
    if (!CAMINHO_OK.test(caminho) || ehImagem(caminho) || caminho.startsWith("midia/")) continue;
    const trocas = [...m[2].matchAll(/<trocar>\s*<de>([\s\S]*?)<\/de>\s*<para>([\s\S]*?)<\/para>\s*<\/trocar>/g)].map((t) => ({ de: t[1], para: t[2] }));
    if (trocas.length) edicoes[caminho] = [...(edicoes[caminho] ?? []), ...trocas];
  }
  const apagar = [...texto.matchAll(/<apagar caminho="([^"]+)"\s*\/?>/g)].map((m) => m[1].trim()).filter((c) => CAMINHO_OK.test(c) && !ehImagem(c) && !ehMidia(c));
  // Arquivo aberto e ainda sem fim: é o que está sendo escrito agora.
  const aberturas = [...texto.matchAll(/<(arquivo|editar) caminho="([^"]+)">/g)];
  const ultimo = aberturas[aberturas.length - 1];
  const escrevendo = ultimo && !texto.slice(ultimo.index ?? 0).includes(`</${ultimo[1]}>`) ? ultimo[2] : null;
  const plano = (texto.match(/<plano>([\s\S]*?)(<\/plano>|$)/)?.[1] ?? "").trim();
  const sugestoes = [...texto.matchAll(/<sugestao>([\s\S]*?)<\/sugestao>/g)].map((m) => m[1].trim().slice(0, 160)).filter(Boolean).slice(0, 3);
  return { mensagem, passos, arquivos, edicoes, apagar, escrevendo, plano, sugestoes };
}

/** Algumas IAs cercam o conteúdo com ```html ... ```: tira a cerca. */
function limparCerca(c: string) {
  const t = c.replace(/\s+$/, "");
  const m = t.match(/^\s*```[a-z]*\n([\s\S]*?)\n```$/);
  return (m ? m[1] : t) + "\n";
}

/** Troca um trecho que aparece uma única vez. Aceita diferença só de espaços. Devolve null se não achar ou for ambíguo. */
export function trocarTrecho(conteudo: string, { de, para }: Troca): string | null {
  const unico = (alvo: string) => {
    const i = conteudo.indexOf(alvo);
    return i >= 0 && conteudo.indexOf(alvo, i + 1) < 0 ? i : -1;
  };
  for (const [d, p] of [[de, para], [de.replace(/^\n|\n\s*$/g, ""), para.replace(/^\n|\n\s*$/g, "")]]) {
    if (!d.trim()) continue;
    const i = unico(d);
    if (i >= 0) return conteudo.slice(0, i) + p + conteudo.slice(i + d.length);
  }
  const palavras = de.trim().split(/\s+/).filter(Boolean);
  if (!palavras.length || de.length > 8_000) return null;
  const flex = new RegExp(palavras.map((x) => x.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).join("\\s+"), "g");
  const achados = [...conteudo.matchAll(flex)];
  if (achados.length !== 1) return null;
  const i = achados[0].index ?? 0;
  return conteudo.slice(0, i) + para.trim() + conteudo.slice(i + achados[0][0].length);
}

/** Aplica a resposta da IA sobre os arquivos atuais. `falhas` = arquivos em que algum trecho não foi encontrado. */
export function aplicar(atuais: Arquivos, r: Pick<RespostaIa, "arquivos" | "edicoes" | "apagar">): { arquivos: Arquivos; mudou: string[]; falhas: string[] } {
  const novo = { ...atuais, ...r.arquivos };
  const mudou = new Set(Object.keys(r.arquivos));
  const falhas: string[] = [];
  for (const [c, trocas] of Object.entries(r.edicoes)) {
    let texto: string | null = novo[c] ?? null;
    for (const t of trocas) texto = texto === null ? null : trocarTrecho(texto, t);
    // Ou todas as trocas do arquivo entram, ou nenhuma: meia mudança deixa o site quebrado.
    if (texto === null) falhas.push(c);
    else {
      novo[c] = texto;
      mudou.add(c);
    }
  }
  for (const c of r.apagar) if (c !== ARQUIVO_REGRAS) delete novo[c];
  return { arquivos: novo, mudou: [...mudou], falhas };
}

/** Árvore de pastas para o explorador: pastas primeiro, em ordem alfabética, index.html no topo. */
export type No = { nome: string; caminho: string; filhos?: No[] };
export function arvore(arquivos: Arquivos): No[] {
  const raiz: No = { nome: "", caminho: "", filhos: [] };
  for (const c of Object.keys(arquivos)) {
    const partes = c.split("/");
    let atual = raiz;
    partes.forEach((p, i) => {
      const caminho = partes.slice(0, i + 1).join("/");
      if (i === partes.length - 1) atual.filhos!.push({ nome: p, caminho });
      else {
        let pasta = atual.filhos!.find((f) => f.filhos && f.nome === p);
        if (!pasta) atual.filhos!.push((pasta = { nome: p, caminho, filhos: [] }));
        atual = pasta;
      }
    });
  }
  const ordenar = (n: No[]): No[] =>
    n
      .map((x) => (x.filhos ? { ...x, filhos: ordenar(x.filhos) } : x))
      .sort((a, b) => (a.filhos ? 0 : 1) - (b.filhos ? 0 : 1) || (a.nome === "index.html" ? -1 : b.nome === "index.html" ? 1 : a.nome.localeCompare(b.nome)));
  return ordenar(raiz.filhos!);
}

/** Página inicial do projeto: index.html, ou a primeira página que existir. */
export function paginaInicial(a: Arquivos): string | null {
  if (a["index.html"]) return "index.html";
  return Object.keys(a).filter((c) => c.endsWith(".html")).sort()[0] ?? null;
}

/**
 * Ajudante injetado em toda página servida (prévia e site publicado): window.Aura.dados("colecao") com
 * listar / adicionar / atualizar / apagar, e Aura.entrar(senha) para a área do dono (coleções "privado-..."). `base` = endereço completo da API de dados deste projeto.
 */
export function ajudanteAura(base: string) {
  return `<script>(function(){var B=${JSON.stringify(base)};var S="";function r(m,u,b){var h={};if(b)h["Content-Type"]="application/json";if(S)h["X-Aura-Senha"]=S;return fetch(B+u,{method:m,headers:h,body:b?JSON.stringify(b):undefined}).then(function(x){return x.json().then(function(j){if(!x.ok)throw new Error(j&&j.erro||"Erro "+x.status);return j})})}window.Aura={entrar:function(s){return fetch(B+"/_entrar",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({senha:String(s||"")})}).then(function(x){if(x.status===429)throw new Error("Muitas tentativas. Espere 1 minuto.");S=x.ok?String(s):"";return x.ok})},dados:function(c){return{listar:function(){return r("GET","/"+c).then(function(j){return j.itens})},adicionar:function(d){return r("POST","/"+c,d).then(function(j){return j.item})},atualizar:function(id,d){return r("PUT","/"+c+"/"+id,d).then(function(j){return j.item})},apagar:function(id){return r("DELETE","/"+c+"/"+id).then(function(){return true})}}}}})();</script>`;
}

/** Põe um trecho logo depois do <head> (ou no começo, se a página não tiver head). */
export function injetarNoHead(html: string, trecho: string) {
  const m = html.match(/<head[^>]*>/i);
  if (!m || m.index === undefined) return trecho + html;
  const fim = m.index + m[0].length;
  return html.slice(0, fim) + trecho + html.slice(fim);
}

/** Selo "Feito com Aura" no canto do site publicado. */
export function seloAura(site: string) {
  return `<a href="${site}" target="_blank" rel="noopener" style="position:fixed;right:12px;bottom:12px;z-index:2147483647;display:inline-flex;align-items:center;gap:6px;padding:6px 10px;border-radius:999px;background:#0b1430;color:#fff;font:600 12px/1 system-ui,sans-serif;text-decoration:none;box-shadow:0 6px 20px rgba(0,0,0,.25)">✦ Feito com Aura</a>`;
}

/** Ideias para começar (cartões da tela vazia). */
export const IDEIAS = {
  pt: [
    { titulo: "Site da minha pizzaria", pedido: "Crie um site para a Pizzaria Bella Napoli: página inicial com destaque, cardápio com preços, horários, endereço com mapa e botão de pedir pelo WhatsApp. Cores quentes, moderno, funcionando bem no celular." },
    { titulo: "Sistema de agendamento", pedido: "Crie um sistema de agendamento para um salão de beleza: o cliente escolhe serviço, dia e horário e confirma; numa página de administração eu vejo, marco como atendido e cancelo os horários. Guarde tudo no Aura Dados." },
    { titulo: "Página de vendas", pedido: "Crie uma página de vendas para um curso online de fotografia com celular: título forte, benefícios, módulos, depoimentos de exemplo marcados como exemplo, perguntas frequentes e botão de compra." },
    { titulo: "Controle de tarefas da equipe", pedido: "Crie um quadro de tarefas estilo kanban (A fazer, Fazendo, Feito) para minha equipe, com responsável, prazo e prioridade, arrastar entre colunas e tudo salvo no Aura Dados." },
  ],
  en: [
    { titulo: "My pizza place website", pedido: "Build a website for Bella Napoli Pizzeria: hero, menu with prices, opening hours, address with map and an order-on-WhatsApp button. Warm colors, modern, great on mobile." },
    { titulo: "Booking system", pedido: "Build a booking system for a beauty salon: the client picks a service, day and time and confirms; on an admin page I see, mark as done and cancel bookings. Store everything in Aura Data." },
    { titulo: "Sales page", pedido: "Build a sales page for an online mobile photography course: strong headline, benefits, modules, sample testimonials clearly marked as samples, FAQ and a buy button." },
    { titulo: "Team task board", pedido: "Build a kanban task board (To do, Doing, Done) for my team with owner, due date and priority, drag between columns and everything saved in Aura Data." },
  ],
};

/** Ideias por público (2.18.0): pequeno negócio, loja, agência, sistema interno e captura. Os formulários salvos no Aura Dados
 * de um site publicado entram como clientes novos no funil de Vendas da central da empresa (lib/empresa-leads.ts). */
export const PUBLICOS_CODE: Record<"pt" | "en", { id: string; nome: string; ideias: { titulo: string; pedido: string }[] }[]> = {
  pt: [
    { id: "negocio", nome: "Pequeno negócio", ideias: [
      { titulo: "Site da minha pizzaria", pedido: "Crie um site para a Pizzaria Bella Napoli: página inicial com destaque, cardápio com preços, horários, endereço com mapa e botão de pedir pelo WhatsApp. Cores quentes, moderno, funcionando bem no celular." },
      { titulo: "Site da clínica com agendamento", pedido: "Crie o site de uma clínica de fisioterapia: serviços, equipe, convênios aceitos, perguntas frequentes e um formulário de agendamento com nome, telefone, serviço e melhor horário, que salve os pedidos no Aura Dados. Visual limpo e confiável, ótimo no celular." },
    ] },
    { id: "loja", nome: "Loja e delivery", ideias: [
      { titulo: "Loja com carrinho", pedido: "Crie uma loja online de roupas: vitrine com fotos, filtro por categoria e tamanho, carrinho que soma os itens e fecha o pedido mandando o resumo pelo WhatsApp, e salva cada pedido no Aura Dados com nome, telefone e itens. Área do dono com senha para ver os pedidos." },
      { titulo: "Cardápio com pedido", pedido: "Crie o cardápio online de uma hamburgueria com categorias, adicionais, carrinho, taxa de entrega por bairro e pedido pelo WhatsApp. Salve os pedidos no Aura Dados e mostre numa página do dono com senha." },
    ] },
    { id: "agencia", nome: "Agência e marketing", ideias: [
      { titulo: "Página de campanha para cliente", pedido: "Crie uma página de campanha para um cliente da agência (uma escola de inglês): oferta de matrícula, benefícios, depoimentos de exemplo claramente marcados como exemplo, perguntas frequentes e formulário com nome, WhatsApp e curso de interesse que salve os leads no Aura Dados." },
      { titulo: "Site institucional para cliente", pedido: "Crie o site institucional de um escritório de contabilidade cliente da agência: home, serviços, sobre, blog com 3 posts de exemplo e contato. Deixe as cores e o logo fáceis de trocar, e o formulário de contato salvando no Aura Dados." },
    ] },
    { id: "sistema", nome: "Sistema interno", ideias: [
      { titulo: "Controle de estoque", pedido: "Crie um sistema de controle de estoque: cadastro de produtos com código, quantidade, mínimo e custo; entradas e saídas que atualizam a quantidade; destaque em vermelho do que está abaixo do mínimo e uma página de relatório com o valor do estoque. Guarde tudo no Aura Dados, com área protegida por senha." },
      { titulo: "Sistema de agendamento", pedido: "Crie um sistema de agendamento para um salão de beleza: o cliente escolhe serviço, dia e horário e confirma; numa página de administração eu vejo, marco como atendido e cancelo os horários. Guarde tudo no Aura Dados." },
      { titulo: "Controle de tarefas da equipe", pedido: "Crie um quadro de tarefas estilo kanban (A fazer, Fazendo, Feito) para minha equipe, com responsável, prazo e prioridade, arrastar entre colunas e tudo salvo no Aura Dados." },
    ] },
    { id: "captura", nome: "Captura e vendas", ideias: [
      { titulo: "Página de vendas", pedido: "Crie uma página de vendas para um curso online de fotografia com celular: título forte, benefícios, módulos, depoimentos de exemplo marcados como exemplo, perguntas frequentes e botão de compra." },
      { titulo: "Lista de espera de lançamento", pedido: "Crie uma página de lançamento de um produto novo com contagem regressiva, benefícios, e uma lista de espera com nome e e-mail que salve no Aura Dados e mostre quantas pessoas já entraram." },
    ] },
  ],
  en: [
    { id: "negocio", nome: "Small business", ideias: [
      { titulo: "My pizza place website", pedido: "Build a website for Bella Napoli Pizzeria: hero, menu with prices, opening hours, address with map and an order-on-WhatsApp button. Warm colors, modern, great on mobile." },
      { titulo: "Clinic site with booking", pedido: "Build a website for a physiotherapy clinic: services, team, accepted insurance, FAQ and a booking form with name, phone, service and preferred time that saves requests in Aura Data. Clean, trustworthy look, great on mobile." },
    ] },
    { id: "loja", nome: "Shop and delivery", ideias: [
      { titulo: "Shop with cart", pedido: "Build an online clothing store: product showcase with photos, filters by category and size, a cart that adds up items and sends the order summary on WhatsApp, saving each order in Aura Data with name, phone and items. Password-protected owner area to see orders." },
      { titulo: "Menu with ordering", pedido: "Build an online menu for a burger place with categories, add-ons, cart, delivery fee by neighborhood and ordering on WhatsApp. Save orders in Aura Data and show them on a password-protected owner page." },
    ] },
    { id: "agencia", nome: "Agency and marketing", ideias: [
      { titulo: "Campaign page for a client", pedido: "Build a campaign page for an agency client (an English school): enrollment offer, benefits, sample testimonials clearly marked as samples, FAQ and a form with name, WhatsApp and course of interest that saves leads in Aura Data." },
      { titulo: "Company site for a client", pedido: "Build the company website for an accounting firm the agency serves: home, services, about, a blog with 3 sample posts and contact. Make colors and logo easy to swap, and save the contact form in Aura Data." },
    ] },
    { id: "sistema", nome: "Internal system", ideias: [
      { titulo: "Inventory control", pedido: "Build an inventory system: products with code, quantity, minimum and cost; stock in and out that updates the quantity; items below the minimum highlighted in red and a report page with the inventory value. Store everything in Aura Data with a password-protected area." },
      { titulo: "Booking system", pedido: "Build a booking system for a beauty salon: the client picks a service, day and time and confirms; on an admin page I see, mark as done and cancel bookings. Store everything in Aura Data." },
      { titulo: "Team task board", pedido: "Build a kanban task board (To do, Doing, Done) for my team with owner, due date and priority, drag between columns and everything saved in Aura Data." },
    ] },
    { id: "captura", nome: "Leads and sales", ideias: [
      { titulo: "Sales page", pedido: "Build a sales page for an online mobile photography course: strong headline, benefits, modules, sample testimonials clearly marked as samples, FAQ and a buy button." },
      { titulo: "Launch waiting list", pedido: "Build a launch page for a new product with a countdown, benefits and a waiting list with name and email saved in Aura Data, showing how many people have joined." },
    ] },
  ],
};

