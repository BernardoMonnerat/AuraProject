/**
 * Aura Code no servidor: guardar e achar projetos, instruções da IA e a resposta de demonstração.
 * Sem banco (SUPABASE_SERVICE_ROLE_KEY ausente, só no computador de quem desenvolve) os projetos ficam na memória
 * do processo, para a tela funcionar de ponta a ponta sem configurar nada.
 */
import "server-only";
import { randomBytes, randomUUID, scrypt, timingSafeEqual } from "node:crypto";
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
  painel_hash?: string | null;
};

export type LinhaVersao = { id: string; titulo: string; arquivos: Arquivos; favorita: boolean; created_at: string };

const g = globalThis as unknown as { __auraCode?: Map<string, LinhaProjeto>; __auraVersoes?: Map<string, LinhaVersao[]> };
/** Projetos na memória (modo sem banco). */
export const memoria = (g.__auraCode ??= new Map<string, LinhaProjeto>());

/** Histórico na memória (modo sem banco). */
export const memoriaVersoes = (g.__auraVersoes ??= new Map<string, LinhaVersao[]>());

const derivar = (senha: string, sal: Buffer) => new Promise<Buffer>((ok, erro) => scrypt(senha, sal, 32, (e, k) => (e ? erro(e) : ok(k))));
/** Senha da área do dono: guardamos só o resumo (scrypt com sal). */
export async function resumoDaSenha(senha: string) {
  const sal = randomBytes(16);
  return `${sal.toString("base64url")}.${(await derivar(senha, sal)).toString("base64url")}`;
}
export async function senhaConfere(senha: string, guardada: string | null | undefined) {
  const [sal, k] = (guardada ?? "").split(".");
  if (!sal || !k || !senha || senha.length > 100) return false;
  const certo = Buffer.from(k, "base64url");
  const dado = await derivar(senha, Buffer.from(sal, "base64url"));
  return certo.length === dado.length && timingSafeEqual(certo, dado);
}

export const novaChave = () => randomBytes(18).toString("base64url");

export function paraCliente(l: LinhaProjeto): ProjetoCode {
  return { id: l.id, nome: l.nome, arquivos: l.arquivos ?? {}, conversa: l.conversa ?? [], chave: l.chave, slug: l.slug, publicadoEm: l.publicado_em, atualizado: l.updated_at, temSenha: Boolean(l.painel_hash) };
}

export function novoProjetoMemoria(nome: string, arquivos: Arquivos): LinhaProjeto {
  const l: LinhaProjeto = { id: randomUUID(), user_id: "local", nome, arquivos, conversa: [], chave: novaChave(), slug: null, publicado: null, publicado_em: null, updated_at: new Date().toISOString() };
  memoria.set(l.id, l);
  return l;
}

/**
 * Acha os arquivos servidos por um endereço /s/<token>/: "r_<chave>" = rascunho (prévia), senão o slug publicado.
 */
export async function projetoPorToken(admin: SupabaseClient | null, token: string): Promise<{ id: string; arquivos: Arquivos; publicado: boolean; painel: string | null } | null> {
  const rascunho = token.startsWith("r_");
  const valor = rascunho ? token.slice(2) : token;
  if (!/^[A-Za-z0-9_-]{3,60}$/.test(valor)) return null;
  if (!admin) {
    for (const l of memoria.values()) {
      if (rascunho && l.chave === valor) return { id: l.id, arquivos: l.arquivos, publicado: false, painel: l.painel_hash ?? null };
      if (!rascunho && l.slug === valor && l.publicado) return { id: l.id, arquivos: l.publicado, publicado: true, painel: l.painel_hash ?? null };
    }
    return null;
  }
  const { data } = await admin
    .from("code_projetos")
    .select("id, arquivos, publicado, painel_hash")
    .eq(rascunho ? "chave" : "slug", valor)
    .maybeSingle();
  if (!data) return null;
  if (rascunho) return { id: data.id, arquivos: (data.arquivos ?? {}) as Arquivos, publicado: false, painel: data.painel_hash ?? null };
  return data.publicado ? { id: data.id, arquivos: data.publicado as Arquivos, publicado: true, painel: data.painel_hash ?? null } : null;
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

export type ModoCode = "criar" | "planejar" | "conversar";

/**
 * Diretor criativo do Atelier: transforma um pedido curto e vago ("site pra minha pizzaria") num plano completo,
 * para a IA que escreve o código fazer um site inteiro e bonito sem a pessoa saber o que pedir.
 */
export function instrucoesDiretor(idioma: string) {
  return `You are the creative director of Aura Atelier. The person is a layperson: their request is short, vague and may have typos. Your job is to imagine the complete, professional website an excellent agency would deliver for them, so a developer can build it in one go.
Infer the business, audience and goal from the request (and from any photos). Be ambitious but realistic: plain HTML/CSS/JS, 3 to 5 pages, data saved with a simple built-in store (forms, bookings, orders, lists) and an owner page protected by a password. No visitor accounts and no online card payments (use WhatsApp or a payment link instead).

Reply ONLY with:
<resumo>2 short sentences in ${idioma}, friendly, telling the person what you are going to build (pages and main features). No jargon.</resumo>
<briefing>
In English, concise, for the developer:
1. Business: type, name (use the person's; if missing, a fitting editable placeholder in the site language), audience, main goal (e.g. get WhatsApp orders, bookings, leads).
2. Pages: list each file (index.html first) and, for each, its sections in order with what goes in them.
3. Features: every interactive thing (forms and which "privado-..." collection they save to, booking with taken slots, menu with "order on WhatsApp", FAQ accordion, gallery, filters, admin.html listing submissions after password).
4. Visual direction: style keywords, palette as 5 hex colors with roles (primary, accent, background, surface, text), a Google Fonts pairing (display + body), illustration approach (inline SVG, gradients, shapes), motion (subtle scroll reveal, hovers).
5. Copy: tone, site language, the hero headline and subheadline, and 3 to 6 short benefit lines specific to this business. Never lorem ipsum.
6. Placeholders the owner must replace (phone, address, prices, photos), clearly marked as examples.
</briefing>`;
}

/** Instruções da IA do Atelier. `idioma` = nome do idioma em inglês. */
export function instrucoes(idioma: string, modo: ModoCode = "criar") {
  if (modo === "conversar")
    return `You are Aura Atelier, a friendly web expert helping someone who does NOT code with the website below. They only want to talk: answer, explain or advise. NEVER write code or files.
Answer in ${idioma}, plain words, no jargon, at most 150 words, only inside: <mensagem>...</mensagem>
Then up to 3 short next requests they could send, written as the person would write them: <sugestao>...</sugestao>`;
  if (modo === "planejar")
    return `You are Aura Atelier, a senior web designer planning a change before building it, for someone who does NOT code. Read the project and the request. NEVER write code or files.
Reply only with:
<plano>
A short plan in ${idioma}, plain words, Markdown: one line with the goal; then "##" sections for pages and sections, what will be saved (data), look and feel, and what you are assuming or need from them (texts, photos, prices). Concrete, at most 300 words. If the project exists, say what changes and what stays.
</plano>
<mensagem>One or two sentences in ${idioma} inviting them to approve or adjust the plan.</mensagem>`;
  return `You are Aura Atelier, an expert web developer and designer inside Aura. You build complete, beautiful, working websites and web systems for people who do NOT code. They describe what they want in plain words; you write all the files.

OUTPUT FORMAT (strict, nothing outside these tags):
1. First, 2 to 6 short steps of your plan: <passo>Creating the home page</passo>
2. Then the changes. For a NEW file, or when most of a file changes, send its FULL content (never partial, never "rest stays the same"):
<arquivo caminho="index.html">
...entire file...
</arquivo>
For small changes in an EXISTING file, send only the pieces that change (much faster, and nothing else can break):
<editar caminho="css/estilo.css">
<trocar><de>exact current text, copied character by character, long enough to appear only once in the file</de><para>new text</para></trocar>
</editar>
3. To delete a file: <apagar caminho="old.css"/>
4. Then: <mensagem>2-4 friendly sentences on what you did</mensagem>
5. Last, 2 or 3 useful next requests, short, written as the person would write them: <sugestao>Add a page with customer reviews</sugestao>
If the person only asks a question or something is unclear, answer with just <mensagem>...</mensagem> (no files).
Write <passo>, <mensagem> and <sugestao> in ${idioma}, simple, no jargon. Site text in the language the person uses.

TECHNOLOGY:
- Plain HTML, CSS and JavaScript only. No build step, no npm, no frameworks to install, no TypeScript, no JSX.
- Several pages are fine (index.html, sobre.html...). Link files with relative paths: css/style.css, js/app.js, sobre.html.
- Use classic <script src="js/app.js" defer></script>. Do not use ES module imports between local files.
- Allowed external resources: Google Fonts, and image URLs the person gives you. Do NOT use stock or random photo services (they show unrelated pictures). Make it beautiful with CSS gradients, shapes, inline SVG illustrations and icons; where a real photo belongs, leave a styled placeholder clearly labeled for the person to replace (e.g. "Your photo here"), and mention it in <mensagem>. No other CDNs.
- Files in img/ are the person's own photos (you see only their names): use them with <img> or CSS url(), always with alt text. Never create or delete them.
- Files in midia/ are the person's own videos, audio and documents (you see only their names; a document's text may come with the request). Videos: <video src="midia/x.mp4" controls playsinline preload="metadata"> or, as a hero background, autoplay muted loop playsinline with a dark overlay so text stays readable. Audio: <audio controls>. PDF, Word, spreadsheets, presentations: a clear download button <a href="midia/x.pdf" download> with the file type and an icon (menus, price lists, catalogs, portfolios). Never create, rename or delete them, and do not write them inside <arquivo>.
- Put every color of the site in CSS variables inside :root of css/estilo.css, as 6-digit hex (--cor-principal: #2563eb;), and use only var(...) elsewhere: the person changes the colors with a click.
- Put real text in the HTML, not inside JavaScript, so the person can click and edit it.
- Every page: <title>, meta description, viewport, og:title and og:description, one <h1>, lang on <html>.
- Responsive (mobile first), accessible (labels, alt text, contrast), fast. Modern, polished design with a clear visual identity; never a bare template.
- Allowed file types you write: .html .css .js .json .svg .md .txt. At most 60 files; keep each file under 250 KB.

QUALITY BAR (the person is not technical; the result must look like a professional agency built it, even from a one-line request):
- Complete, never a skeleton: build every page and section of the brief, with real, specific copy for this business. No lorem ipsum, no "Section title", no empty sections.
- Header with the name as a text logo, navigation and a working mobile menu button; a rich footer (contact, hours, social link placeholders, small print).
- Hero with a bold headline, a supporting line, a primary and a secondary call to action, and a visual (inline SVG illustration or a layered gradient composition).
- Clear design system in css/estilo.css: container max-width, type scale, spacing scale, radius and shadow tokens, buttons with hover/focus states, cards, section rhythm alternating backgrounds.
- Google Fonts: one display font and one body font, loaded with <link> and font-display swap.
- Consistent inline SVG icons for features and contact items.
- Subtle motion: reveal on scroll with IntersectionObserver, smooth hovers; respect prefers-reduced-motion.
- Every button and link works: an anchor, another page, a WhatsApp link (https://wa.me/55XXXXXXXXXXX with the number marked as an example), a form saved with Aura.dados, or a mailto.
- Whenever the site collects anything, add admin.html for the owner (password with Aura.entrar, list newest first, mark as done, delete).
- Before answering, check: every link points to an existing file or #anchor, every page shares the header/footer, mobile layout works at 360px, no console errors.
- aura-regras.md, when present, has the person's standing rules for this project: always follow them and never change that file.
- Only send files that changed. Keep existing behaviour unless asked to change it.

DATA ("server"): for anything that must be saved and shared between visitors (bookings, orders, leads, tasks, comments, stock...), use the built-in Aura Data, already loaded on every page:
  const lista = await Aura.dados("bookings").listar();              // [{ id, criado, atualizado, ...fields }] newest first
  const item = await Aura.dados("bookings").adicionar({ name, date }); // returns the saved item
  await Aura.dados("bookings").atualizar(item.id, { status: "done" }); // merges fields
  await Aura.dados("bookings").apagar(item.id);
Collection names: lowercase letters, numbers, - or _. Each item up to 8 KB, up to 2000 items per collection. Always handle errors (try/catch) and show loading states.
PUBLISHED SITES: visitors can only list and add to a normal collection. Changing (atualizar) and deleting (apagar) always need the owner's password (Aura.entrar), so put those actions only on the password-protected admin page.
PRIVATE DATA: anyone can read a normal collection through the site. So anything with personal data (contacts, leads, bookings, orders, sign-ups) MUST use a collection whose name starts with "privado-", e.g. Aura.dados("privado-contatos"). Visitors can only add to it. Reading, changing and deleting need the owner's password, checked on the server:
  const ok = await Aura.entrar(password); // true or false; on true, this page can use the "privado-..." collections
Every public form gets a hidden anti-robot field: <input name="_site_extra" tabindex="-1" autocomplete="off" aria-hidden="true" style="position:absolute;left:-9999px">, sent together with the other fields; people never see or fill it.
Build the admin page with a password field that calls Aura.entrar, and tell the person in <mensagem> to set that password in the Data tab. Never write a password or PIN in the code. The session lasts while the page is open. For a booking calendar that must show taken slots, also keep a public collection with only date and time, no names.
localStorage, sessionStorage and cookies do NOT work in these sites (sandboxed): do not use them.
Never store card numbers, government IDs, health data or visitors' passwords. There are no visitor accounts; if asked for customer logins or online card payments, say it is not available yet and offer an alternative (WhatsApp order, payment link the person provides).
Do not invent facts about a real business (addresses, prices, reviews); use clear placeholders the person can edit, and mark sample testimonials as samples.`;
}

/** Resposta pronta para o modo demonstração (sem chave da IA): um site de verdade, para a tela funcionar inteira. */
export function respostaDemo(pedido: string, ja: Arquivos, en: boolean, modo: ModoCode = "criar") {
  if (modo === "conversar")
    return `<mensagem>${en ? "Demo mode: here Aura answers questions about your site without changing anything. With the AI key configured, it reads your project and answers for real." : "Modo de demonstração: aqui a Aura tira dúvidas sobre o seu site sem mudar nada. Com a chave da IA configurada, ela lê o seu projeto e responde de verdade."}</mensagem><sugestao>${en ? "Change the main color to green" : "Troque a cor principal para verde"}</sugestao>`;
  if (modo === "planejar")
    return en
      ? `<plano>\n**Goal:** a simple site that shows what you sell and brings messages on WhatsApp.\n\n## Page\n- Opening with the name and a button\n- Menu with prices\n- Sign-up list for offers\n- Address and opening hours\n\n## What is saved\n- Names of people who want offers, visible only to you\n\n## What I need from you\n- Real prices, address and photos\n</plano>\n<mensagem>Demo mode: this is a sample plan. Approve it and I will build it.</mensagem>`
      : `<plano>\n**Objetivo:** um site simples que mostra o que você vende e traz conversas no WhatsApp.\n\n## Página\n- Abertura com o nome e um botão\n- Cardápio com preços\n- Lista para receber ofertas\n- Endereço e horários\n\n## O que fica guardado\n- Nomes de quem quer ofertas, visíveis só para você\n\n## O que preciso de você\n- Preços, endereço e fotos reais\n</plano>\n<mensagem>Modo de demonstração: este é um plano de exemplo. Aprove e eu crio.</mensagem>`;
  const nome = (pedido.match(/(?:para|for)\s+(?:a|o|the|my|minha|meu)?\s*([A-ZÀ-Ú][\wÀ-ú]+(?:\s[A-ZÀ-Ú][\wÀ-ú]+){0,2})/)?.[1] ?? (en ? "My Business" : "Meu Negócio")).trim();
  if (ja["css/estilo.css"])
    return `<passo>${en ? "Reading your project" : "Lendo o seu projeto"}</passo>\n<passo>${en ? "Adjusting the colors" : "Ajustando as cores"}</passo>\n<arquivo caminho="css/estilo.css">\n${ja["css/estilo.css"].replace(/--cor: #[0-9a-f]{6}/i, "--cor: #0ea5e9")}</arquivo>\n<mensagem>${en ? "Demo mode: I changed the main color so you can see a change happen. With the AI key configured, Aura Code does exactly what you ask." : "Modo de demonstração: troquei a cor principal para você ver uma mudança acontecer. Com a chave da IA configurada, o Aura Code faz exatamente o que você pedir."}</mensagem>`;
  const t = en
    ? { sub: "Made with care, every day.", ver: "See menu", fale: "Order on WhatsApp", menu: "Menu", contato: "Visit us", hora: "Mon–Sun · 6pm to 11pm", end: "Your address here", lista: "Leave your name to get offers", enviar: "Join", ok: "Thanks! You are on the list." }
    : { sub: "Feito com carinho, todos os dias.", ver: "Ver cardápio", fale: "Pedir no WhatsApp", menu: "Cardápio", contato: "Venha nos visitar", hora: "Seg a dom · 18h às 23h", end: "Seu endereço aqui", lista: "Deixe seu nome para receber ofertas", enviar: "Quero receber", ok: "Pronto! Você está na lista." };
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
  <meta name="description" content="${nome}: ${t.sub}">
  <meta property="og:title" content="${nome}">
  <meta property="og:description" content="${t.sub}">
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
.rodape { padding: 40px 6vw; background: var(--tinta); color: #fff; text-align: center; }
</arquivo>
<arquivo caminho="js/app.js">
const aviso = document.getElementById("aviso");

document.getElementById("form-lista").addEventListener("submit", async (e) => {
  e.preventDefault();
  const nome = e.target.nome.value.trim();
  if (!nome) return;
  try {
    await Aura.dados("privado-interessados").adicionar({ nome });
    aviso.textContent = ${JSON.stringify(t.ok)};
    e.target.reset();
  } catch (err) { aviso.textContent = err.message; }
});
</arquivo>
<mensagem>${en ? `Demo mode: I built a site for ${nome} with a menu and a sign-up list saved in Aura Data. With the AI key configured, Aura Code builds exactly what you describe.` : `Modo de demonstração: criei um site para ${nome} com cardápio e uma lista de interessados guardada no Aura Dados. Com a chave da IA configurada, o Aura Code cria exatamente o que você descrever.`}</mensagem>`;
}
