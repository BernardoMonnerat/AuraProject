/**
 * Aura Code no servidor: guardar e achar projetos, instruções da IA e a resposta de demonstração.
 * Sem banco (SUPABASE_SERVICE_ROLE_KEY ausente, só no computador de quem desenvolve) os projetos ficam na memória
 * do processo, para a tela funcionar de ponta a ponta sem configurar nada.
 */
import "server-only";
import { randomBytes, randomUUID } from "node:crypto";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Arquivos, MensagemCode, ProjetoCode } from "./code";

export type LinhaProjeto = {
  id: string;
  user_id: string;
  nome: string;
  arquivos: Arquivos;
  conversa: MensagemCode[];
  chave: string;
  slug: string | null;
  publicado: Arquivos | null;
  publicado_em: string | null;
  updated_at: string;
};

const g = globalThis as unknown as { __auraCode?: Map<string, LinhaProjeto> };
/** Projetos na memória (modo sem banco). */
export const memoria = (g.__auraCode ??= new Map<string, LinhaProjeto>());

export const novaChave = () => randomBytes(18).toString("base64url");

export function paraCliente(l: LinhaProjeto): ProjetoCode {
  return { id: l.id, nome: l.nome, arquivos: l.arquivos ?? {}, conversa: l.conversa ?? [], chave: l.chave, slug: l.slug, publicadoEm: l.publicado_em, atualizado: l.updated_at };
}

export function novoProjetoMemoria(nome: string, arquivos: Arquivos): LinhaProjeto {
  const l: LinhaProjeto = { id: randomUUID(), user_id: "local", nome, arquivos, conversa: [], chave: novaChave(), slug: null, publicado: null, publicado_em: null, updated_at: new Date().toISOString() };
  memoria.set(l.id, l);
  return l;
}

/**
 * Acha os arquivos servidos por um endereço /s/<token>/: "r_<chave>" = rascunho (prévia), senão o slug publicado.
 */
export async function projetoPorToken(admin: SupabaseClient | null, token: string): Promise<{ id: string; arquivos: Arquivos; publicado: boolean } | null> {
  const rascunho = token.startsWith("r_");
  const valor = rascunho ? token.slice(2) : token;
  if (!/^[A-Za-z0-9_-]{3,60}$/.test(valor)) return null;
  if (!admin) {
    for (const l of memoria.values()) {
      if (rascunho && l.chave === valor) return { id: l.id, arquivos: l.arquivos, publicado: false };
      if (!rascunho && l.slug === valor && l.publicado) return { id: l.id, arquivos: l.publicado, publicado: true };
    }
    return null;
  }
  const { data } = await admin
    .from("code_projetos")
    .select("id, arquivos, publicado")
    .eq(rascunho ? "chave" : "slug", valor)
    .maybeSingle();
  if (!data) return null;
  if (rascunho) return { id: data.id, arquivos: (data.arquivos ?? {}) as Arquivos, publicado: false };
  return data.publicado ? { id: data.id, arquivos: data.publicado as Arquivos, publicado: true } : null;
}

/** Endereço curto e legível para publicar: nome do projeto + 4 letras. */
export function slugDe(nome: string) {
  const base = nome
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 30) || "site";
  return `${base}-${randomBytes(3).toString("hex").slice(0, 4)}`;
}

/** Instruções da IA do Aura Code. `idioma` = nome do idioma em inglês. */
export function instrucoes(idioma: string) {
  return `You are Aura Code, an expert web developer and designer inside Aura. You build complete, beautiful, working websites and web systems for people who do NOT code. They describe what they want in plain words; you write all the files.

OUTPUT FORMAT (strict, nothing outside these tags):
1. First, 2 to 6 short steps of your plan: <passo>Creating the home page</passo>
2. Then every file you create or change, with its FULL content (never partial, never "rest stays the same"):
<arquivo caminho="index.html">
...entire file...
</arquivo>
3. To delete a file: <apagar caminho="old.css"/>
4. Last: <mensagem>2-4 friendly sentences on what you did and one suggestion for the next step</mensagem>
If the person only asks a question or something is unclear, answer with just <mensagem>...</mensagem> (no files).
Write <passo> and <mensagem> in ${idioma}, simple, no jargon. Site text in the language the person uses.

TECHNOLOGY:
- Plain HTML, CSS and JavaScript only. No build step, no npm, no frameworks to install, no TypeScript, no JSX.
- Several pages are fine (index.html, sobre.html...). Link files with relative paths: css/style.css, js/app.js, sobre.html.
- Use classic <script src="js/app.js" defer></script>. Do not use ES module imports between local files.
- Allowed external resources: Google Fonts, and image URLs the person gives you. Do NOT use stock or random photo services (they show unrelated pictures). Make it beautiful with CSS gradients, shapes, inline SVG illustrations and icons; where a real photo belongs, leave a styled placeholder clearly labeled for the person to replace (e.g. "Your photo here"), and mention it in <mensagem>. No other CDNs.
- Responsive (mobile first), accessible (labels, alt text, contrast), fast. Modern, polished design with a clear visual identity; never a bare template.
- Allowed file types: .html .css .js .json .svg .md .txt. At most 60 files; keep each file under 250 KB.
- Only send files that changed. Keep existing behaviour unless asked to change it.

DATA ("server"): for anything that must be saved and shared between visitors (bookings, orders, leads, tasks, comments, stock...), use the built-in Aura Data, already loaded on every page:
  const lista = await Aura.dados("bookings").listar();              // [{ id, criado, atualizado, ...fields }] newest first
  const item = await Aura.dados("bookings").adicionar({ name, date }); // returns the saved item
  await Aura.dados("bookings").atualizar(item.id, { status: "done" }); // merges fields
  await Aura.dados("bookings").apagar(item.id);
Collection names: lowercase letters, numbers, - or _. Each item up to 8 KB, up to 2000 items per collection. Always handle errors (try/catch) and show loading states.
Never store passwords, card numbers, government IDs or health data. There is no real user login: if an admin area is requested, protect it with a simple PIN stored in the code and clearly tell the person (in <mensagem>) that this is light protection, not real security.
Do not invent facts about a real business (addresses, prices, reviews); use clear placeholders the person can edit, and mark sample testimonials as samples.`;
}

/** Resposta pronta para o modo demonstração (sem chave da IA): um site de verdade, para a tela funcionar inteira. */
export function respostaDemo(pedido: string, ja: Arquivos, en: boolean) {
  const nome = (pedido.match(/(?:para|for)\s+(?:a|o|the|my|minha|meu)?\s*([A-ZÀ-Ú][\wÀ-ú]+(?:\s[A-ZÀ-Ú][\wÀ-ú]+){0,2})/)?.[1] ?? (en ? "My Business" : "Meu Negócio")).trim();
  if (Object.keys(ja).length > 0)
    return `<passo>${en ? "Reading your project" : "Lendo o seu projeto"}</passo>\n<passo>${en ? "Adjusting the colors" : "Ajustando as cores"}</passo>\n<arquivo caminho="css/estilo.css">\n${(ja["css/estilo.css"] ?? "").replace(/--cor: #[0-9a-f]{6}/i, "--cor: #0ea5e9")}</arquivo>\n<mensagem>${en ? "Demo mode: I changed the main color so you can see a change happen. With the AI key configured, Aura Code does exactly what you ask." : "Modo de demonstração: troquei a cor principal para você ver uma mudança acontecer. Com a chave da IA configurada, o Aura Code faz exatamente o que você pedir."}</mensagem>`;
  const t = en
    ? { sub: "Made with care, every day.", ver: "See menu", fale: "Order on WhatsApp", menu: "Menu", contato: "Visit us", hora: "Mon–Sun · 6pm to 11pm", end: "Your address here", lista: "Leave your name to get offers", enviar: "Join", ok: "Thanks! You are on the list.", pessoas: "people on the list" }
    : { sub: "Feito com carinho, todos os dias.", ver: "Ver cardápio", fale: "Pedir no WhatsApp", menu: "Cardápio", contato: "Venha nos visitar", hora: "Seg a dom · 18h às 23h", end: "Seu endereço aqui", lista: "Deixe seu nome para receber ofertas", enviar: "Quero receber", ok: "Pronto! Você está na lista.", pessoas: "pessoas na lista" };
  const itens = en
    ? [["Margherita", "Tomato, mozzarella and basil", "R$ 49"], ["Pepperoni", "Pepperoni and mozzarella", "R$ 56"], ["Four cheese", "Mozzarella, gorgonzola, parmesan, provolone", "R$ 59"]]
    : [["Margherita", "Tomate, muçarela e manjericão", "R$ 49"], ["Calabresa", "Calabresa, cebola e muçarela", "R$ 52"], ["Quatro queijos", "Muçarela, gorgonzola, parmesão e provolone", "R$ 59"]];
  return `<passo>${en ? "Planning the pages" : "Planejando as páginas"}</passo>
<passo>${en ? "Creating the home page and menu" : "Criando a página inicial e o cardápio"}</passo>
<passo>${en ? "Styling for desktop and mobile" : "Deixando bonito no computador e no celular"}</passo>
<passo>${en ? "Saving the sign-up list in Aura Data" : "Guardando a lista de interessados no Aura Dados"}</passo>
<arquivo caminho="index.html">
<!doctype html>
<html lang="${en ? "en" : "pt-BR"}">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>${nome}</title>
  <link rel="stylesheet" href="css/estilo.css">
  <script src="js/app.js" defer></script>
</head>
<body>
  <header class="topo">
    <strong class="marca">${nome}</strong>
    <nav><a href="#cardapio">${t.menu}</a><a href="#contato">${t.contato}</a></nav>
  </header>
  <section class="destaque">
    <div class="arte" aria-hidden="true">🍕</div>
    <div class="texto">
      <h1>${nome}</h1>
      <p>${t.sub}</p>
      <div class="botoes"><a class="botao" href="#cardapio">${t.ver}</a><a class="botao claro" href="https://wa.me/" target="_blank" rel="noopener">${t.fale}</a></div>
    </div>
  </section>
  <section id="cardapio" class="secao">
    <h2>${t.menu}</h2>
    <div class="grade">
${itens.map(([n, d, p]) => `      <article class="item"><h3>${n}</h3><p>${d}</p><span>${p}</span></article>`).join("\n")}
    </div>
  </section>
  <section class="secao lista">
    <h2>${t.lista}</h2>
    <form id="form-lista"><input name="nome" required placeholder="${en ? "Your name" : "Seu nome"}"><button class="botao">${t.enviar}</button></form>
    <p id="aviso" role="status"></p>
    <p class="conta"><b id="total">0</b> ${t.pessoas}</p>
  </section>
  <footer id="contato" class="rodape"><p>${t.end}</p><p>${t.hora}</p></footer>
</body>
</html>
</arquivo>
<arquivo caminho="css/estilo.css">
:root { --cor: #e4572e; --tinta: #1d1d1f; --fundo: #fffaf5; }
* { box-sizing: border-box; }
body { margin: 0; font-family: system-ui, sans-serif; color: var(--tinta); background: var(--fundo); }
.topo { position: sticky; top: 0; display: flex; justify-content: space-between; align-items: center; padding: 16px 6vw; background: rgba(255,250,245,.9); backdrop-filter: blur(8px); z-index: 2; }
.topo nav a { margin-left: 20px; color: inherit; text-decoration: none; font-weight: 500; }
.marca { font-size: 20px; color: var(--cor); }
.destaque { position: relative; min-height: 70vh; display: grid; place-items: center; text-align: center; color: #fff; overflow: hidden; background: radial-gradient(60% 70% at 20% 20%, #ff8a3d, transparent 70%), radial-gradient(50% 60% at 85% 80%, #b3261e, transparent 70%), #3b0d0a; }
.destaque .arte { position: absolute; right: -4vw; bottom: -6vw; font-size: 34vw; opacity: .18; transform: rotate(-12deg); }
.destaque .texto { position: relative; padding: 24px; }
h1 { font-size: clamp(40px, 7vw, 76px); margin: 0 0 8px; }
.botoes { display: flex; gap: 12px; justify-content: center; flex-wrap: wrap; margin-top: 24px; }
.botao { display: inline-block; padding: 14px 24px; border: 0; border-radius: 999px; background: var(--cor); color: #fff; font-weight: 600; text-decoration: none; cursor: pointer; font-size: 15px; }
.botao.claro { background: #fff; color: var(--tinta); }
.secao { padding: 72px 6vw; max-width: 1100px; margin: 0 auto; }
h2 { font-size: 32px; margin: 0 0 28px; }
.grade { display: grid; grid-template-columns: repeat(auto-fit, minmax(240px, 1fr)); gap: 18px; }
.item { background: #fff; border-radius: 18px; padding: 22px; box-shadow: 0 10px 30px -20px rgba(0,0,0,.35); }
.item h3 { margin: 0 0 6px; } .item p { color: #666; margin: 0 0 14px; } .item span { color: var(--cor); font-weight: 700; }
.lista form { display: flex; gap: 10px; flex-wrap: wrap; }
.lista input { flex: 1; min-width: 200px; padding: 14px 16px; border-radius: 999px; border: 1px solid #ddd; font-size: 15px; }
.conta { color: #666; }
.rodape { padding: 40px 6vw; background: var(--tinta); color: #fff; text-align: center; }
</arquivo>
<arquivo caminho="js/app.js">
const total = document.getElementById("total");
const aviso = document.getElementById("aviso");

async function contar() {
  try {
    const lista = await Aura.dados("interessados").listar();
    total.textContent = lista.length;
  } catch (e) { total.textContent = "0"; }
}

document.getElementById("form-lista").addEventListener("submit", async (e) => {
  e.preventDefault();
  const nome = e.target.nome.value.trim();
  if (!nome) return;
  try {
    await Aura.dados("interessados").adicionar({ nome });
    aviso.textContent = ${JSON.stringify(t.ok)};
    e.target.reset();
    contar();
  } catch (err) { aviso.textContent = err.message; }
});

contar();
</arquivo>
<mensagem>${en ? `Demo mode: I built a site for ${nome} with a menu and a sign-up list saved in Aura Data. With the AI key configured, Aura Code builds exactly what you describe.` : `Modo de demonstração: criei um site para ${nome} com cardápio e uma lista de interessados guardada no Aura Dados. Com a chave da IA configurada, o Aura Code cria exatamente o que você descrever.`}</mensagem>`;
}
