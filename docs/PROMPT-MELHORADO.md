# AURA — Prompt de construção do MVP (versão melhorada)

> Use este documento como prompt para qualquer agente de código (Claude Code, Cursor, etc.) ou como especificação para um desenvolvedor. Ele substitui o prompt original.

## O que mudou em relação ao prompt original — e por quê

| Problema no original | Correção nesta versão |
|---|---|
| Stack, deploy e protocolo de streaming ficavam em aberto ("ou arquitetura equivalente") | Decisões fixas na seção 2. Cada escolha aberta vira retrabalho e vira desculpa para "coming soon". |
| "Regras simples" no roteador, sem dizer quais | Seção 7.3 define categorias, sinais, mapa categoria → modelo e fallback. Dá para testar. |
| A animação "Analyzing → Selecting → Using" não tinha conexão com o backend (viraria teatro) | Contrato de eventos `meta → delta → done/error` (seção 7.2). O "Using X" é o modelo real que respondeu. |
| Modos, presets e limites eram descritivos, não especificados | Seção 3 fixa: Auto é padrão; Fast/Think mapeiam para tiers; Free tem limites numéricos. |
| Segurança e LGPD como lista de palavras | Seção 8 com requisitos verificáveis: chave só no servidor, RLS por usuário, export e exclusão de conta. |
| "Não invente dados/benchmarks" repetido, mas sem regra operacional | Seção 10: traits são editoriais e rotuladas assim; ids de modelo vêm de um catálogo verificável. |
| Entrega sem critério de pronto | Seção 12: checklist de aceite que dá para executar em 15 minutos. |
| Compare não dizia se persiste, quantas chamadas conta, como sintetiza | Seção 3.3 define: efêmero no MVP, N chamadas contam N requests, síntese usa o modelo "judge". |
| Escopo tentava cobrir 50 funções "preparadas" | Seção 5 lista explicitamente o que fica fora e aparece como Coming soon, sem código morto. |

---

## 1. Papel e objetivo

Você é o time fundador técnico e de produto da AURA. Objetivo: colocar online, o mais rápido possível, a primeira versão funcional de um produto de IA com identidade própria, onde a pessoa usa **uma** interface e a AURA escolhe (ou compara) os melhores modelos de IA do mercado.

Frase que o usuário precisa entender em 5 segundos: *"Não preciso mais abrir ChatGPT, Claude, Gemini e outros separadamente. Uso a Aura como minha central de IA."*

Marca: **AURA**. Headline: *One AI. Multiple minds.* Tagline: *The best AI for every task.* Frase central do modo Auto: *You ask. Aura chooses the right intelligence.*

## 2. Decisões fixas (não reabrir)

- **Stack:** Next.js 15 (App Router) + TypeScript + Tailwind. Supabase (Auth + Postgres + RLS). OpenRouter como camada multi-modelo. Deploy na Vercel.
- **Fonte:** Geist (pacote `geist`). Sem outras fontes.
- **Idioma da UI:** inglês (produto global). Documentação e este prompt em português.
- **Chaves:** apenas no servidor (`OPENROUTER_API_KEY`, `SUPABASE_SERVICE_ROLE_KEY`). Nada de segredo em código client-side ou em variável `NEXT_PUBLIC_*`.
- **Marcas de terceiros:** nomes de provedores e modelos usados só de forma descritiva, em chips de texto neutros. Sem logos oficiais, sem "partner", sem sugerir associação comercial. Disclaimer fixo no rodapé e no seletor de modelos: *"Aura is an independent product and is not affiliated with or endorsed by the AI providers shown."*
- **Mensagem de posicionamento:** *"Aura provides a unified interface designed to work with leading AI models."* Nunca "we created GPT" ou equivalente.

## 3. Produto

### 3.1 Modos
1. **Auto** (padrão): a AURA classifica a tarefa e escolhe o modelo. Mostra, acima da resposta: `Aura Auto / Model: <nome>`.
2. **Fast** e **Think**: presets que apontam para os tiers `fast` e `reasoning` do catálogo.
3. **Choose model**: escolha manual entre os modelos do catálogo (famílias: GPT, Claude, Gemini, Grok, Llama, Mistral; extensível).
4. **Compare**: uma pergunta para 2–3 modelos, respostas em colunas (desktop) ou cards com swipe (mobile). Botão **Create Aura Answer** sintetiza.
5. **Council**: aparece como *Coming soon* com explicação de uma linha. Não implementar no MVP.

### 3.2 O momento-assinatura: o "routing reveal"
Ao enviar no modo Auto, a interface mostra em sequência: `Analyzing task...` → `Selecting intelligence...` → `Using <modelo>` (com chip do provedor). Os tokens só começam a aparecer depois dessa sequência (~1,2 s). Cada fase corresponde a um evento real do backend (seção 7.2). Este é o elemento que diferencia a AURA de um clone de chat; capriche na animação (anel gradiente girando, crossfade dos textos, sem exageros).

### 3.3 Compare
- Até 3 modelos; padrão marcado: GPT, Claude, Gemini.
- Cada coluna é uma chamada independente ao mesmo endpoint de chat com `persist: false`. Cada chamada conta 1 request nos limites.
- **Create Aura Answer** envia a pergunta + respostas para o modelo do tier `judge` com o prompt de síntese. A resposta aparece em um painel destacado "Aura Answer".
- No MVP, resultados de Compare não entram no histórico (dizer isso na tela).

### 3.4 Chat
- Empty state: símbolo da AURA, título *What can Aura help you with?*, input grande com placeholder *Ask Aura anything...*, chips de sugestão (Build a business plan, Write code, Analyze a document, Research a market, Create a marketing strategy, Compare AI answers).
- Barra do input: `+` (Attach file, Create image — ambos *Soon*), `Auto ▼` (seletor), `Search` (*Soon*), `Attach` (*Soon*), botão enviar / parar.
- Ações da resposta: Copy, Regenerate, Compare, Like, Dislike, Share (*Soon*), **Try another model** (responde a mesma pergunta com outro modelo, sem duplicar a pergunta no histórico).

### 3.5 Histórico
Sidebar com chats agrupados (Today, Yesterday, Previous 7 days, Previous 30 days, Older), busca por título, Rename, Archive, Delete; Share como *Soon*.

## 4. Escopo do MVP (obrigatório)

1. Landing page pública
2. Login (Google + e-mail por magic link; Apple visível como *Soon*)
3. Chat com streaming
4. Aura Auto com routing reveal
5. Escolha manual de modelo + presets Fast/Think
6. GPT, Claude, Gemini (e demais do catálogo) via OpenRouter
7. Histórico com Rename/Archive/Delete
8. Compare básico + Create Aura Answer
9. Usage tracking por request e por dia
10. Limites por plano (Free)
11. Mobile: drawer, input sempre acessível, compare em cards com swipe, manifest PWA
12. Early Access (waitlist)

## 5. Fora do MVP (aparece como *Coming soon*, sem código morto)

Council, upload/análise de arquivos, web search, criação de imagens, Projects, Share público, login Apple, pagamentos (Stripe), Business/Team.

## 6. Design

- **Paleta:** fundo `#070B14`; superfície `#0F172A`; primária `#4F7CFF`; secundária `#8B5CF6`; acento `#A855F7`; texto `#F8FAFC`; texto secundário `#94A3B8`; borda `rgba(255,255,255,0.08)`; gradiente `linear-gradient(135deg,#4F7CFF 0%,#8B5CF6 50%,#A855F7 100%)` só em CTAs primários, no anel da marca e em um brilho por tela.
- **Símbolo:** anel com gradiente cônico (a "camada" em volta dos modelos). Se o cliente enviar logo oficial, usar a dele sem redesenhar.
- **Princípios:** muito espaço negativo; uma ideia por seção; sem neon, sem glassmorphism pesado, sem cara de cripto/cassino/gamer; hierarquia por tamanho e peso, não por cor.
- **Landing:** hero com animação de convergência (chips GPT, Claude, Gemini, Grok, Llama, Mistral → AURA → You) feita em HTML + SVG com linhas animadas em CSS; seções: *Stop switching between AI apps*, Auto (pipeline Question → Task analysis → AI router → Best model → Answer + exemplos), Compare (3 colunas → Aura Synthesis → Best answer), 6 benefícios, preços (Free R$0 / Pro Coming soon / Business Coming soon), formulário Early Access (Name, Email, WhatsApp, Main use of AI → *Join waitlist*), rodapé com disclaimer.
- **Motion:** uma entrada orquestrada no hero; anel girando durante o routing; caret no streaming; nada de fade em cada card.
- **Referências de qualidade (sem copiar):** OpenAI, Claude, Gemini, Linear, Vercel, Stripe, Apple.

## 7. Arquitetura

### 7.1 Rotas
- Público: `/` (landing), `/login`, `/auth/callback`
- App (protegido por middleware): `/app` (novo chat), `/app/c/[chatId]`, `/app/compare`, `/app/models`, `/app/upgrade`, `/app/settings`, `/app/projects` (*Soon*)
- API: `POST /api/chat` (streaming), `POST /api/waitlist`, `GET /api/account/export`, `POST /api/account/delete`

### 7.2 Contrato de streaming (`POST /api/chat`)
Entrada: `{ prompt, mode, chatId?, kind?: "chat"|"compare"|"synthesis", persist?: boolean, regenerate?: boolean, history?: [] }`.
Saída: `application/x-ndjson`, um JSON por linha:
- `{ type:"meta", requestId, chatId, category, reason, mode, model:{id,label,openRouterId,provider,providerLabel}, needsWeb, fallback }`
- `{ type:"delta", text }` (repetido)
- `{ type:"done", messageId, latencyMs, usage? }` **ou** `{ type:"error", code, message, suggestion, retryable }`

Erros antes do stream (401, 400, 413, 429, 404) voltam como JSON `{ error: { code, message, suggestion, retryable } }`.

### 7.3 Router (`routeTask`)
Entrada: prompt, conversa, anexos (vazio no MVP), `requestedMode`, `kind`.
Categorias: `simple | reasoning | coding | research | creative | long_context | synthesis`.
Regras (nesta ordem): contexto total > 20k caracteres → `long_context`; 2+ sinais de código ou bloco ``` → `coding`; sinais criativos sem código → `creative`; sinais de raciocínio, prompt > 600 caracteres ou 3+ perguntas → `reasoning`; sinais de atualidade → `research` (marcar `needsWeb`); 1 sinal de código → `coding`; senão → `simple`.
Mapa: `simple→fast`, `reasoning→reasoning`, `coding→coding`, `research→research`, `creative→creative`, `long_context→long_context`, `synthesis→judge`. Cada tier aponta para um id do catálogo (`lib/models.catalog.json`). Sinais em inglês e português.
Fallback: se o id do modelo for rejeitado pelo provedor (400/404) em modo não-manual e antes de qualquer token, refazer uma vez com `openrouter/auto` e reenviar `meta` com `fallback: true`.

### 7.4 Catálogo de modelos
Arquivo único `lib/models.catalog.json` com `id`, `label`, `family`, `provider`, `providerLabel`, `openRouterId`, `premium`, `traits` (speed, reasoning, coding, cost, context — valores qualitativos), `description`, `lastVerified`. Script `npm run models:check` valida os ids contra a lista pública do OpenRouter. A página `/app/models` mostra disponibilidade.

### 7.5 Banco (Supabase)
`profiles`, `subscriptions`, `chats`, `messages`, `model_requests` (user_id, chat_id, message_id, kind, requested_mode, route_category, provider, model, prompt_tokens, completion_tokens, estimated_cost, latency_ms, status, error_code, created_at), `usage` (rollup diário por trigger), `feedback`, `waitlist`. Trigger cria `profiles` + `subscriptions(free)` no signup. RLS: cada usuário só vê e escreve as próprias linhas; `waitlist` aceita insert anônimo e não tem select.

### 7.6 Erros na UI
`model_unavailable` → "Model unavailable. Try another provider." · `rate_limit` → "Rate limit reached. Wait a moment, or switch to Aura Auto." · `daily_limit` → limite do plano · `provider_error`/`timeout`/`failed` → "Retry". Card de erro com botões **Retry** e **Use Aura Auto**. A tela nunca quebra; texto parcial fica visível.

### 7.7 Limites
Free: 40 requests/dia, 8/minuto, Compare até 3 modelos. Contagem por `model_requests` (minuto) e `usage` (dia). Premium models liberados no Free durante Early Access (flag `EARLY_ACCESS`).

## 8. Segurança e LGPD (verificável)
- Nenhuma chave em bundle de cliente (`grep -r OPENROUTER_API_KEY .next/static` vazio).
- Toda rota `/app/*`, `/api/chat`, `/api/account/*` exige sessão.
- Prompt limitado a 24k caracteres; sanitização básica (remoção de `\u0000`, trim).
- Rate limit por usuário; logs por request.
- Export dos dados em JSON e exclusão de conta (cascata) em Settings.
- Sem dados de pessoas na landing além do que a pessoa digita no formulário.

## 9. Monetização
Free (R$0), Pro (Coming soon), Business (Coming soon). Tabela `subscriptions` pronta para Stripe (`provider`, `provider_customer_id`, `provider_subscription_id`, `current_period_end`). Não definir preço final ainda. Página `/app/upgrade` mostra o plano atual e o botão *Notify me* apontando para o Early Access.

## 10. Regras de honestidade
- Traits dos modelos são editoriais e rotuladas assim; sem números de benchmark.
- Sem depoimentos, logos de clientes, contagens de usuários ou métricas inventadas.
- Recursos não implementados aparecem como *Coming soon* na própria interface, nunca como botão que finge funcionar.
- "Powered for this task by" / "Model: X" sempre reflete o modelo que de fato respondeu (inclusive o fallback).

## 11. Entrega e chaves
Entregar código completo (páginas, componentes, rotas, schema SQL, `.env.example`, README). Quando uma chave for necessária, o README diz, para cada uma: **onde criar → qual variável → onde colocar → como testar**.

## 12. Critérios de aceite (rodar antes de chamar de pronto)
1. `npm run typecheck` e `npm run build` passam.
2. Landing abre em mobile e desktop sem overflow horizontal; animação do hero roda; formulário grava em `waitlist` e mostra confirmação; e-mail repetido recebe "already on the list".
3. Login com Google e com magic link cria `profiles` e `subscriptions`.
4. Enviar mensagem em Auto: routing reveal aparece com o modelo real; resposta faz streaming; chat aparece na sidebar em *Today*; URL vira `/app/c/<id>`.
5. Modo manual (ex.: Claude) responde e mostra `Model: Claude`; *Try another model* gera segunda resposta sem duplicar a pergunta.
6. Compare com 3 modelos mostra 3 colunas; *Create Aura Answer* produz síntese; no mobile os cards deslizam.
7. `model_requests` tem uma linha por chamada com latência e (quando disponível) tokens/custo; `usage` acumula o dia.
8. Id de modelo inválido no catálogo → Auto cai no fallback e a UI mostra `fallback`; em modo manual mostra "Model unavailable" com *Use Aura Auto*.
9. 9ª mensagem em 1 minuto no Free → "Rate limit reached".
10. Export baixa JSON com chats e mensagens; Delete account remove tudo (com `SUPABASE_SERVICE_ROLE_KEY`).
11. `npm run models:check` lista todos os ids como OK.
12. Nenhuma string "partner", "official" ou logo de terceiros no código.
