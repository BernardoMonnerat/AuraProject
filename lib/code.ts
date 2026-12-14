/**
 * Aura Code: peças comuns ao navegador e ao servidor.
 *
 * Um projeto é um conjunto de arquivos de texto (HTML, CSS, JS, JSON, SVG, MD). A IA responde num formato com
 * marcações, mais seguro que JSON para código grande:
 *
 *   <mensagem>o que fiz, em linguagem simples</mensagem>
 *   <passo>Criando a página inicial</passo>
 *   <arquivo caminho="index.html">...conteúdo inteiro...</arquivo>
 *   <apagar caminho="velho.css"/>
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
};

export const LIMITES_CODE = {
  arquivos: 60,
  bytesArquivo: 300_000,
  bytesProjeto: 1_500_000,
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
export const CAMINHO_OK = /^(?!.*\.\.)(?!\/)[a-zA-Z0-9_\-./]{1,120}\.(html|css|js|json|svg|md|txt)$/;

export const TIPOS: Record<string, string> = {
  html: "text/html; charset=utf-8",
  css: "text/css; charset=utf-8",
  js: "text/javascript; charset=utf-8",
  json: "application/json; charset=utf-8",
  svg: "image/svg+xml",
  md: "text/markdown; charset=utf-8",
  txt: "text/plain; charset=utf-8",
};
export const extensao = (c: string) => c.slice(c.lastIndexOf(".") + 1).toLowerCase();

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
  for (const [k, v] of entradas) {
    if (!CAMINHO_OK.test(k) || typeof v !== "string" || v.length > LIMITES_CODE.bytesArquivo) return null;
    out[k] = v;
  }
  return tamanhoProjeto(out) <= LIMITES_CODE.bytesProjeto ? out : null;
}

export type RespostaIa = { mensagem: string; passos: string[]; arquivos: Arquivos; apagar: string[]; escrevendo: string | null };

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
    if (CAMINHO_OK.test(caminho)) arquivos[caminho] = limparCerca(m[2]);
  }
  const apagar = [...texto.matchAll(/<apagar caminho="([^"]+)"\s*\/?>/g)].map((m) => m[1].trim()).filter((c) => CAMINHO_OK.test(c));
  // Arquivo aberto e ainda sem fim: é o que está sendo escrito agora.
  const aberturas = [...texto.matchAll(/<arquivo caminho="([^"]+)">/g)];
  const ultimo = aberturas[aberturas.length - 1];
  const escrevendo = ultimo && !texto.slice(ultimo.index ?? 0).includes("</arquivo>") ? ultimo[1] : null;
  return { mensagem, passos, arquivos, apagar, escrevendo };
}

/** Algumas IAs cercam o conteúdo com ```html ... ```: tira a cerca. */
function limparCerca(c: string) {
  const t = c.replace(/\s+$/, "");
  const m = t.match(/^\s*```[a-z]*\n([\s\S]*?)\n```$/);
  return (m ? m[1] : t) + "\n";
}

/** Aplica a resposta da IA sobre os arquivos atuais. */
export function aplicar(atuais: Arquivos, r: Pick<RespostaIa, "arquivos" | "apagar">): Arquivos {
  const novo = { ...atuais, ...r.arquivos };
  for (const c of r.apagar) delete novo[c];
  return novo;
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
 * listar / adicionar / atualizar / apagar. `base` = endereço completo da API de dados deste projeto.
 */
export function ajudanteAura(base: string) {
  return `<script>(function(){var B=${JSON.stringify(base)};function r(m,u,b){return fetch(B+u,{method:m,headers:b?{"Content-Type":"application/json"}:{},body:b?JSON.stringify(b):undefined}).then(function(x){return x.json().then(function(j){if(!x.ok)throw new Error(j&&j.erro||"Erro "+x.status);return j})})}window.Aura={dados:function(c){return{listar:function(){return r("GET","/"+c).then(function(j){return j.itens})},adicionar:function(d){return r("POST","/"+c,d).then(function(j){return j.item})},atualizar:function(id,d){return r("PUT","/"+c+"/"+id,d).then(function(j){return j.item})},apagar:function(id){return r("DELETE","/"+c+"/"+id).then(function(){return true})}}}}})();</script>`;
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
