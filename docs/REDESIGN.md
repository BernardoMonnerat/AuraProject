# AURA — Redesign e refinamento (2026-09-09)

Três partes: **auditoria** (o que foi encontrado antes de tocar em qualquer arquivo), **entrega** (o que mudou) e **READY FOR BETA**.

> Build: **não pôde ser executado aqui** — o ambiente onde este trabalho foi feito não tem acesso à internet (sem `npm install`, sem `node_modules`). Fiz verificação estática: todos os imports resolvem, todos os ícones existem na lucide, todos os tokens Tailwind usados estão definidos, parênteses/chaves balanceados, JSONs válidos. Ainda assim: rode `npm run build` antes de qualquer deploy. Se aparecer erro de tipo, me mande a saída; costuma ser 1–3 linhas.

---

## Parte 1 — Auditoria (antes das mudanças)

### Problemas visuais
1. Landing genérica: hero com pílulas + linhas pontilhadas convergindo, seções em grade de 6 cards iguais, gradiente em tudo que era "importante". Lia como template de IA.
2. O produto era apresentado como "roteador de modelos" (encanamento), não como "uma inteligência com várias mentes". Nenhum elemento visual memorável.
3. App: sidebar plana, composer pequeno com ícones soltos ("+", Auto, Search, Attach), estado vazio com 6 pills de texto. Não parecia um produto, parecia um protótipo funcional.
4. Cabeçalho de resposta dizia "Aura Auto / Model: Claude" com chip de cor — a coleção de chats que o brief pede para evitar.
5. Login: card solto no centro, sem contexto de produto.
6. Modelos representados só por um ponto colorido; nenhuma identidade para "as mentes".

### Problemas de UX
1. Aura Auto não era visualmente a escolha principal no seletor (era o primeiro item de uma lista).
2. Compare: seleção por checkboxes pequenos; a síntese aparecia como um card genérico, não como o recurso central.
3. Estado vazio não guiava: sugestões eram prefixos de prompt sem explicação.
4. Nenhuma superfície para "Creative" ou "Projects" além de um texto "coming soon".
5. Erros com vocabulário técnico ("Provider error", "Rate limit reached").
6. Mobile: drawer sem botão de fechar, composer com botões de texto competindo por espaço.

### Problemas técnicos (a maioria já corrigida na revisão anterior — `docs/REVISAO-BETA.md`)
1. Magic link só funcionava no mesmo navegador; links expirados sem mensagem própria. **Corrigido (v2).**
2. `/api/chat` sem timeout; 402/401 vazavam nomes de variáveis para o usuário. **Corrigido (v2).**
3. Sem `error.tsx` / `not-found.tsx`. **Corrigido (v2).**
4. Requests com erro consumiam a cota diária. **Corrigido (v2, migração incluída).**
5. Nesta rodada: nenhum novo problema de segurança encontrado. `OPENROUTER_API_KEY` só em `lib/openrouter.ts` (`server-only`); nunca em `NEXT_PUBLIC_`, HTML, payload do stream (o evento `meta` só leva id/label/provider do modelo) ou console do cliente.

### Funções existentes (preservadas)
Landing com waitlist · Login Google + magic link · Chat com streaming NDJSON · Aura Auto (router por regras) · Fast/Think · escolha manual entre 9 modelos · Regenerate · Try another model · Compare (até 3) · Aura Synthesis · histórico (rename, archive, delete, busca, grupos por data) · Like/Dislike · usage tracking (tokens, custo, latência, status) · rate limit por minuto e por dia · export de dados · exclusão de conta · página de modelos com disponibilidade real · PWA manifest · mobile drawer.

### Funções incompletas
- **Regenerate / Try another model** empilham uma nova resposta abaixo da anterior (não substituem). Decisão de produto, não bug.
- **Cabeçalho após reload** usa o modo do chat, não da mensagem (resposta manual pode aparecer como "selected"). Cosmético; exigiria coluna nova.
- **Compare** não salva no histórico (a UI avisa).
- **Feedback** só funciona depois que a resposta é salva (id definitivo).

### Coming soon (marcado na UI)
Council · Attach/analisar arquivos · Web search · Create image · Projects · Aura Creative (websites, landing pages, apps, imagens, criativos, apresentações) · Share de chat · Login Apple · Pro/Business (preço).

---

## Parte 2 — Entrega

### O que mudou, em uma frase por área
- **Narrativa:** de "roteador de modelos" para "uma IA formada pelas melhores mentes". A palavra *mind* aparece onde antes estava *model*; Aura é o sujeito de todas as frases ("Aura selected Claude").
- **Elemento memorável:** a **constelação** — Aura no centro, seis mentes em duas órbitas, luz viajando para dentro. Aparece no hero; versão compacta no login e no estado vazio do chat.
- **Landing nova** (10 seções): hero + constelação · Aura Auto (com o "routing reveal" desenhado) · Compare → **Aura Synthesis** como recurso principal · Council (soon) · *What you can do with Aura* (14 itens, 9 disponíveis, 5 soon) · **Aura Creative** (soon) · preços · early access · footer com disclaimer.
- **App:** sidebar redesenhada (busca inline, Minds, Creative, Projects, card do plano), composer maior com a pílula **Aura Auto** como primeira ação, estado vazio "How can Aura help?" com 6 cards, cabeçalho de resposta "Aura · selected Claude", seletor com Aura Auto em destaque e cada mente com marca + provedor + força, Compare com seleção visual e painel **Aura Synthesis**, páginas Creative/Projects/Minds.
- **Login:** painel de produto à esquerda (desktop), formulário à direita; mensagens humanas para link expirado/usado.
- **Erros:** todo o vocabulário reescrito em linguagem humana (ex.: "We couldn't finish this answer right now", "This model is temporarily unavailable — let Aura choose another mind", "You've hit a temporary limit").
- **Marcas dos provedores:** monogramas neutros por padrão; **logos oficiais entram por drop-in** (`public/providers/<id>.svg` + `officialLogo: true` em `lib/providers.ts`). Não desenhei nem imitei nenhum logo.
- **Copy da landing centralizada** em `lib/landing-copy.ts` — versão em português é traduzir um arquivo.

### Arquivos

**Novos**
| Arquivo | Função |
|---|---|
| `lib/providers.ts` | registro das mentes (nome, família, monograma, tom, força, `officialLogo`) |
| `lib/landing-copy.ts` | todo o texto da landing |
| `components/ui/ProviderMark.tsx` | marca do provedor (logo oficial se existir, senão monograma) |
| `components/landing/Constellation.tsx` | o visual central |
| `components/landing/AutoSection.tsx`, `SynthesisSection.tsx`, `Capabilities.tsx`, `Creative.tsx` | seções novas |
| `components/app/EmptyState.tsx` | primeira tela do chat |
| `app/app/creative/page.tsx` | Aura Creative (soon) |
| `public/providers/README.txt` | como adicionar logos oficiais |

**Reescritos (substituir o arquivo inteiro)**
`tailwind.config.ts` · `app/globals.css` · `components/brand/AuraMark.tsx` (+ `AuraCore`) · `components/ui/ProviderChip.tsx` · `components/landing/Nav.tsx`, `Hero.tsx`, `Pricing.tsx`, `Waitlist.tsx`, `Footer.tsx` · `app/page.tsx` · `components/app/AppShell.tsx`, `Sidebar.tsx`, `Composer.tsx`, `ModelMenu.tsx`, `RoutingIndicator.tsx`, `CompareView.tsx` · `app/login/page.tsx` · `app/app/projects/page.tsx`, `app/app/models/page.tsx`

**Editados (pontual)**
`components/app/Message.tsx` (cabeçalho e ações) · `components/app/ChatView.tsx` (usa `EmptyState`; botão "Let Aura choose") · `lib/models.ts` + `lib/models.catalog.json` (campo `strength`) · `lib/stream.ts` (mensagens) · `lib/auth.ts` (mensagens) · `app/app/settings/page.tsx`, `app/app/upgrade/page.tsx` (estilo)

**Removidos**
`components/landing/Sections.tsx`, `components/landing/Convergence.tsx` (substituídos; nenhuma função perdida)

**Não tocados**
Backend inteiro: `app/api/*`, `lib/openrouter.ts`, `lib/router.ts`, `lib/plans.ts`, `lib/supabase/*`, `middleware.ts`, `supabase/schema.sql`, `.env.example` (nenhuma variável nova), `app/app/layout.tsx`, `app/app/c/[chatId]/page.tsx`, `app/auth/callback/route.ts`, `app/login/LoginForm.tsx`.

### Funcionalidades preservadas
Todas as listadas em "Funções existentes" acima. Nenhuma rota, tabela, política RLS, variável de ambiente ou contrato de API mudou.

### Funcionalidades adicionadas
- Página **Creative** (`/app/creative`) e item na sidebar.
- Botão **Compare** no composer (leva a pergunta atual para `/app/compare`).
- **Busca de chats** sempre visível na sidebar.
- **Card do plano** na sidebar (Free → Upgrade).
- Botão de **fechar** no drawer mobile + fechar com Esc.
- Marcas de provedor com **drop-in de logo oficial**.
- Estado vazio com **6 cards de sugestão** explicados.
- `AuraCore` (símbolo com órbitas) e o painel **Aura Synthesis**.

### Continua Coming Soon
Council · anexar/analisar arquivos · web search · criar imagens · Projects · Aura Creative (6 ferramentas) · Share · Apple login · Pro/Business.

### Configuração manual necessária
Nada novo além do que já estava no README:
1. Supabase: schema, template de e-mail *Magic Link* com `token_hash`, Redirect URLs, Google provider.
2. OpenRouter: chave + créditos; `npm run models:check`.
3. Vercel: as mesmas 4 variáveis (+ `SUPABASE_SERVICE_ROLE_KEY` opcional).
4. **Opcional:** logos oficiais em `public/providers/` (ver `README.txt` na pasta). Sem isso, monogramas neutros.

### Build
`npm run build` **não foi executado** (sem internet neste ambiente). Verificação estática passou. Rode localmente e me mande qualquer erro.

---

## Parte 3 — READY FOR BETA

A lista completa de testes de estabilidade (auth cross-device, falhas simuladas, limites) está em `docs/REVISAO-BETA.md`. Esta é a lista de aceite do redesign, para marcar depois do build passar.

**Build**
- [ ] `npm install` → `npm run build` sem erros; `npm run dev` abre `localhost:3000`.
- [ ] Nenhum aviso de "class does not exist" no console do navegador (tokens Tailwind).

**Landing (`/`)**
- [ ] Hero: headline em duas linhas, constelação animada (pulsos entrando na Aura), seis mentes legíveis. Com *reduce motion* ativado: sem animação, tudo visível.
- [ ] Nav: links levam às âncoras `#how`, `#compare`, `#capabilities`, `#pricing`; menu mobile abre/fecha.
- [ ] Seção Aura Auto mostra o reveal (3 linhas) e 4 exemplos de roteamento.
- [ ] Seção Compare/Synthesis: 3 cards → painel Aura Synthesis → botão "Create Aura Answer" leva ao login.
- [ ] *What you can do*: 9 itens com check, 5 com "Soon".
- [ ] Creative marcado "Coming soon"; preços; waitlist grava e mostra "You're on the list."
- [ ] 375 px de largura: nada corta, nada rola na horizontal, nenhum texto abaixo de 11 px.

**Login**
- [ ] Desktop: painel à esquerda + formulário; mobile: só formulário.
- [ ] `/login?error=expired` → "This link has expired. Request a new one below."
- [ ] Botões desabilitam durante envio; reenvio com contador.

**App**
- [ ] Novo chat: AuraCore + "How can Aura help?" + 6 cards; clicar preenche o composer (ou abre Compare).
- [ ] Composer: pílula "Aura Auto" abre o seletor com Aura Auto em destaque; escolher Claude troca a pílula para a marca + nome; Fast/Think mostram ícone.
- [ ] Enviar: "Analyzing your request… → Choosing the best intelligence… → Aura selected X" → streaming.
- [ ] Cabeçalho da resposta: "Aura" + pílula "selected Claude" (ou "using Claude" em manual). Hover mostra o motivo.
- [ ] Ações: Copy, Regenerate, Compare, Like/Dislike, Share (soon), Try another mind.
- [ ] Sidebar: busca filtra; Minds/Creative/Projects abrem; card "Free plan" leva a Upgrade; menu de 3 pontos fecha ao clicar fora.
- [ ] Compare: pílulas com marca selecionam até 3; Stop mantém parcial; "Create Aura Answer" → painel Aura Synthesis com stop e "Try again" em erro.
- [ ] Mobile: drawer com botão fechar e Esc; composer cabe com os 4 botões (labels somem, ícones ficam); colunas do Compare com swipe.

**Honestidade**
- [ ] Nenhum logo oficial aparece sem você ter adicionado o arquivo.
- [ ] Todo item não conectado mostra "Coming soon"/"Soon".
- [ ] Disclaimer no footer, no seletor, na página Minds e no Compare.
